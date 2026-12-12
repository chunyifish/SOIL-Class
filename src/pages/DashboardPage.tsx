import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  Monitor,
  Play,
  RefreshCw,
  Scissors,
  Settings,
  Sparkles,
  Square,
  Users,
  Wifi,
} from 'lucide-react';
import { AppSettings, DisplayInfo, SessionSnapshot } from '../shared/types';
import { BrandLogo } from '../components/BrandLogo';
import { AiSettingsModal } from '../components/AiSettingsModal';

export const DashboardPage: React.FC = () => {
  const [className, setClassName] = useState('SOIL 互動課堂');
  const [rosterText, setRosterText] = useState('');
  const [showRoster, setShowRoster] = useState(false);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [selectedDisplayId, setSelectedDisplayId] = useState<number>(0);
  const [session, setSession] = useState<SessionSnapshot | null>(null);
  const [settings, setSettings] = useState<AppSettings>({
    geminiApiKey: '',
    geminiModel: 'gemini-4-hydrogen',
    autoDetectSlideQuestion: true,
    fastAutoDetectModel: true,
    autoSendAfterAi: false,
    defaultClassName: 'SOIL 互動課堂',
    defaultRoster: [],
  });
  const [showAiSettings, setShowAiSettings] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [prewarmSeconds, setPrewarmSeconds] = useState(0);

  const isPrewarming =
    !session?.isRunning && session?.connection.tunnelStatus === 'starting';

  useEffect(() => {
    if (!isPrewarming) {
      setPrewarmSeconds(0);
      return;
    }
    setPrewarmSeconds(1);
    const timer = window.setInterval(() => {
      setPrewarmSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPrewarming]);

  useEffect(() => {
    const api = window.soilAPI;
    if (!api) return;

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
    return () => unsub();
  }, []);

  const parsedRoster = rosterText
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const handleStartSession = async () => {
    const snap = await window.soilAPI?.startSession({
      className: className.trim() || 'SOIL 互動課堂',
      roster: parsedRoster,
      displayId: selectedDisplayId,
    });
    if (snap) setSession(snap);
  };

  const handleStopSession = async () => {
    const snap = await window.soilAPI?.stopSession();
    if (snap) setSession(snap);
  };

  const activeJoinBase =
    session?.connection.activeUrlMode === 'public' && session.connection.publicUrl
      ? session.connection.publicUrl
      : session?.connection.lanUrl || '';
  const activeJoinUrl = session?.isRunning
    ? `${activeJoinBase}/?code=${session.connection.roomCode}`
    : '';
  const connectedCount = session?.participants.filter((p) => p.connected).length || 0;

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
            {!session?.isRunning && (
              <a href="#/drawing-pilot" className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                大班手繪測試
              </a>
            )}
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
                {connectedCount} 人已連線
              </span>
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
                複製學生連結
              </button>
            )}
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
            </div>
          </div>

          {/* Optional Roster Drawer */}
          <div className="rounded-xl border border-outline-variant/60 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowRoster((v) => !v)}
              className="w-full px-4 py-2.5 bg-surface-low/50 hover:bg-surface-low flex items-center justify-between text-xs font-medium text-on-surface-variant transition"
            >
              <span>抽籤備用名單（選填・目前 {parsedRoster.length} 人）</span>
              {showRoster ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showRoster && (
              <div className="p-4 bg-surface-lowest border-t border-outline-variant/40 space-y-2">
                <p className="text-[11px] text-outline">
                  每行一位姓名；若不填寫，上課抽籤會自動從「現場掃碼連線的學生」抽出。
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

          {/* Background Public Tunnel Prewarm Status */}
          {!session?.isRunning && session?.connection && session.connection.tunnelStatus !== 'idle' && (
            <div
              className={`rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs border ${
                session.connection.tunnelStatus === 'ready'
                  ? 'bg-secondary-container/45 border-secondary/30 text-on-secondary-container'
                  : session.connection.tunnelStatus === 'starting'
                  ? 'bg-surface-low/80 border-outline-variant/60 text-on-surface-variant'
                  : 'bg-tertiary-fixed/50 border-tertiary/25 text-on-tertiary-fixed'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {session.connection.tunnelStatus === 'ready' ? (
                  <Wifi className="w-3.5 h-3.5 text-primary shrink-0" />
                ) : session.connection.tunnelStatus === 'starting' ? (
                  <Loader2 className="w-3.5 h-3.5 text-primary animate-spin shrink-0" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                )}
                <span
                  className="truncate"
                  title={session.connection.tunnelError || session.connection.publicUrl || undefined}
                >
                  {session.connection.tunnelStatus === 'ready'
                    ? session.connection.publicUrl?.includes('pinggy')
                      ? '4G/5G 備援公開通道已就緒（開始上課即可秒掃）'
                      : '4G/5G 公開通道已就緒（開始上課即可秒掃）'
                    : session.connection.tunnelStatus === 'starting'
                    ? `4G/5G 公開通道背景預熱中（已等待 ${prewarmSeconds} 秒；可直接點開始上課）`
                    : session.connection.tunnelError || '公開通道暫未就緒，開始上課後將先使用區域網路'}
                </span>
              </div>
              {(session.connection.tunnelStatus === 'error' ||
                (session.connection.tunnelStatus === 'starting' && prewarmSeconds >= 10)) && (
                <button
                  type="button"
                  onClick={() => {
                    setPrewarmSeconds(1);
                    window.soilAPI?.restartTunnel();
                  }}
                  className="shrink-0 underline font-semibold text-xs hover:text-primary transition"
                  title="重新建立一組新的公開網址"
                >
                  {session.connection.tunnelStatus === 'error' ? '重試' : '換新網址'}
                </button>
              )}
            </div>
          )}

          {/* Primary Launch Button */}
          {session?.isRunning ? (
            <button
              type="button"
              onClick={handleStopSession}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-tertiary hover:bg-on-tertiary-fixed text-white font-medium py-3.5 text-base transition"
            >
              <Square className="w-4 h-4 fill-current" />
              結束本堂課並關閉懸浮層
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStartSession}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary hover:bg-primary-container text-white font-medium py-3.5 text-base shadow-sm transition active:scale-[0.99]"
            >
              <Play className="w-4 h-4 fill-current" />
              開始上課（啟動懸浮工具列）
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
      </footer>

      <AiSettingsModal
        visible={showAiSettings}
        onClose={() => setShowAiSettings(false)}
        onSaved={setSettings}
      />
    </div>
  );
};
