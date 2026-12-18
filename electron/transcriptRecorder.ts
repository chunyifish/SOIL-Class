import fs from 'node:fs';
import path from 'node:path';
import {
  CaptionLanguageCode,
  TranscriptSegment,
  TranscriptStatusSnapshot,
  VoiceMode,
} from '../src/shared/types';
import { transcribeAudioChunk } from './gemini';

const SAMPLE_RATE = 16_000;
const CHANNELS = 1;
const BITS_PER_SAMPLE = 16;
const BYTES_PER_MS = (SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8)) / 1000; // 32 bytes/ms

const RMS_SPEECH_THRESHOLD = 0.0085;
const MIN_VOICED_MS = 700;
const MIN_FLUSH_VOICED_MS = 450;
const TARGET_CHUNK_MS = 32_000;
const PAUSE_SPLIT_SILENCE_MS = 800;
const EARLY_PAUSE_MIN_BUFFER_MS = 8_000;
const EARLY_PAUSE_SILENCE_MS = 3_500;
const MAX_CHUNK_MS = 50_000;
const MAX_QUEUE_SIZE = 24;

export type TranscribeChunkFn = (params: {
  apiKey: string;
  wavBase64: string;
  terms?: string;
  recentContext?: string;
}) => Promise<string>;

/** 將 16kHz 16-bit mono PCM 封裝成標準 44-byte RIFF WAV 緩衝區 */
export function encodePcm16ToWav(pcm: Buffer, sampleRate = SAMPLE_RATE): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * CHANNELS * (BITS_PER_SAMPLE / 8);
  const blockAlign = CHANNELS * (BITS_PER_SAMPLE / 8);

  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM format chunk size
  header.writeUInt16LE(1, 20); // PCM audio format
  header.writeUInt16LE(CHANNELS, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(BITS_PER_SAMPLE, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

/** 計算 Int16LE PCM 緩衝區的正規化 RMS 音量（0.0 ~ 1.0） */
export function computePcmRms(pcm: Buffer): number {
  const samples = Math.floor(pcm.length / 2);
  if (samples === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples; i++) {
    const v = pcm.readInt16LE(i * 2) / 32768;
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / samples);
}

interface PendingAudioJob {
  id: string;
  startedAt: string;
  endedAt: string;
  pcm: Buffer;
  apiKey: string;
  terms: string;
  sessionToken: number;
}

export class TranscriptRecorder {
  private mode: VoiceMode = 'off';
  private segments: TranscriptSegment[] = [];
  private backupFilePath?: string;
  private sessionMeta: { sessionId: string; courseName: string } = {
    sessionId: '',
    courseName: '',
  };

  private apiKey = '';
  private terms = '';
  private sessionToken = 0;

  // 目前累積中的 PCM 分段緩衝
  private chunks: Buffer[] = [];
  private bufferedMs = 0;
  private voicedMs = 0;
  private trailingSilenceMs = 0;
  private chunkStartedAt = '';

  // 背景序列化轉錄佇列
  private queue: PendingAudioJob[] = [];
  private processing = false;
  private drainResolvers: Array<() => void> = [];
  private lastError = '';
  private nextSeq = 1;

  constructor(
    private readonly onStatusChange: (status: TranscriptStatusSnapshot) => void,
    private readonly opts?: {
      dataDir?: string;
      transcribeFn?: TranscribeChunkFn;
      targetChunkMs?: number;
      maxChunkMs?: number;
      earlyPauseMs?: number;
      earlyPauseSilenceMs?: number;
      pauseSplitSilenceMs?: number;
      minVoicedMs?: number;
    }
  ) {
    if (opts?.dataDir) {
      fs.mkdirSync(opts.dataDir, { recursive: true });
      this.backupFilePath = path.join(opts.dataDir, 'last-transcript.json');
    }
  }

  private get transcribeFn(): TranscribeChunkFn {
    return this.opts?.transcribeFn || transcribeAudioChunk;
  }

  private persistBackup(): void {
    if (!this.backupFilePath) return;
    try {
      fs.writeFileSync(
        this.backupFilePath + '.tmp',
        JSON.stringify(
          {
            ...this.sessionMeta,
            updatedAt: new Date().toISOString(),
            segments: this.segments,
          },
          null,
          2
        ),
        'utf-8'
      );
      fs.renameSync(this.backupFilePath + '.tmp', this.backupFilePath);
    } catch {
      // 備援寫檔失敗不影響課堂
    }
  }

  private emitStatus(): void {
    const last = this.segments[this.segments.length - 1];
    this.onStatusChange({
      mode: this.mode,
      segmentCount: this.segments.length,
      pendingChunks: this.queue.length + (this.processing ? 1 : 0),
      lastPreview: last ? last.text.slice(-60) : undefined,
      error: this.lastError || undefined,
    });
  }

  private resetBuffer(): void {
    this.chunks = [];
    this.bufferedMs = 0;
    this.voicedMs = 0;
    this.trailingSilenceMs = 0;
    this.chunkStartedAt = '';
  }

  resetForSession(sessionId: string, courseName: string): void {
    this.sessionToken += 1;
    this.mode = 'off';
    this.apiKey = '';
    this.terms = '';
    this.segments = [];
    this.queue = [];
    this.lastError = '';
    this.resetBuffer();
    this.sessionMeta = { sessionId, courseName };
    this.emitStatus();
  }

  restoreBackup(): void {
    if (!this.backupFilePath || !fs.existsSync(this.backupFilePath)) return;
    const saved = JSON.parse(fs.readFileSync(this.backupFilePath, 'utf8'));
    if (saved.sessionId !== this.sessionMeta.sessionId) return;
    if (!Array.isArray(saved.segments) || !saved.segments.every((s: TranscriptSegment) =>
      typeof s?.text === 'string' && typeof s.startedAt === 'string' && typeof s.endedAt === 'string'
    )) throw Error('逐字稿備份格式錯誤');
    this.segments = saved.segments;
    this.emitStatus();
  }

  setMode(mode: VoiceMode): void {
    if (this.mode === mode) return;
    if (this.mode === 'transcript' && mode !== 'transcript') {
      // 切換離開靜默逐字稿模式時，把手上已經錄到的尾段送進佇列，不遺漏
      this.enqueueCurrentBuffer(true);
    }
    this.mode = mode;
    if (mode !== 'off') {
      this.lastError = '';
    }
    this.emitStatus();
  }

  startSilent(params: { apiKey: string; terms?: string }): { ok: boolean; error?: string } {
    const key = params.apiKey.trim();
    if (!key) {
      return {
        ok: false,
        error: '尚未設定 Gemini API Key，請先到主視窗「AI 設定」填入後再開啟課堂逐字稿。',
      };
    }
    this.apiKey = key;
    this.terms = (params.terms || '').trim().slice(0, 500);
    this.lastError = '';
    this.resetBuffer();
    this.mode = 'transcript';
    this.emitStatus();
    return { ok: true };
  }

  pushPcm(chunk: ArrayBuffer | Uint8Array | Buffer): void {
    if (this.mode !== 'transcript' || !this.apiKey) return;
    const buf = Buffer.isBuffer(chunk)
      ? Buffer.from(chunk)
      : chunk instanceof ArrayBuffer
      ? Buffer.from(chunk)
      : Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    if (buf.length < 32) return;

    const chunkMs = buf.length / BYTES_PER_MS;
    const rms = computePcmRms(buf);
    const hasSpeech = rms >= RMS_SPEECH_THRESHOLD;

    // 還沒開始收到有效語音前，僅保留極短 400ms 前置預錄緩衝，避免整段靜音一直堆記憶體
    if (this.voicedMs === 0 && !hasSpeech) {
      this.chunks.push(buf);
      this.bufferedMs += chunkMs;
      while (this.bufferedMs > 400 && this.chunks.length > 1) {
        const dropped = this.chunks.shift()!;
        this.bufferedMs -= dropped.length / BYTES_PER_MS;
      }
      return;
    }

    if (!this.chunkStartedAt) {
      this.chunkStartedAt = new Date().toISOString();
    }

    this.chunks.push(buf);
    this.bufferedMs += chunkMs;
    if (hasSpeech) {
      this.voicedMs += chunkMs;
      this.trailingSilenceMs = 0;
    } else {
      this.trailingSilenceMs += chunkMs;
    }

    const targetMs = this.opts?.targetChunkMs ?? TARGET_CHUNK_MS;
    const maxMs = this.opts?.maxChunkMs ?? MAX_CHUNK_MS;
    const pauseSplitMs = this.opts?.pauseSplitSilenceMs ?? PAUSE_SPLIT_SILENCE_MS;
    const earlyMinMs = this.opts?.earlyPauseMs ?? EARLY_PAUSE_MIN_BUFFER_MS;
    const earlySilenceMs = this.opts?.earlyPauseSilenceMs ?? EARLY_PAUSE_SILENCE_MS;

    const hitNormalPause = this.bufferedMs >= targetMs && this.trailingSilenceMs >= pauseSplitMs;
    const hitEarlyPause = this.bufferedMs >= earlyMinMs && this.trailingSilenceMs >= earlySilenceMs;
    const hitMaxLength = this.bufferedMs >= maxMs;

    if (hitNormalPause || hitEarlyPause || hitMaxLength) {
      this.enqueueCurrentBuffer(false);
    }
  }

  private enqueueCurrentBuffer(isFlush: boolean): void {
    const minVoiced = isFlush
      ? Math.min(MIN_FLUSH_VOICED_MS, this.opts?.minVoicedMs ?? MIN_VOICED_MS)
      : this.opts?.minVoicedMs ?? MIN_VOICED_MS;

    if (this.chunks.length === 0 || this.voicedMs < minVoiced || !this.apiKey) {
      this.resetBuffer();
      return;
    }

    const pcm = Buffer.concat(this.chunks);
    const startedAt = this.chunkStartedAt || new Date().toISOString();
    const endedAt = new Date().toISOString();
    this.resetBuffer();

    if (this.queue.length >= MAX_QUEUE_SIZE) {
      this.queue.shift();
    }

    this.queue.push({
      id: `tr-${Date.now().toString(36)}-${this.nextSeq++}`,
      startedAt,
      endedAt,
      pcm,
      apiKey: this.apiKey,
      terms: this.terms,
      sessionToken: this.sessionToken,
    });

    this.emitStatus();
    void this.processQueue();
  }

  private async processQueue(): Promise<void> {
    if (this.processing) return;
    this.processing = true;
    this.emitStatus();

    try {
      while (this.queue.length > 0) {
        const job = this.queue.shift()!;
        if (job.sessionToken !== this.sessionToken) continue;

        const wavBase64 = encodePcm16ToWav(job.pcm).toString('base64');
        const lastSeg = this.segments[this.segments.length - 1];
        const recentContext = lastSeg ? lastSeg.text.slice(-160) : '';

        let text = '';
        let failedErr = '';
        for (let attempt = 0; attempt < 3; attempt++) {
          if (job.sessionToken !== this.sessionToken) break;
          try {
            text = await this.transcribeFn({
              apiKey: job.apiKey,
              wavBase64,
              terms: job.terms,
              recentContext,
            });
            failedErr = '';
            break;
          } catch (err) {
            failedErr = err instanceof Error ? err.message : '逐字稿轉錄暫時失敗';
            if (attempt < 2) {
              await new Promise((r) => setTimeout(r, (attempt + 1) * 1500));
            }
          }
        }

        if (job.sessionToken !== this.sessionToken) continue;

        if (failedErr) {
          this.lastError = `部分段落轉錄失敗（${failedErr.slice(0, 60)}），後續仍會持續記錄`;
        } else if (text.trim()) {
          this.lastError = '';
          this.segments.push({
            id: job.id,
            startedAt: job.startedAt,
            endedAt: job.endedAt,
            source: 'silent_chunk',
            language: 'zh-Hant',
            text: text.trim(),
          });
          this.persistBackup();
        }
        this.emitStatus();
      }
    } finally {
      this.processing = false;
      this.emitStatus();
      if (this.queue.length === 0) {
        const resolvers = this.drainResolvers.splice(0);
        for (const resolve of resolvers) resolve();
      }
    }
  }

  /** 由 LiveCaptionService 即時翻譯字幕寫入完成段落，共用同一條課堂教學歷程時間軸 */
  appendLiveSegment(params: {
    startedAt: string;
    endedAt: string;
    language: CaptionLanguageCode;
    sourceText?: string;
    targetText: string;
  }): void {
    const cleanSource = (params.sourceText || '').trim();
    const cleanTarget = params.targetText.trim();
    if (!cleanSource && !cleanTarget) return;

    const isZhTarget = params.language === 'zh-Hant';
    const text = isZhTarget ? cleanTarget || cleanSource : cleanSource || cleanTarget;
    const translatedText = !isZhTarget && cleanSource && cleanTarget && cleanSource !== cleanTarget
      ? cleanTarget
      : undefined;

    this.segments.push({
      id: `lc-${Date.now().toString(36)}-${this.nextSeq++}`,
      startedAt: params.startedAt,
      endedAt: params.endedAt,
      source: 'live_caption',
      language: params.language,
      text,
      translatedText,
    });
    this.persistBackup();
    this.emitStatus();
  }

  /** 下課或匯出前呼叫：把最後一段尾音送進轉錄並等待佇列清空（最多等 timeoutMs） */
  async flushAndStop(timeoutMs = 15_000): Promise<TranscriptSegment[]> {
    if (this.mode === 'transcript') {
      this.enqueueCurrentBuffer(true);
    }
    this.mode = 'off';
    this.emitStatus();

    if (this.processing || this.queue.length > 0) {
      await Promise.race([
        new Promise<void>((resolve) => {
          if (!this.processing && this.queue.length === 0) {
            resolve();
            return;
          }
          this.drainResolvers.push(resolve);
        }),
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
    }
    return this.getSegments();
  }

  getSegments(): TranscriptSegment[] {
    return [...this.segments].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  }

  getStatus(): TranscriptStatusSnapshot {
    const last = this.segments[this.segments.length - 1];
    return {
      mode: this.mode,
      segmentCount: this.segments.length,
      pendingChunks: this.queue.length + (this.processing ? 1 : 0),
      lastPreview: last ? last.text.slice(-60) : undefined,
      error: this.lastError || undefined,
    };
  }
}
