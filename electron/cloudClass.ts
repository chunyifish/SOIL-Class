import { randomInt, randomUUID } from 'node:crypto';
import { shortenJoinUrl } from './shortUrl';
import {
  ActiveQuestionState,
  DanmakuMessage,
  ExportedQuestionRecord,
  ExportedSessionPayload,
  PendingCloudSession,
  Question,
  SessionSnapshot,
  StudentScoreSummary,
  TeacherPointEntry,
} from '../src/shared/types';

// SOIL Class 加分版（Plus）專用公開學生頁（託管於 GitHub Pages）
const studentPage = 'https://chunyifish.github.io/SOIL-Class/plus/';

const empty = (): SessionSnapshot => ({
  isRunning: false,
  sessionId: undefined,
  courseName: '',
  roster: [],
  participants: [],
  activeQuestion: null,
  historyCount: 0,
  danmakuEnabled: false,
  danmakuAnonymous: true,
  danmakuMessages: [],
  leaderboard: [],
  teacherPoints: [],
  connection: {
    port: 0,
    roomCode: '',
    lanUrl: '',
    publicUrl: null,
    shortUrl: null,
    shortUrlStatus: 'idle',
    tunnelStatus: 'idle',
    activeUrlMode: 'public',
  },
});

type Remote = Pick<
  SessionSnapshot,
  | 'sessionId'
  | 'participants'
  | 'activeQuestion'
  | 'courseName'
  | 'roster'
  | 'historyCount'
  | 'danmakuEnabled'
  | 'danmakuAnonymous'
  | 'danmakuMessages'
  | 'leaderboard'
  | 'teacherPoints'
> & {
  revision: number;
  ended?: boolean;
  answers: unknown[];
};

function parseProfile(profile: string): { api: string; teacher: string } {
  const cleaned = profile.trim();
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co\n[a-f0-9]{64}$/.test(cleaned)) {
    throw Error('請填寫正確的 Project URL 與教師授權碼。');
  }
  const [api, teacher] = cleaned.split('\n');
  return { api, teacher };
}

export class CloudClass {
  private snapshot = empty();
  private room = '';
  private api = '';
  private teacher = '';
  private lastProfile = '';
  private lastRoomId = '';
  private revision = 0;
  private timer?: NodeJS.Timeout;
  private generation = 0;
  private busy = false;

  constructor(private broadcast: (s: SessionSnapshot) => void) {}

  getSnapshot() {
    return this.snapshot;
  }

  hasActiveResources() {
    return Boolean(this.room);
  }

  getActiveContext(): { roomId: string; profile: string } | null {
    if (this.room && this.api && this.teacher) {
      return { roomId: this.room, profile: `${this.api}\n${this.teacher}` };
    }
    if (this.lastRoomId && this.lastProfile) {
      return { roomId: this.lastRoomId, profile: this.lastProfile };
    }
    return null;
  }

  private reset() {
    clearTimeout(this.timer);
    this.generation++;
    this.room = this.teacher = this.api = '';
    this.snapshot = empty();
    this.broadcast(this.snapshot);
    return this.snapshot;
  }

  async startSession(title: string, roster: string[], profile: string,
    resume?: { room: string; code: string; api: string }) {
    if (this.room) throw Error('請先結束上一堂課。');
    const parsed = parseProfile(profile);
    if (resume && (parsed.api !== resume.api || !/^[a-f0-9-]{36}$/.test(resume.room) || !/^\d{4}$/.test(resume.code))) {
      throw Error('請使用上次開課的 Supabase 專案。');
    }
    this.api = parsed.api;
    this.teacher = parsed.teacher;
    this.lastProfile = `${parsed.api}\n${parsed.teacher}`;
    this.room = resume?.room ?? randomUUID();
    this.lastRoomId = this.room;
    this.revision = 0;
    const code = resume?.code ?? String(randomInt(1000, 10000));
    const link = new URL(studentPage);
    link.search = new URLSearchParams({ session: this.room, api: this.api, code }).toString();
    this.snapshot.connection = {
      ...empty().connection,
      roomCode: code,
      publicUrl: link.href,
      shortUrl: null,
      shortUrlStatus: 'creating',
      tunnelStatus: 'ready',
    };
    const roomIdForShort = this.room;
    try {
      if (resume) {
        this.snapshot.connection.shortUrlStatus = 'idle';
        return await this.command('read');
      }
      let snap = await this.command('start', { title, roster, code });
      // 確保彈幕預設不顯示同學姓名（就算既有的資料庫欄位預設值尚未更新也立即生效）
      if (snap.isRunning && !snap.needsBackendUpgrade && snap.danmakuAnonymous === false) {
        snap = await this.command('danmaku_toggle', { anonymous: true });
      }
      // 背景產生免註冊短網址（逾時或失敗自動靜默退回原網址，絕不阻擋開課）
      void shortenJoinUrl(link.href).then((shortUrl) => {
        if (this.room !== roomIdForShort || !this.snapshot.isRunning) return;
        this.snapshot = {
          ...this.snapshot,
          connection: {
            ...this.snapshot.connection,
            shortUrl,
            shortUrlStatus: shortUrl ? 'ready' : 'error',
          },
        };
        this.broadcast(this.snapshot);
      });
      return snap;
    } catch (e) {
      this.reset();
      throw e;
    }
  }

  private async postEdge<T>(
    api: string,
    teacher: string,
    op: string,
    payloadObj: Record<string, unknown>,
    screenshot?: string,
    timeoutMs = 20000
  ): Promise<T> {
    const payload = JSON.stringify(payloadObj);
    const headers = new Headers({ 'x-soil-teacher': teacher });
    let body: string | FormData = payload;
    if (screenshot) {
      if (!/^data:image\/(jpeg|png);base64,/.test(screenshot)) throw Error('截圖格式不符。');
      body = new FormData();
      body.set('payload', payload);
      body.set('image', new Blob([Buffer.from(screenshot.split(',')[1], 'base64')]), 'slide.jpg');
    } else {
      headers.set('content-type', 'application/json');
    }
    const response = await fetch(`${api}/functions/v1/soil-class/${op}`, {
      method: 'POST',
      body,
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = (await response.json()) as T & { error?: string };
    if (!response.ok) {
      throw Error(data.error || '請確認已升級至最新版 SOIL Class 加分版雲端服務。');
    }
    return data;
  }

  private async request(op: string, params: object, screenshot?: string): Promise<Remote> {
    const data = await this.postEdge<Remote & { error?: string }>(
      this.api,
      this.teacher,
      op,
      { room: this.room, revision: this.revision, ...params },
      screenshot,
      op === 'read' ? 8000 : 20000
    );
    if (!data.ended && ((data.sessionId != null && data.sessionId !== this.room) || !Array.isArray(data.answers))) {
      throw Error(data.error || '請確認已安裝最新版 soil-class 加分版雲端服務。');
    }
    return data;
  }

  private async command(
    op: string,
    params: object = {},
    screenshot?: string
  ): Promise<SessionSnapshot> {
    if (!this.room) return this.snapshot;
    if (this.busy && op !== 'stop') throw Error('上一個課堂操作仍在處理。');
    clearTimeout(this.timer);
    const current = ++this.generation;
    this.busy = op !== 'read';
    try {
      const data = await this.request(op, params, screenshot);
      if (current !== this.generation) return this.snapshot;
      if (data.ended) return this.reset();
      const { activeQuestion, answers, revision, ...details } = data;
      this.revision = revision;
      let active: ActiveQuestionState | null = null;
      if (activeQuestion) {
        const type = activeQuestion.question.type;
        const field =
          type === 'wordcloud' || type === 'short_answer' ? 'textResponses' : `${type}Responses`;
        active = {
          ...activeQuestion,
          mcqResponses: [],
          pinResponses: [],
          drawingResponses: [],
          textResponses: [],
          [field]: answers,
        };
      }
      const hasPlusBackend = typeof details.danmakuEnabled === 'boolean';
      this.snapshot = {
        ...details,
        sessionId: details.sessionId || this.room,
        danmakuEnabled: Boolean(details.danmakuEnabled),
        danmakuAnonymous: Boolean(details.danmakuAnonymous),
        danmakuMessages: Array.isArray(details.danmakuMessages)
          ? (details.danmakuMessages as DanmakuMessage[])
          : [],
        leaderboard: Array.isArray(details.leaderboard)
          ? (details.leaderboard as StudentScoreSummary[])
          : [],
        teacherPoints: Array.isArray(details.teacherPoints)
          ? (details.teacherPoints as TeacherPointEntry[])
          : [],
        needsBackendUpgrade: !hasPlusBackend,
        isRunning: true,
        activeQuestion: active,
        connection: {
          ...this.snapshot.connection,
          tunnelStatus: 'ready',
          tunnelError: undefined,
        },
      };
      this.broadcast(this.snapshot);
      return this.snapshot;
    } catch (e) {
      if (current === this.generation && this.snapshot.isRunning) {
        this.snapshot.connection.tunnelError =
          op === 'read' ? '雲端同步中斷，正在重試。' : '操作未確認，請核對最新課堂狀態。';
        this.broadcast(this.snapshot);
      }
      throw e;
    } finally {
      if (current === this.generation) {
        this.busy = false;
        this.timer = setTimeout(() => this.command('read').catch(() => {}), 1750);
      } else if (!this.room) {
        this.busy = false;
      }
    }
  }

  stopSession() {
    return this.command('stop');
  }
  launchQuestion(question: Question, screenshot?: string) {
    return this.command('launch', { question }, screenshot);
  }
  rerunActiveQuestion() {
    return this.command('rerun');
  }
  closeQuestion() {
    return this.command('close');
  }
  reopenQuestion() {
    return this.command('reopen');
  }
  clearActiveQuestion() {
    return this.command('clear');
  }
  toggleShowCorrectAnswer() {
    return this.command('reveal');
  }
  toggleDanmaku(opts: { enabled?: boolean; anonymous?: boolean }) {
    return this.command('danmaku_toggle', opts);
  }
  awardPoints(studentId: string, points: number, reason = '') {
    return this.command('award_points', { studentId, points, reason });
  }
  async awardPointsBatch(
    items: Array<{ studentId: string; points: number; reason: string }>
  ): Promise<SessionSnapshot> {
    const valid = items.filter((i) => i.studentId && i.points !== 0);
    if (valid.length === 0 || !this.room) return this.snapshot;

    const runWhenIdle = async <T>(fn: () => Promise<T>): Promise<T> => {
      for (let attempt = 0; attempt < 6; attempt++) {
        if (!this.busy) {
          try {
            return await fn();
          } catch (err) {
            const msg = err instanceof Error ? err.message : '';
            if (msg.includes('仍在處理') && attempt < 5) {
              await new Promise((r) => setTimeout(r, 500));
              continue;
            }
            throw err;
          }
        }
        await new Promise((r) => setTimeout(r, 500));
      }
      return fn();
    };

    try {
      return await runWhenIdle(() => this.command('award_points_batch', { items: valid }));
    } catch {
      // 若專案尚未重跑升級 SQL 而無 award_points_batch，靜默降級逐筆送出（最多 40 筆避免阻塞）
      let latest = this.snapshot;
      for (const item of valid.slice(0, 40)) {
        if (!this.room) break;
        try {
          latest = await runWhenIdle(() => this.command('award_points', item));
        } catch {
          // 單筆失敗靜默略過，不中斷課堂
        }
      }
      return latest;
    }
  }
  muteStudent(studentId: string, muted: boolean) {
    return this.command('mute_student', { studentId, muted });
  }

  async listPendingSessions(profile: string): Promise<PendingCloudSession[]> {
    const { api, teacher } = parseProfile(profile);
    const data = await this.postEdge<{ classes?: PendingCloudSession[] }>(
      api,
      teacher,
      'list_classes',
      {},
      undefined,
      15000
    );
    return Array.isArray(data.classes) ? data.classes : [];
  }

  async fetchExportPayload(profile: string, sessionId: string): Promise<ExportedSessionPayload> {
    const { api, teacher } = parseProfile(profile);
    const raw = await this.postEdge<{
      session: ExportedSessionPayload['session'];
      participants: ExportedSessionPayload['participants'];
      questions: Array<{
        id: string;
        question: Question;
        startedAt: string;
        screenshotUrl?: string;
        screenshotPath?: string;
        answers: Array<{
          id: string;
          roundNumber: number;
          studentId: string;
          studentName: string;
          submittedAt: string;
          value: Record<string, unknown>;
        }>;
      }>;
      messages: DanmakuMessage[];
      teacherPoints: TeacherPointEntry[];
      standings: StudentScoreSummary[];
    }>(api, teacher, 'export', { room: sessionId }, undefined, 30000);

    const normalizedQuestions: ExportedQuestionRecord[] = (raw.questions || []).map((q, idx) => {
      const byRound = new Map<number, ExportedQuestionRecord['rounds'][number]['responses']>();
      for (const ans of q.answers || []) {
        const rn = Number(ans.roundNumber) || 1;
        const list = byRound.get(rn) || [];
        const val = ans.value || {};
        list.push({
          id: ans.id,
          studentId: ans.studentId,
          studentName: ans.studentName,
          submittedAt: ans.submittedAt,
          selectedIndices: Array.isArray(val.selectedIndices)
            ? (val.selectedIndices as number[])
            : undefined,
          text: typeof val.text === 'string' ? val.text : undefined,
          x: typeof val.x === 'number' ? val.x : undefined,
          y: typeof val.y === 'number' ? val.y : undefined,
          imageUrl: typeof val.imageDataUrl === 'string' ? val.imageDataUrl : undefined,
          imagePath: typeof val.storagePath === 'string' ? val.storagePath : undefined,
          inkOnly: Boolean(val.inkOnly),
        });
        byRound.set(rn, list);
      }
      const rounds = Array.from(byRound.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([roundNumber, responses]) => ({ roundNumber, responses }));
      return {
        id: q.id,
        order: idx + 1,
        question: q.question,
        startedAt: q.startedAt,
        screenshotUrl: q.screenshotUrl,
        screenshotPath: q.screenshotPath,
        rounds,
      };
    });

    return {
      session: raw.session,
      participants: raw.participants || [],
      questions: normalizedQuestions,
      messages: raw.messages || [],
      teacherPoints: raw.teacherPoints || [],
      standings: raw.standings || [],
    };
  }

  async purgeSession(
    profile: string,
    sessionId: string
  ): Promise<{ purged: boolean; removedFiles: number }> {
    const { api, teacher } = parseProfile(profile);
    const data = await this.postEdge<{ purged?: boolean; removedFiles?: number }>(
      api,
      teacher,
      'purge',
      { room: sessionId },
      undefined,
      30000
    );
    return {
      purged: Boolean(data.purged),
      removedFiles: Number(data.removedFiles) || 0,
    };
  }
}
