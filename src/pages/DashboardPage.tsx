import React, { useEffect, useState } from 'react';
import {
  Captions,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  Monitor,
  Play,
  RefreshCw,
  Scissors,
  Settings,
  Sparkles,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import {
  AppSettings,
  CAPTION_LANGUAGES,
  CaptionLanguageCode,
  DEFAULT_GEMINI_MODEL,
  DisplayInfo,
  ExportSessionResult,
  PendingCloudSession,
  SessionSnapshot,
} from '../shared/types';
import { ClassSetup } from '../components/ClassSetup';
import { BrandLogo } from '../components/BrandLogo';
import { AiSettingsModal } from '../components/AiSettingsModal';

export const DashboardPage: React.FC = () => {
  const [project, setProject] = useState('');
  const [key, setKey] = useState('');
  const [configured, setConfigured] = useState(false);
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const selectProject = (url: string) => {
    if (url !== project) { setKey(''); setShowKey(false); }
    setProject(url);
  };
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [className, setClassName] = useState('SOIL 互動課堂');
  const [rosterText, setRosterText] = useState('');
  const [showRoster, setShowRoster] = useState(false);
  const [showCaptionPrefs, setShowCaptionPrefs] = useState(false);
  const [captionMics, setCaptionMics] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [selectedDisplayId, setSelectedDisplayId] = useState<number>(0);
  const [session, setSession] = useState<SessionSnapshot | null>(null);
  const [settings, setSettings] = useState<AppSettings>({
    geminiApiKey: '',
    geminiModel: DEFAULT_GEMINI_MODEL,
    autoDetectSlideQuestion: true,
    fastAutoDetectModel: true,
    autoSendAfterAi: false,
    autoAiQualityScoring: true,
    defaultClassName: 'SOIL 互動課堂',
    defaultRoster: [],
    captionLanguage: 'zh-Hant',
    captionMicDeviceId: '',
    captionTerms: '',
    captionFastMode: false,
    captionPolishZh: false,
    autoStartTranscript: false,
  });
  const [showAiSettings, setShowAiSettings] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [canResume, setCanResume] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<ExportSessionResult | null>(null);
  const [pendingSessions, setPendingSessions] = useState<PendingCloudSession[]>([]);
  const [loadingPending, setLoadingPending] = useState(false);
  const [pendingBusyId, setPendingBusyId] = useState<string | null>(null);

  const buildProfile = (proj = project, secret = key) =>
    proj.trim().replace(/\/$/, '') + '\n' + secret.trim();

  const refreshPendingSessions = async (proj = project, secret = key) => {
    const p = proj.trim().replace(/\/$/, '');
    const k = secret.trim();
    if (!window.soilAPI || !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(p) || !/^[a-f0-9]{64}$/.test(k)) {
      setPendingSessions([]);
      return;
    }
    setLoadingPending(true);
    try {
      const list = await window.soilAPI.listPendingSessions(`${p}\n${k}`);
      setPendingSessions(list);
    } catch {
      // 尚未升級至加分版或離線時靜默略過
    } finally {
      setLoadingPending(false);
    }
  };

  useEffect(() => {
    const api = window.soilAPI;
    if (!api) return;

    api.canResume().then(setCanResume).catch(() => setError('無法檢查上次課堂。'));
    api.drawingKey('load').then(saved => {
      if (!saved) return;
      const [url, secret] = saved.includes('\n') ? saved.split('\n') : ['https://hinfmupesrivsjecbtln.supabase.co',saved];
      setProject(url);
      setKey(secret);
      setRemember(true);
      setConfigured(true);
      void refreshPendingSessions(url, secret);
    }).catch(() => setError('無法還原授權碼，請重新輸入。'));
    api.getSettings().then((s) => {
      setSettings(s);
      setClassName(s.defaultClassName || 'SOIL 互動課堂');
      setRosterText((s.defaultRoster || []).join('\n'));
    });

    api.getDisplays().then((list) => {
      setDisplays(list);
      const ext = list.find((d) => !d.isPrimary) || list[0];
      if (ext) setSelectedDisplayId(ext.id);
    });

    api.getSession().then(setSession);
    const unsub = api.onSessionUpdate(setSession);
    const unsubExport = api.onExportCompleted((res) => {
      setLastExport(res);
      void refreshPendingSessions();
    });
    return () => {
      unsub();
      unsubExport();
    };
  }, []);

  useEffect(() => {
    if (!showCaptionPrefs || !navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        setCaptionMics(
          devices
            .filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default')
            .map((d, idx) => ({ deviceId: d.deviceId, label: d.label || `麥克風 ${idx + 1}` }))
        );
      })
      .catch(() => {});
  }, [showCaptionPrefs]);

  const parsedRoster = rosterText
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const handleStartSession = async (resume = false) => {
    if (starting || !window.soilAPI) return;
    if (canResume && !resume && !window.confirm('另開新課會取代本機的接續紀錄，原雲端課堂不會自動下課。確定另開？')) return;
    setStarting(true);
    setError('');
    try {
      const profile = project.trim().replace(/\/$/, '') + '\n' + key.trim();
      const snap = await window.soilAPI.startSession({
        resume, profile, className: className.trim() || 'SOIL 互動課堂', roster: parsedRoster, displayId: selectedDisplayId,
      });
      setCanResume(false);
      setSession(snap);
      if (remember) { await window.soilAPI.drawingKey('save', profile); setConfigured(true); }
      else { setKey(''); setConfigured(false); }
    } catch (e) {
      if (resume) window.soilAPI.canResume().then(setCanResume).catch(() => {});
      setError(e instanceof Error ? e.message : '無法啟動雲端課堂。');
    } finally { setStarting(false); }
  };

  const handleStopAndExport = async (purgeAfterExport = true) => {
    if (exporting || !window.soilAPI) return;
    setExporting(true);
    setError('');
    try {
      const res = await window.soilAPI.exportAndCleanupSession({
        stopActive: true,
        purgeAfterExport,
      });
      if (!res.ok) {
        setError(res.error || '匯出失敗，請重試。');
      } else {
        setLastExport(res);
        void refreshPendingSessions();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '匯出失敗，請重試。');
    } finally {
      setExporting(false);
    }
  };

  const handleStopSession = async () => {
    try {
      const snap = await window.soilAPI?.stopSession();
      if (snap) setSession(snap);
      void refreshPendingSessions();
    } catch { setError('尚未確認下課，請檢查網路後重試。'); }
  };

  const handlePendingExport = async (sessionId: string) => {
    if (pendingBusyId || !window.soilAPI) return;
    setPendingBusyId(sessionId);
    setError('');
    try {
      const res = await window.soilAPI.exportAndCleanupSession({
        profile: buildProfile(),
        sessionId,
        stopActive: false,
        purgeAfterExport: true,
      });
      if (!res.ok) setError(res.error || '補下載失敗，請重試。');
      else {
        setLastExport(res);
        await refreshPendingSessions();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '補下載失敗，請重試。');
    } finally {
      setPendingBusyId(null);
    }
  };

  const handlePendingPurge = async (sessionId: string) => {
    if (pendingBusyId || !window.soilAPI) return;
    setPendingBusyId(sessionId);
    setError('');
    try {
      await window.soilAPI.purgeCloudSession(buildProfile(), sessionId);
      await refreshPendingSessions();
    } catch (e) {
      setError(e instanceof Error ? e.message : '清除失敗，請重試。');
    } finally {
      setPendingBusyId(null);
    }
  };

  const activeShortUrl = session?.connection.shortUrl || '';
  const activeJoinUrl = activeShortUrl || session?.connection.publicUrl || '';
  const connectedCount = session?.participants.filter((p) => p.connected).length || 0;
  const totalJoinedCount = session?.participants.length || 0;

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col justify-between p-8 overflow-y-auto selection:bg-primary-fixed selection:text-primary">
      <div className="max-w-xl w-full mx-auto space-y-6">
        {/* Brand Header */}
        <header className="flex items-center justify-between gap-4">
          <BrandLogo size="lg" />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className="rounded-full bg-surface-container text-on-surface-variant px-3 py-1 text-xs font-medium">
              截圖即出題
            </span>
            <span className="rounded-full bg-secondary-container text-on-secondary-container px-3 py-1 text-xs font-bold">
              加分版・雲端紀錄
            </span>
          </div>
        </header>

        {/* Core Flow Intro Pill */}
        <div className="rounded-2xl bg-surface-low border border-outline-variant/60 px-5 py-3.5 flex items-center gap-3 text-xs text-on-surface-variant">
          <Scissors className="w-4 h-4 text-primary shrink-0" />
          <span>
            上課時無論開 <strong className="text-on-surface">PPT、Word、PDF 或任何畫面</strong>，按{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-surface-lowest border border-outline-variant/70 font-mono text-[11px] text-primary font-semibold">
              Alt+A
            </kbd>{' '}
            框選截圖 → Gemini AI 優先自動判讀原題與題型（資訊不足時再由老師手動選擇），馬上送給全班互動。
          </span>
        </div>

        {/* Live Session Banner */}
        {session?.isRunning && session.needsBackendUpgrade && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs text-amber-900 space-y-1">
            <div className="font-bold">偵測到此 Supabase 專案尚未升級至加分版後端（仍為 v0.6）</div>
            <div>
              基本七種題型仍可正常使用；請先結束本堂課，展開下方「<strong>Supabase 雲端設定 → 首次安裝或舊版升級 · 一鍵部署</strong>」完成一鍵升級，即可啟用彈幕、加分榜、離開畫面人數偵測與下課雙檔匯出。
            </div>
          </div>
        )}

        {session?.isRunning && (
          <div className="rounded-2xl bg-secondary-container/50 border border-secondary/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                課堂進行中
              </span>
              <span className="font-mono font-bold text-primary bg-surface-lowest border border-outline-variant/60 rounded-full px-3 py-0.5">
                代碼 {session.connection.roomCode}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-on-surface">
                <Users className="w-3.5 h-3.5 text-primary" />
                畫面內 {connectedCount} / 入班 {totalJoinedCount} 人
              </span>
              {activeShortUrl && (
                <span className="font-mono font-bold text-primary bg-surface-lowest border border-primary/25 rounded-full px-2.5 py-0.5">
                  {activeShortUrl.replace(/^https?:\/\//i, '')}
                </span>
              )}
            </div>

            {activeJoinUrl && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(activeJoinUrl);
                  setCopiedUrl(true);
                  setTimeout(() => setCopiedUrl(false), 1800);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-surface-lowest hover:bg-surface border border-outline-variant/80 px-3 py-1 text-primary font-medium transition"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUrl ? '已複製' : activeShortUrl ? '複製短網址' : '複製學生連結'}
              </button>
            )}
          </div>
        )}

        {/* Export Completed Banner */}
        {lastExport?.ok && (
          <div className="rounded-2xl bg-secondary-container/45 border border-secondary/40 p-4 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-bold text-primary flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-secondary" />
                  <span>
                    本堂互動紀錄已安全存至本機（.xlsx ＋ 離線 .html
                    {lastExport.transcriptPath ? ` ＋ 逐字稿 .md（${lastExport.transcriptCount || 0} 段）` : ''}）
                  </span>
                </div>
                <div className="text-[11px] text-on-surface-variant break-all">
                  {lastExport.folderPath}
                </div>
                {lastExport.purgedCloud && (
                  <div className="text-[11px] font-semibold text-secondary">
                    ✓ 已同步清空該堂課的雲端資料庫與圖片暫存，不佔 Supabase 空間
                  </div>
                )}
                {lastExport.warning && (
                  <div className="text-[11px] text-amber-800">{lastExport.warning}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLastExport(null)}
                className="text-outline hover:text-on-surface text-xs px-1"
              >
                關閉
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {lastExport.folderPath && (
                <button
                  type="button"
                  onClick={() => window.soilAPI?.openLocalPath(lastExport.folderPath!)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary hover:bg-primary-container text-white px-3.5 py-1.5 font-semibold transition"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  開啟儲存資料夾
                </button>
              )}
              {lastExport.htmlPath && (
                <button
                  type="button"
                  onClick={() => window.soilAPI?.openLocalPath(lastExport.htmlPath!)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-lowest hover:bg-surface border border-outline-variant/80 text-primary px-3.5 py-1.5 font-semibold transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  開啟離線 HTML 精華報告
                </button>
              )}
              {lastExport.transcriptPath && (
                <button
                  type="button"
                  onClick={() => window.soilAPI?.openLocalPath(lastExport.transcriptPath!)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-lowest hover:bg-surface border border-outline-variant/80 text-primary px-3.5 py-1.5 font-semibold transition"
                >
                  <FileText className="w-3.5 h-3.5" />
                  開啟課堂逐字稿（.md）
                </button>
              )}
            </div>
          </div>
        )}

        {/* Main Minimalist Launcher Card */}
        <section className="rounded-2xl bg-surface-lowest border border-outline-variant/80 p-6 space-y-5 shadow-xs">
          {/* Class Name */}
          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1.5">
              課堂名稱（顯示於學生手機頁上方）
            </label>
            <input
              type="text"
              disabled={Boolean(session?.isRunning)}
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="例如：土壤力學導論"
              className="w-full rounded-xl bg-surface-low/70 border border-outline-variant/70 focus:bg-surface-lowest focus:border-primary focus:outline-none px-4 py-2.5 text-base font-medium text-on-surface disabled:opacity-60"
            />
          </div>

          {/* Target Monitor */}
          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1.5">
              懸浮工具列顯示螢幕
            </label>
            <div className="flex items-center gap-2 rounded-xl bg-surface-low/70 border border-outline-variant/70 px-3.5 py-2.5 text-sm">
              <Monitor className="w-4 h-4 text-primary shrink-0" />
              <select
                value={selectedDisplayId}
                disabled={Boolean(session?.isRunning)}
                onChange={(e) => setSelectedDisplayId(Number(e.target.value))}
                className="flex-1 bg-transparent text-on-surface focus:outline-none cursor-pointer disabled:opacity-60"
              >
                {displays.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Gemini AI Status & Mode */}
          <div className="rounded-xl bg-surface-low/70 border border-outline-variant/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-on-surface flex items-center gap-2">
                    <span>Gemini AI 辨識截圖出題</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        settings.geminiApiKey
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-container text-outline'
                      }`}
                    >
                      {settings.geminiApiKey ? '已設定金鑰' : '未設定'}
                    </span>
                  </div>
                  <div className="text-[11px] text-on-surface-variant truncate">
                    模型：{settings.geminiModel}（未設金鑰仍可免 AI 直接發圖互動）
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAiSettings(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-lowest hover:bg-surface-container border border-outline-variant/80 px-3.5 py-1.5 text-xs font-medium text-on-surface shrink-0 transition"
              >
                <Settings className="w-3.5 h-3.5 text-primary" />
                設定
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-outline-variant/40">
              <label className="flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoDetectSlideQuestion}
                  onChange={async (e) => {
                    const next = await window.soilAPI?.saveSettings({
                      autoDetectSlideQuestion: e.target.checked,
                    });
                    if (next) setSettings(next);
                  }}
                  className="accent-primary"
                />
                <span>截圖後優先由 AI 自動判讀原題與題型（資訊不足時自動退回老師手動選擇）</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer pl-5">
                <input
                  type="checkbox"
                  disabled={!settings.autoDetectSlideQuestion}
                  checked={settings.fastAutoDetectModel}
                  onChange={async (e) => {
                    const next = await window.soilAPI?.saveSettings({
                      fastAutoDetectModel: e.target.checked,
                    });
                    if (next) setSettings(next);
                  }}
                  className="accent-primary disabled:opacity-50"
                />
                <span className={settings.autoDetectSlideQuestion ? '' : 'opacity-50'}>
                  原題判讀採用極速模型（gemini-3.5-flash-lite，大幅縮短等待時間）
                </span>
              </label>

              <label className="flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoSendAfterAi}
                  onChange={async (e) => {
                    const next = await window.soilAPI?.saveSettings({
                      autoSendAfterAi: e.target.checked,
                    });
                    if (next) setSettings(next);
                  }}
                  className="accent-primary"
                />
                <span>AI 確認原題完成後直接送出給學生（資訊不足時一律停下由老師確認）</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoAiQualityScoring}
                  onChange={async (e) => {
                    const next = await window.soilAPI?.saveSettings({
                      autoAiQualityScoring: e.target.checked,
                    });
                    if (next) setSettings(next);
                  }}
                  className="accent-primary"
                />
                <span>簡答／文字雲收題後，自動於背景由 Gemini 依回答品質給予參考加分（+0/+1/+3，免手動處理）</span>
              </label>
            </div>
          </div>

          {/* Optional Roster Drawer */}
          <div className="rounded-xl border border-outline-variant/60 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowRoster((v) => !v)}
              className="w-full px-4 py-2.5 bg-surface-low/50 hover:bg-surface-low flex items-center justify-between text-xs font-medium text-on-surface-variant transition"
            >
              <span>班級名單（抽籤＋課後出席比對・選填・目前 {parsedRoster.length} 人）</span>
              {showRoster ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showRoster && (
              <div className="p-4 bg-surface-lowest border-t border-outline-variant/40 space-y-2">
                <p className="text-[11px] text-outline">
                  每行一位姓名；上課抽籤可從名單抽取，下課匯出 Excel 時也會自動比對「出席／未到／不在名單」。
                </p>
                <textarea
                  rows={5}
                  disabled={Boolean(session?.isRunning)}
                  value={rosterText}
                  onChange={(e) => setRosterText(e.target.value)}
                  placeholder={'王小明\n林佳穎\n陳柏翰'}
                  className="w-full rounded-lg bg-surface-low/60 border border-outline-variant/70 focus:border-primary focus:outline-none p-3 text-xs text-on-surface leading-relaxed"
                />
              </div>
            )}
          </div>

          {/* Optional Live Caption Preferences Drawer */}
          <div className="rounded-xl border border-outline-variant/60 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowCaptionPrefs((v) => !v)}
              className="w-full px-4 py-2.5 bg-surface-low/50 hover:bg-surface-low flex items-center justify-between text-xs font-medium text-on-surface-variant transition"
            >
              <span className="inline-flex items-center gap-1.5">
                <Captions className="w-3.5 h-3.5 text-primary" />
                課堂逐字稿與即時翻譯字幕設定（選配・Alt+N 逐字稿／Alt+C 字幕）
              </span>
              {showCaptionPrefs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showCaptionPrefs && (
              <div className="p-4 bg-surface-lowest border-t border-outline-variant/40 space-y-3 text-xs">
                <p className="text-[11px] text-outline leading-relaxed">
                  雙引擎分工：平時中文課按 <strong>Alt+N</strong> 開啟「背景靜默逐字稿」（不顯示字幕、分段走輕量模型更省額度，下課自動存成教學歷程）；有外國學生按 <strong>Alt+C</strong> 開啟單列即時翻譯字幕並同步留稿。全程僅留存本機、不上傳 Supabase。
                </p>

                <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer rounded-lg bg-primary/[0.05] border border-primary/20 px-3 py-2">
                  <input
                    type="checkbox"
                    checked={settings.autoStartTranscript}
                    onChange={async (e) => {
                      const next = await window.soilAPI?.saveSettings({
                        autoStartTranscript: e.target.checked,
                      });
                      if (next) setSettings(next);
                    }}
                    className="accent-primary"
                  />
                  <span>
                    <strong>開課時自動於背景靜默記錄逐字稿</strong>（不顯示螢幕字幕，下課自動併入教學歷程檔）
                  </span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                      預設目標語言
                    </label>
                    <select
                      value={settings.captionLanguage}
                      onChange={async (e) => {
                        const next = await window.soilAPI?.saveSettings({
                          captionLanguage: e.target.value as CaptionLanguageCode,
                        });
                        if (next) setSettings(next);
                      }}
                      className="w-full rounded-lg bg-surface-low/60 border border-outline-variant/70 focus:border-primary focus:outline-none px-2.5 py-2 text-xs text-on-surface"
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
                      value={settings.captionMicDeviceId}
                      onChange={async (e) => {
                        const next = await window.soilAPI?.saveSettings({
                          captionMicDeviceId: e.target.value,
                        });
                        if (next) setSettings(next);
                      }}
                      className="w-full rounded-lg bg-surface-low/60 border border-outline-variant/70 focus:border-primary focus:outline-none px-2.5 py-2 text-xs text-on-surface"
                    >
                      <option value="">系統預設麥克風</option>
                      {captionMics.map((m) => (
                        <option key={m.deviceId} value={m.deviceId}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
                    課堂用語與專有名詞（選填，最多 500 字）
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={settings.captionTerms}
                    onChange={(e) => setSettings((prev) => ({ ...prev, captionTerms: e.target.value }))}
                    onBlur={async () => {
                      const next = await window.soilAPI?.saveSettings({
                        captionTerms: settings.captionTerms.trim().slice(0, 500),
                      });
                      if (next) setSettings(next);
                    }}
                    placeholder="例如：SOIL Class、可視化與可識化、李俊儀、心智圖"
                    className="w-full rounded-lg bg-surface-low/60 border border-outline-variant/70 focus:border-primary focus:outline-none p-2.5 text-xs text-on-surface"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.captionFastMode}
                      onChange={async (e) => {
                        const next = await window.soilAPI?.saveSettings({
                          captionFastMode: e.target.checked,
                        });
                        if (next) setSettings(next);
                      }}
                      className="accent-primary"
                    />
                    <span>講華語時啟用「中英快速字幕」（先顯示暫稿／英文暫譯，Live 譯文抵達時自動覆蓋）</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.captionPolishZh}
                      onChange={async (e) => {
                        const next = await window.soilAPI?.saveSettings({
                          captionPolishZh: e.target.checked,
                        });
                        if (next) setSettings(next);
                      }}
                      className="accent-primary"
                    />
                    <span>潤飾繁中字幕（段落完成後輕度修整標點與贅詞，保留原意與數字）</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {!session?.isRunning && (
            <details open={!configured || !!error} className="rounded-xl border border-outline-variant p-3 text-sm">
              <summary className="cursor-pointer">Supabase 雲端設定</summary>
              <ClassSetup project={project} teacherKey={key} busy={busy || starting} setBusy={setBusy}
                selectProject={selectProject} installed={async (secret, verified) => {
                  setError('');
                  setKey(secret);
                  setShowKey(false);
                  if (verified && remember) {
                    try { await window.soilAPI?.drawingKey('save', project.trim().replace(/\/$/, '') + '\n' + secret); }
                    catch { setError('部署成功，但 Windows 無法保存設定。請先備份教師授權碼。'); }
                  }
                }} />
              <fieldset disabled={busy || starting}>
              <label className="block mt-3">Project URL
                <input className="block w-full p-2 rounded-lg bg-surface" value={project} placeholder="https://你的專案.supabase.co"
                  onChange={e => selectProject(e.target.value)} />
              </label>
              <label className="block mt-2">教師授權碼
                <input className="block w-full p-2 rounded-lg bg-surface" type={showKey ? 'text' : 'password'} autoComplete="off" value={key}
                  onChange={e => setKey(e.target.value)} />
              </label>
              {key && <button type="button" className="text-primary mt-1" onClick={()=>setShowKey(!showKey)}>
                {showKey ? '隱藏授權碼' : '顯示授權碼以便備份'}
              </button>}
              <label className="flex gap-2 mt-3">
                <input type="checkbox" checked={remember} onChange={e => {
                  setRemember(e.target.checked);
                  if (!e.target.checked) window.soilAPI?.drawingKey('clear').catch(() => setError('清除失敗，請重試。'));
                }} /> 在這台電腦加密記住設定（共用電腦請勿勾選）
              </label>
              </fieldset>
            </details>
          )}
          {/* Pending Cloud Sessions Safety Net (download & purge old sessions) */}
          {!session?.isRunning && pendingSessions.length > 0 && (
            <div className="rounded-xl bg-amber-50/75 border border-amber-200/80 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-amber-900">
                  雲端尚有 {pendingSessions.length} 堂暫存課堂紀錄（下載後可自動清除，保持資料庫輕量）
                </span>
                <button
                  type="button"
                  disabled={loadingPending}
                  onClick={() => void refreshPendingSessions()}
                  className="inline-flex items-center gap-1 text-[11px] text-amber-900 hover:underline disabled:opacity-40"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingPending ? 'animate-spin' : ''}`} />
                  重新整理
                </button>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {pendingSessions.map((item) => {
                  const isBusy = pendingBusyId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg bg-white/90 border border-amber-200/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-on-surface truncate">
                          {item.title} <span className="font-mono text-[11px] text-outline">#{item.code}</span>
                        </div>
                        <div className="text-[11px] text-on-surface-variant">
                          {new Date(item.createdAt).toLocaleString('zh-TW', { hour12: false })}・{item.participantCount} 人・{item.questionCount} 題・{item.messageCount} 彈幕
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={Boolean(pendingBusyId)}
                          onClick={() => void handlePendingExport(item.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-primary hover:bg-primary-container text-white px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-40"
                        >
                          {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                          下載並清雲端
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(pendingBusyId)}
                          onClick={() => void handlePendingPurge(item.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-surface-container hover:bg-red-100 hover:text-red-700 text-on-surface-variant px-2 py-1 text-[11px] font-medium transition disabled:opacity-40"
                          title="不下載，直接刪除此堂雲端暫存"
                        >
                          <Trash2 className="w-3 h-3" />
                          清除
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          {canResume && !session?.isRunning && (
            <div className="space-y-2">
              <p className="text-sm">偵測到上次課堂。請使用原教師授權碼，學生可沿用原連結。</p>
              <button type="button" disabled={starting || busy} onClick={() => void handleStartSession(true)}
                className="w-full rounded-full bg-primary text-white font-semibold py-3 disabled:opacity-50">
                接續上次課堂
              </button>
            </div>
          )}
          {/* Primary Launch Button */}
          {session?.isRunning ? (
            <div className="space-y-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleStopAndExport(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary hover:bg-primary-container disabled:opacity-50 text-white font-semibold py-3.5 text-sm shadow-xs transition"
              >
                {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {exporting ? '正在下載紀錄（.xlsx + .html）並清理雲端…' : '下課並下載紀錄（存檔後自動清除雲端）'}
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleStopSession}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-surface-container hover:bg-tertiary hover:text-white text-on-surface-variant font-medium py-2.5 text-xs transition"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                直接下課（稍後再從雲端補下載或清除）
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={starting || busy} onClick={() => void handleStartSession()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary hover:bg-primary-container text-white font-medium py-3.5 text-base shadow-sm transition active:scale-[0.99]"
            >
              <Play className="w-4 h-4 fill-current" />
              {starting ? '正在連接雲端課堂…' : canResume ? '另開新課' : '開始上課（啟動懸浮工具列）'}
            </button>
          )}
        </section>
      </div>

      {/* Footer Shortcuts Legend */}
      <footer className="max-w-xl w-full mx-auto pt-6 mt-6 border-t border-outline-variant/50 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-on-surface-variant">
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold">Alt+A</kbd> 框選截圖出題
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-surface-container">Alt+S</kbd> 停止作答
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-surface-container">Alt+D</kbd> 螢幕畫筆
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-surface-container">Alt+T</kbd> 計時
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-surface-container">Alt+R</kbd> 抽籤
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-surface-container">Alt+Q</kbd> QR Code
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-surface-container">Alt+B</kbd> 彈幕
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-surface-container">Alt+N</kbd> 背景逐字稿
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-surface-container">Alt+C</kbd> 即時字幕
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 rounded bg-surface-container">Alt+L</kbd> 課堂看板
        </span>
      </footer>

      <AiSettingsModal
        visible={showAiSettings}
        onClose={() => setShowAiSettings(false)}
        onSaved={setSettings}
      />
    </div>
  );
};
