import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Captions,
  Mic,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CAPTION_LANGUAGES,
  CaptionLanguageCode,
  CaptionUpdateEvent,
  TranscriptStatusSnapshot,
  VoiceMode,
} from '../../shared/types';
import { trimRollingCaption } from '../../shared/captionFormat';

const CAPTION_HOLD_MS = 3200;

const MIC_WORKLET_SOURCE = `
class MicPcmProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.offset = 0;
    this.chunk = new ArrayBuffer(3200);
    this.pcm = new DataView(this.chunk);
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      const sample = Math.max(-1, Math.min(1, channel[i]));
      this.pcm.setInt16(this.offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      this.offset += 2;
      if (this.offset === this.chunk.byteLength) {
        this.port.postMessage(this.chunk, [this.chunk]);
        this.chunk = new ArrayBuffer(3200);
        this.pcm = new DataView(this.chunk);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('soil-mic-pcm', MicPcmProcessor);
`;

export type CaptionStatus = 'idle' | 'starting' | 'ready' | 'reconnecting' | 'error';

interface LiveCaptionBarProps {
  mode: VoiceMode;
  dockCollapsed: boolean;
  collapsedDockWidth: number;
  language: CaptionLanguageCode;
  transcriptStatus: TranscriptStatusSnapshot;
  showSettings: boolean;
  onCloseSettings: () => void;
  onModeChange: (mode: VoiceMode) => void;
  onLanguageChange: (language: CaptionLanguageCode) => void;
  onStatusChange: (status: CaptionStatus) => void;
  onClose: () => void;
  onHoverChange: (hovering: boolean) => void;
}

interface MicDeviceOption {
  deviceId: string;
  label: string;
}

export const LiveCaptionBar: React.FC<LiveCaptionBarProps> = ({
  mode,
  dockCollapsed,
  collapsedDockWidth,
  language,
  transcriptStatus,
  showSettings,
  onCloseSettings,
  onModeChange,
  onLanguageChange,
  onStatusChange,
  onClose,
  onHoverChange,
}) => {
  const [status, setStatus] = useState<CaptionStatus>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [rawCaptionText, setRawCaptionText] = useState('');
  const [isPreview, setIsPreview] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  const [micDeviceId, setMicDeviceId] = useState('');
  const [terms, setTerms] = useState('');
  const [fastMode, setFastMode] = useState(false);
  const [polishZh, setPolishZh] = useState(false);
  const [mics, setMics] = useState<MicDeviceOption[]>([]);

  const runIdRef = useRef(0);
  const activeModeRef = useRef<VoiceMode>('off');
  const activeLangRef = useRef<CaptionLanguageCode>(language);
  const activeMicRef = useRef<string>('');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const workletUrlRef = useRef<string | null>(null);

  const pendingTextRef = useRef('');
  const shownIdRef = useRef<number | undefined>(undefined);
  const displayedTextRef = useRef('');
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const captionBoxRef = useRef<HTMLParagraphElement | null>(null);

  const updateStatus = useCallback(
    (next: CaptionStatus) => {
      setStatus(next);
      onStatusChange(next);
    },
    [onStatusChange]
  );

  const clearCaptionDisplay = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    pendingTextRef.current = '';
    shownIdRef.current = undefined;
    displayedTextRef.current = '';
    setRawCaptionText('');
    setIsPreview(false);
  }, []);

  const showCaptionText = useCallback(
    (text: string, preview = false) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      displayedTextRef.current = cleaned;
      setRawCaptionText(cleaned);
      setIsPreview(preview);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      hideTimerRef.current = setTimeout(() => {
        clearCaptionDisplay();
      }, CAPTION_HOLD_MS);
    },
    [clearCaptionDisplay]
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 嚴格單列模式：計算避開右下角收合工具列後的安全寬度，並依寬度動態限制單行最大字數
  const rightReserve = Math.max(collapsedDockWidth, 200) + 20;
  const canCenterCleanly = !dockCollapsed || viewportWidth >= rightReserve * 2 + 340;
  const captionMaxWidthPx = dockCollapsed
    ? canCenterCleanly
      ? Math.min(680, Math.max(300, viewportWidth - rightReserve * 2))
      : Math.min(640, Math.max(240, viewportWidth - rightReserve - 16))
    : Math.min(720, Math.max(300, viewportWidth - 48));
  const singleLineUnits = Math.max(14, Math.min(34, Math.floor((captionMaxWidthPx - 28) / 19)));
  const captionText = rawCaptionText ? trimRollingCaption(rawCaptionText, singleLineUnits) : '';

  useEffect(() => {
    const el = captionBoxRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [captionText]);

  const releaseAudio = useCallback(() => {
    if (workletRef.current) {
      try {
        workletRef.current.port.onmessage = null;
        workletRef.current.port.close();
        workletRef.current.disconnect();
      } catch {
        // ignore
      }
      workletRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (workletUrlRef.current) {
      URL.revokeObjectURL(workletUrlRef.current);
      workletUrlRef.current = null;
    }
  }, []);

  const refreshMics = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const list = devices
        .filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `麥克風 ${idx + 1}`,
        }));
      setMics(list);
    } catch {
      // ignore
    }
  }, []);

  const ensureMicOpen = useCallback(
    async (targetMicId: string, myRun: number, forceReopen = false): Promise<boolean> => {
      const api = window.soilAPI;
      if (!api) return false;

      const hasLiveTrack = Boolean(
        streamRef.current?.getAudioTracks().some((t) => t.readyState === 'live') &&
          audioCtxRef.current &&
          audioCtxRef.current.state !== 'closed' &&
          workletRef.current
      );

      if (hasLiveTrack && !forceReopen && activeMicRef.current === targetMicId) {
        if (audioCtxRef.current?.state === 'suspended') {
          await audioCtxRef.current.resume();
        }
        return true;
      }

      releaseAudio();

      const audioCtx = new AudioContext({ sampleRate: 16_000 });
      audioCtxRef.current = audioCtx;
      await audioCtx.resume();

      let stream: MediaStream;
      let resolvedMicId = targetMicId;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            ...(targetMicId ? { deviceId: { exact: targetMicId } } : {}),
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
      } catch (micErr) {
        if (targetMicId) {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true,
            },
          });
          resolvedMicId = '';
          setMicDeviceId('');
          void api.saveSettings({ captionMicDeviceId: '' });
        } else {
          throw micErr;
        }
      }

      if (runIdRef.current !== myRun) {
        for (const t of stream.getTracks()) t.stop();
        return false;
      }

      activeMicRef.current = resolvedMicId;
      streamRef.current = stream;
      stream.getAudioTracks()[0]?.addEventListener('ended', () => {
        if (activeModeRef.current === 'off') return;
        releaseAudio();
        api.stopVoiceRecording();
        updateStatus('error');
        setErrorMessage('麥克風連線中斷，請確認收音裝置後重試。');
      });
      void refreshMics();

      const blob = new Blob([MIC_WORKLET_SOURCE], { type: 'application/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      workletUrlRef.current = blobUrl;
      await audioCtx.audioWorklet.addModule(blobUrl);

      if (runIdRef.current !== myRun) return false;

      const source = audioCtx.createMediaStreamSource(stream);
      const worklet = new AudioWorkletNode(audioCtx, 'soil-mic-pcm');
      workletRef.current = worklet;
      worklet.port.onmessage = (ev: MessageEvent<ArrayBuffer>) => {
        if (activeModeRef.current === 'off') return;
        if (ev.data instanceof ArrayBuffer) {
          api.sendVoiceAudio(new Uint8Array(ev.data));
        }
      };

      const silence = audioCtx.createGain();
      silence.gain.value = 0;
      source.connect(worklet).connect(silence).connect(audioCtx.destination);
      return true;
    },
    [refreshMics, releaseAudio, updateStatus]
  );

  const startVoiceMode = useCallback(
    async (
      targetMode: Exclude<VoiceMode, 'off'>,
      overrides?: {
        language?: CaptionLanguageCode;
        micDeviceId?: string;
        terms?: string;
        fastMode?: boolean;
        polishZh?: boolean;
        forceReopenMic?: boolean;
      }
    ) => {
      const api = window.soilAPI;
      if (!api) return;

      const myRun = ++runIdRef.current;
      activeModeRef.current = targetMode;
      clearCaptionDisplay();
      setErrorMessage('');
      updateStatus('starting');

      const saved = await api.getSettings();
      if (runIdRef.current !== myRun) return;

      const nextLang = overrides?.language ?? saved.captionLanguage ?? 'zh-Hant';
      const nextMic = overrides?.micDeviceId ?? saved.captionMicDeviceId ?? '';
      const nextTerms = overrides?.terms ?? saved.captionTerms ?? '';
      const nextFast = overrides?.fastMode ?? Boolean(saved.captionFastMode);
      const nextPolish = overrides?.polishZh ?? Boolean(saved.captionPolishZh);

      activeLangRef.current = nextLang;
      onLanguageChange(nextLang);
      setMicDeviceId(nextMic);
      setTerms(nextTerms);
      setFastMode(nextFast);
      setPolishZh(nextPolish);

      if (!saved.geminiApiKey?.trim()) {
        releaseAudio();
        api.stopVoiceRecording();
        updateStatus('error');
        setErrorMessage(
          targetMode === 'transcript'
            ? '尚未設定 Gemini API Key，請先到主視窗「AI 設定」填入後再開啟背景逐字稿。'
            : '尚未設定 Gemini API Key，請先到主視窗「AI 設定」填入後再開啟即時字幕。'
        );
        return;
      }

      try {
        const micOk = await ensureMicOpen(nextMic, myRun, overrides?.forceReopenMic);
        if (!micOk || runIdRef.current !== myRun) return;

        if (targetMode === 'transcript') {
          const res = await api.startSilentTranscript({ terms: nextTerms });
          if (runIdRef.current !== myRun) return;
          if (!res.ok) {
            releaseAudio();
            updateStatus('error');
            setErrorMessage(res.error || '無法啟動背景逐字稿。');
          } else {
            updateStatus('ready');
          }
        } else {
          const res = await api.startLiveCaption({
            language: nextLang,
            terms: nextTerms,
            fast: nextFast,
            polish: nextPolish,
          });
          if (runIdRef.current !== myRun) return;
          if (!res.ok) {
            releaseAudio();
            updateStatus('error');
            setErrorMessage(res.error || '無法連線至 Gemini 即時字幕。');
          }
        }
      } catch (err) {
        if (runIdRef.current !== myRun) return;
        releaseAudio();
        api.stopVoiceRecording();
        const name = err instanceof DOMException ? err.name : '';
        const msg =
          name === 'NotAllowedError'
            ? '麥克風權限未開啟，請檢查 Windows 隱私權設定中的麥克風權限。'
            : name === 'NotFoundError' || name === 'OverconstrainedError'
            ? '找不到可用的麥克風，請插入麥克風或於設定中切換裝置。'
            : '無法啟動麥克風收音，請確認裝置狀態後重試。';
        updateStatus('error');
        setErrorMessage(msg);
      }
    },
    [clearCaptionDisplay, ensureMicOpen, onLanguageChange, releaseAudio, updateStatus]
  );

  // 外部（固定工具列）於即時字幕模式切換目標語言時即時無縫重連
  useEffect(() => {
    if (mode !== 'caption' || language === activeLangRef.current) return;
    activeLangRef.current = language;
    void window.soilAPI?.saveSettings({ captionLanguage: language });
    if (status === 'ready') {
      updateStatus('starting');
      clearCaptionDisplay();
      void window.soilAPI?.changeCaptionLanguage(language).then((res) => {
        if (res && !res.ok) {
          updateStatus('error');
          setErrorMessage(res.error || '切換字幕語言失敗。');
        }
      });
    } else {
      void startVoiceMode('caption', { language });
    }
  }, [clearCaptionDisplay, language, mode, startVoiceMode, status, updateStatus]);

  useEffect(() => {
    if (showSettings) void refreshMics();
  }, [refreshMics, showSettings]);

  // 監聽主行程推送的即時字幕與狀態事件
  useEffect(() => {
    const api = window.soilAPI;
    if (!api) return;
    const unsub = api.onCaptionUpdate((update: CaptionUpdateEvent) => {
      if (activeModeRef.current !== 'caption') return;
      if (update.type === 'connecting') {
        updateStatus('starting');
        return;
      }
      if (update.type === 'ready') {
        updateStatus('ready');
        setErrorMessage('');
        return;
      }
      if (update.type === 'reconnecting') {
        updateStatus('reconnecting');
        clearCaptionDisplay();
        return;
      }
      if (update.type === 'stopped') {
        updateStatus('idle');
        return;
      }
      if (update.type === 'error') {
        releaseAudio();
        clearCaptionDisplay();
        updateStatus('error');
        setErrorMessage(update.message);
        return;
      }
      if (update.type === 'caption-preview') {
        shownIdRef.current = undefined;
        showCaptionText(update.text, true);
        return;
      }
      if (update.type === 'caption') {
        pendingTextRef.current = (pendingTextRef.current + update.text).slice(-650);
        const trimmed = pendingTextRef.current.trim();
        if (trimmed) {
          shownIdRef.current = update.id;
          showCaptionText(trimmed, false);
        }
        if (update.end) {
          pendingTextRef.current = '';
        }
        return;
      }
      if (update.type === 'caption-polished') {
        if (shownIdRef.current === update.id && displayedTextRef.current === update.original) {
          showCaptionText(update.text, false);
        }
        return;
      }
      if (update.type === 'boundary' || update.type === 'speech-start') {
        pendingTextRef.current = '';
        return;
      }
      if (update.type === 'clear') {
        clearCaptionDisplay();
      }
    });
    return () => unsub();
  }, [clearCaptionDisplay, releaseAudio, showCaptionText, updateStatus]);

  // 隨 mode 切換啟動、無縫切換或完全停止收音
  useEffect(() => {
    if (mode === 'off') {
      runIdRef.current += 1;
      activeModeRef.current = 'off';
      releaseAudio();
      window.soilAPI?.stopVoiceRecording();
      clearCaptionDisplay();
      updateStatus('idle');
      setErrorMessage('');
      return;
    }
    void startVoiceMode(mode);
  }, [clearCaptionDisplay, mode, releaseAudio, startVoiceMode, updateStatus]);

  // 元件卸載時釋放麥克風
  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      activeModeRef.current = 'off';
      releaseAudio();
      window.soilAPI?.stopVoiceRecording();
    };
  }, [releaseAudio]);

  useEffect(() => {
    const onDeviceChange = () => void refreshMics();
    navigator.mediaDevices?.addEventListener('devicechange', onDeviceChange);
    return () => navigator.mediaDevices?.removeEventListener('devicechange', onDeviceChange);
  }, [refreshMics]);

  const handleApplySettings = async () => {
    const cleanTerms = terms.trim().slice(0, 500);
    await window.soilAPI?.saveSettings({
      captionLanguage: language,
      captionMicDeviceId: micDeviceId,
      captionTerms: cleanTerms,
      captionFastMode: fastMode,
      captionPolishZh: polishZh,
    });
    onCloseSettings();
    if (mode !== 'off') {
      void startVoiceMode(mode, {
        language,
        micDeviceId,
        terms: cleanTerms,
        fastMode,
        polishZh,
        forceReopenMic: micDeviceId !== activeMicRef.current,
      });
    }
  };

  if (mode === 'off' && !showSettings) return null;

  return (
    <>
      {/* 1. 嚴格單列純淨置中字幕條（僅於「即時翻譯字幕」模式顯示；「背景逐字稿」模式 100% 隱藏零遮擋） */}
      {mode === 'caption' && captionText && (
        <div
          style={{
            bottom: dockCollapsed ? '4px' : '46px',
            paddingLeft: '12px',
            paddingRight: dockCollapsed && !canCenterCleanly ? `${rightReserve}px` : '12px',
          }}
          className="fixed inset-x-0 z-30 flex justify-center pointer-events-none transition-[bottom] duration-150"
        >
          <div
            style={{ maxWidth: `${captionMaxWidthPx}px` }}
            className="rounded-lg bg-[#141b2b]/84 px-3.5 py-1 shadow-xl border border-white/10"
          >
            <p
              ref={captionBoxRef}
              className={`m-0 text-center font-bold tracking-wide text-[clamp(15px,1.45vw,18px)] leading-[1.45] whitespace-nowrap overflow-hidden ${
                isPreview ? 'text-white/82' : 'text-white'
              }`}
            >
              {captionText}
            </p>
          </div>
        </div>
      )}

      {/* 2. 異常提示卡（僅發生錯誤時短暫顯示於底部中央） */}
      {mode !== 'off' && status === 'error' && errorMessage && (
        <div className="fixed bottom-12 inset-x-0 z-35 flex justify-center px-4 pointer-events-none">
          <div
            data-overlay-interactive="true"
            className="pointer-events-auto rounded-2xl bg-surface-lowest/96 border border-red-200 shadow-xl backdrop-blur-xl px-4 py-2.5 flex flex-wrap items-center gap-2.5 text-xs text-red-800 max-w-xl"
            onMouseEnter={() => onHoverChange(true)}
            onMouseLeave={() => onHoverChange(false)}
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span className="flex-1 min-w-[180px] leading-snug">{errorMessage}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {errorMessage.includes('API Key') && (
                <button
                  type="button"
                  onClick={() => window.soilAPI?.openDashboard()}
                  className="rounded-full bg-primary hover:bg-primary-container text-white px-3 py-1 text-[11px] font-semibold transition"
                >
                  前往設定
                </button>
              )}
              <button
                type="button"
                onClick={() => void startVoiceMode(mode, { forceReopenMic: true })}
                className="inline-flex items-center gap-1 rounded-full bg-surface-container hover:bg-surface-low text-on-surface px-2.5 py-1 text-[11px] font-medium transition"
              >
                <RefreshCw className="w-3 h-3" />
                重試
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-full hover:bg-red-100 text-red-700 transition"
                title="關閉收音"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. 課堂語音與字幕設定小卡（固定彈出於右下角工具列正上方） */}
      {showSettings && (
        <div
          data-overlay-interactive="true"
          className="pointer-events-auto fixed bottom-12 right-3 z-45 w-[348px] max-w-[92vw] rounded-2xl bg-surface-lowest/96 border border-outline-variant/70 shadow-2xl backdrop-blur-xl p-4 space-y-3 text-xs text-on-surface"
          onMouseEnter={() => onHoverChange(true)}
          onMouseLeave={() => onHoverChange(false)}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-bold text-on-surface">
              <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
              <span>課堂逐字稿與字幕設定</span>
            </div>
            <button
              type="button"
              onClick={onCloseSettings}
              className="p-1 rounded-full hover:bg-surface-container text-outline hover:text-on-surface"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 雙模式快速切換 */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface-low p-1 border border-outline-variant/50">
            <button
              type="button"
              onClick={() => onModeChange('transcript')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                mode === 'transcript'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              <Mic className="w-3 h-3" />
              <span>靜默逐字稿（省額度）</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange('caption')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                mode === 'caption'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              <Captions className="w-3 h-3" />
              <span>即時翻譯字幕</span>
            </button>
          </div>

          {/* 逐字稿累積進度 */}
          <div className="rounded-xl bg-secondary-container/45 border border-secondary/25 px-3 py-2 text-[11px] text-on-surface-variant flex items-center justify-between gap-2">
            <span>
              本堂已記錄 <strong className="text-primary">{transcriptStatus.segmentCount}</strong> 段逐字稿
              {transcriptStatus.pendingChunks > 0 ? `（${transcriptStatus.pendingChunks} 段轉錄中…）` : ''}
            </span>
            <span className="text-[10px] text-outline shrink-0">下課自動匯出 .md</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                字幕目標語言
              </label>
              <select
                value={language}
                onChange={(e) => {
                  onLanguageChange(e.target.value as CaptionLanguageCode);
                  e.currentTarget.blur();
                }}
                className="w-full rounded-lg bg-surface-low border border-outline-variant/70 px-2 py-1.5 text-xs text-on-surface focus:border-primary focus:outline-none"
              >
                {CAPTION_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                麥克風裝置
              </label>
              <select
                value={micDeviceId}
                onChange={(e) => {
                  setMicDeviceId(e.target.value);
                  e.currentTarget.blur();
                }}
                className="w-full rounded-lg bg-surface-low border border-outline-variant/70 px-2 py-1.5 text-xs text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="">系統預設</option>
                {mics.map((m) => (
                  <option key={m.deviceId} value={m.deviceId}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
              課堂用語與專有名詞（逐字稿與翻譯共用）
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              placeholder="例如：SOIL Class、可視化與可識化、李俊儀"
              className="w-full rounded-lg bg-surface-low border border-outline-variant/70 px-2.5 py-1.5 text-xs text-on-surface focus:border-primary focus:outline-none resize-none"
            />
          </div>

          {mode === 'caption' && (
            <div className="space-y-1.5 pt-0.5">
              <label className="flex items-start gap-2 cursor-pointer text-[11px] text-on-surface-variant">
                <input
                  type="checkbox"
                  checked={fastMode}
                  onChange={(e) => setFastMode(e.target.checked)}
                  className="accent-primary mt-0.5"
                />
                <span>中英快速字幕（講華語時搶先顯示辨識結果，Live 譯文抵達自動替換）</span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer text-[11px] text-on-surface-variant">
                <input
                  type="checkbox"
                  checked={polishZh}
                  onChange={(e) => setPolishZh(e.target.checked)}
                  className="accent-primary mt-0.5"
                />
                <span>潤飾繁中字幕（段落結束後輕度修整標點與贅詞）</span>
              </label>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1 border-t border-outline-variant/40">
            <button
              type="button"
              onClick={onCloseSettings}
              className="rounded-full px-3 py-1.5 text-[11px] text-on-surface-variant hover:bg-surface-container transition"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => void handleApplySettings()}
              className="rounded-full bg-primary hover:bg-primary-container text-white px-3.5 py-1.5 text-[11px] font-semibold transition"
            >
              套用設定
            </button>
          </div>
        </div>
      )}
    </>
  );
};
