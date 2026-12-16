import React, { useEffect, useRef } from 'react';
import {
  BarChart3,
  Captions,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  GripVertical,
  LayoutGrid,
  Loader2,
  MessageSquare,
  Mic,
  PenTool,
  Power,
  QrCode,
  Scissors,
  Settings2,
  Shuffle,
  Timer,
} from 'lucide-react';
import {
  CAPTION_LANGUAGES,
  CaptionLanguageCode,
  SessionSnapshot,
  TranscriptStatusSnapshot,
  VoiceMode,
} from '../../shared/types';
import type { CaptionStatus } from './LiveCaptionBar';
import { BrandLogo } from '../BrandLogo';
import { useDraggable } from '../../hooks/useDraggable';

const CAPTION_SHORT_LABELS: Record<CaptionLanguageCode, string> = {
  'zh-Hant': '繁中',
  en: 'EN',
  ja: '日',
  vi: '越',
  th: '泰',
};

interface DockIconButtonProps {
  active?: boolean;
  activeVariant?: 'primary' | 'secondary';
  pulse?: boolean;
  errorDot?: boolean;
  badge?: number | string;
  label: string;
  shortcut?: string;
  onClick: () => void;
  children: React.ReactNode;
}

const DockIconButton: React.FC<DockIconButtonProps> = ({
  active = false,
  activeVariant = 'primary',
  pulse = false,
  errorDot = false,
  badge,
  label,
  shortcut,
  onClick,
  children,
}) => {
  const activeStyle =
    activeVariant === 'secondary'
      ? 'bg-secondary-container text-on-secondary-container'
      : 'bg-primary/14 text-primary';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={shortcut ? `${label} (${shortcut})` : label}
      className={`group relative inline-flex items-center justify-center shrink-0 rounded-full p-2 transition-all hover:scale-110 active:scale-95 ${
        active ? activeStyle : 'hover:bg-surface-low text-on-surface-variant hover:text-on-surface'
      }`}
    >
      {children}
      {active && (pulse || errorDot) && (
        <span
          className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
            errorDot ? 'bg-red-500' : 'bg-secondary animate-pulse'
          }`}
        />
      )}
      {badge !== undefined && badge !== 0 && badge !== '' && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-primary text-white text-[9px] font-bold leading-none inline-flex items-center justify-center shadow-xs">
          {badge}
        </span>
      )}
      {/* macOS Dock 風格即時懸浮提示標籤 */}
      <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-lg bg-[#141b2b]/92 text-white text-[11px] font-medium whitespace-nowrap shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150">
        {label}
        {shortcut && <span className="ml-1.5 text-[10px] text-white/65 font-mono">{shortcut}</span>}
      </span>
    </button>
  );
};

interface FloatingDockProps {
  session: SessionSnapshot;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  onCollapsedWidthChange?: (width: number) => void;
  drawingMode: boolean;
  showResults: boolean;
  showTimer: boolean;
  showPicker: boolean;
  showQr: boolean;
  showLeaderboard: boolean;
  voiceMode: VoiceMode;
  captionLanguage: CaptionLanguageCode;
  captionStatus: CaptionStatus;
  transcriptStatus: TranscriptStatusSnapshot;
  showCaptionSettings: boolean;
  isSnipFlowActive: boolean;
  onStartSnip: () => void;
  onToggleDraw: () => void;
  onToggleResults: () => void;
  onToggleTimer: () => void;
  onTogglePicker: () => void;
  onToggleQr: () => void;
  onToggleDanmaku: () => void;
  onToggleLeaderboard: () => void;
  onToggleTranscript: () => void;
  onToggleCaption: () => void;
  onCaptionLanguageChange: (language: CaptionLanguageCode) => void;
  onToggleCaptionSettings: () => void;
  onStopSession: () => void;
  onHoverChange: (hovering: boolean) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({
  session,
  collapsed,
  onCollapsedChange,
  onCollapsedWidthChange,
  drawingMode,
  showResults,
  showTimer,
  showPicker,
  showQr,
  showLeaderboard,
  voiceMode,
  captionLanguage,
  captionStatus,
  transcriptStatus,
  showCaptionSettings,
  isSnipFlowActive,
  onStartSnip,
  onToggleDraw,
  onToggleResults,
  onToggleTimer,
  onTogglePicker,
  onToggleQr,
  onToggleDanmaku,
  onToggleLeaderboard,
  onToggleTranscript,
  onToggleCaption,
  onCaptionLanguageChange,
  onToggleCaptionSettings,
  onStopSession,
  onHoverChange,
  onDragStateChange,
}) => {
  const { dragHandleProps, transformStyle, isDragging } = useDraggable(undefined, onDragStateChange);
  const collapsedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!collapsed || !collapsedRef.current || !onCollapsedWidthChange) return;
    const el = collapsedRef.current;
    const report = () => onCollapsedWidthChange(Math.ceil(el.getBoundingClientRect().width));
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, [collapsed, onCollapsedWidthChange, voiceMode, Boolean(session.activeQuestion)]);

  const connectedCount = session.participants.filter((p) => p.connected).length;
  const totalJoined = session.participants.length;
  const awayCount = Math.max(0, totalJoined - connectedCount);
  const presenceLabel = awayCount > 0 ? `${connectedCount}/${totalJoined}人` : `${connectedCount}人`;
  const compactPresenceLabel = awayCount > 0 ? `${connectedCount}/${totalJoined}` : `${connectedCount}`;
  const danmakuCount = (session.danmakuMessages || []).length;
  const activeCount = session.activeQuestion
    ? session.activeQuestion.question.type === 'mcq'
      ? session.activeQuestion.mcqResponses.length
      : session.activeQuestion.question.type === 'pin'
      ? session.activeQuestion.pinResponses.length
      : session.activeQuestion.question.type === 'drawing'
      ? session.activeQuestion.drawingResponses.length
      : new Set(session.activeQuestion.textResponses.map((r) => r.studentId)).size
    : 0;

  if (collapsed) {
    return (
      <div
        ref={collapsedRef}
        data-overlay-interactive="true"
        data-draggable-root="true"
        style={transformStyle}
        className="pointer-events-auto fixed bottom-1 right-2 z-40"
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
      >
        <div
          {...dragHandleProps}
          className={`flex items-center gap-1 whitespace-nowrap rounded-full bg-surface-lowest/95 hover:bg-surface-lowest text-on-surface border border-outline-variant/60 pl-1.5 pr-1.5 py-1 shadow-xl backdrop-blur-xl transition cursor-grab active:cursor-grabbing select-none ${
            isDragging ? 'ring-2 ring-primary/40' : ''
          }`}
        >
          <span
            className="text-outline hover:text-on-surface p-0.5 shrink-0"
            title="按住拖曳移動位置"
          >
            <GripVertical className="w-3 h-3" />
          </span>

          <button
            type="button"
            onClick={onStartSnip}
            className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full bg-primary hover:bg-primary-container text-white px-2 py-1 text-[11px] font-semibold transition"
            title="框選截圖出題 (Alt+A)"
          >
            <Scissors className="w-3 h-3 shrink-0" />
            <span>出題</span>
          </button>

          {session.activeQuestion && (
            <button
              type="button"
              onClick={onToggleResults}
              className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-semibold transition ${
                showResults
                  ? 'bg-primary/14 text-primary border border-primary/35'
                  : 'bg-secondary-container hover:bg-primary hover:text-white text-on-secondary-container border border-secondary/35'
              }`}
              title={
                showResults
                  ? `已回答 ${activeCount}${connectedCount > 0 ? `/${connectedCount}` : ''} 人（點擊收起結果）`
                  : `已回答 ${activeCount}${connectedCount > 0 ? `/${connectedCount}` : ''} 人（點擊展開結果）`
              }
            >
              {showResults ? (
                <BarChart3 className="w-3 h-3 shrink-0" />
              ) : (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    session.activeQuestion.status === 'collecting'
                      ? 'bg-secondary animate-pulse'
                      : 'bg-outline'
                  }`}
                />
              )}
              <span>
                {activeCount}
                {connectedCount > 0 ? `/${connectedCount}` : ''}
              </span>
            </button>
          )}

          {voiceMode === 'caption' && (
            <div className="inline-flex items-center gap-0.5 shrink-0 rounded-full bg-secondary-container/90 text-on-secondary-container pl-1 pr-0.5 py-0.5 border border-secondary/30">
              <button
                type="button"
                onClick={onToggleCaption}
                className="inline-flex items-center gap-0.5 px-1 py-0.5 text-[11px] font-semibold hover:opacity-80 transition"
                title="即時字幕進行中（同步留逐字稿；點擊關閉，快捷鍵 Alt+C）"
              >
                {captionStatus === 'starting' || captionStatus === 'reconnecting' ? (
                  <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                ) : (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      captionStatus === 'error' ? 'bg-red-500' : 'bg-primary animate-pulse'
                    }`}
                  />
                )}
              </button>
              <select
                aria-label="字幕目標語言"
                disabled={captionStatus === 'starting'}
                value={captionLanguage}
                onChange={(e) => {
                  onCaptionLanguageChange(e.target.value as CaptionLanguageCode);
                  e.currentTarget.blur();
                }}
                className="bg-transparent text-[11px] font-bold text-on-secondary-container focus:outline-none cursor-pointer disabled:opacity-50"
                title="切換即時字幕目標語言"
              >
                {CAPTION_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {CAPTION_SHORT_LABELS[l.code]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onToggleCaptionSettings}
                className={`p-0.5 rounded-full transition ${
                  showCaptionSettings ? 'bg-primary text-white' : 'hover:bg-primary/15 text-on-secondary-container'
                }`}
                title="逐字稿與字幕設定（麥克風、課堂用語、快速切換模式）"
              >
                <Settings2 className="w-3 h-3" />
              </button>
            </div>
          )}

          {voiceMode === 'transcript' && (
            <div className="inline-flex items-center gap-0.5 shrink-0 rounded-full bg-secondary-container/90 text-on-secondary-container pl-1.5 pr-0.5 py-0.5 border border-secondary/30">
              <button
                type="button"
                onClick={onToggleTranscript}
                className="inline-flex items-center gap-1 px-0.5 py-0.5 text-[11px] font-semibold hover:opacity-80 transition"
                title={`背景逐字稿錄記中（已錄 ${transcriptStatus.segmentCount} 段，不顯示字幕；點擊暫停，快捷鍵 Alt+N）`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    captionStatus === 'error' ? 'bg-red-500' : 'bg-primary animate-pulse'
                  }`}
                />
                <Mic className="w-3 h-3 shrink-0" />
                {transcriptStatus.segmentCount > 0 && <span>{transcriptStatus.segmentCount}</span>}
              </button>
              <button
                type="button"
                onClick={onToggleCaptionSettings}
                className={`p-0.5 rounded-full transition ${
                  showCaptionSettings ? 'bg-primary text-white' : 'hover:bg-primary/15 text-on-secondary-container'
                }`}
                title="逐字稿與字幕設定"
              >
                <Settings2 className="w-3 h-3" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleQr}
            className={`inline-flex items-center gap-0.5 shrink-0 whitespace-nowrap rounded-full px-1.5 py-1 text-[11px] font-semibold transition ${
              showQr
                ? 'bg-primary/12 text-primary'
                : 'hover:bg-surface-low text-on-surface-variant'
            }`}
            title={
              awayCount > 0
                ? `畫面內 ${connectedCount} 人、離開畫面 ${awayCount} 人（共 ${totalJoined} 人，點擊開關 QR Code）`
                : showQr
                ? '隱藏課堂 QR Code (Alt+Q)'
                : '再次顯示課堂 QR Code (Alt+Q)'
            }
          >
            <QrCode className="w-3 h-3 shrink-0" />
            <span>{compactPresenceLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => onCollapsedChange(false)}
            className="p-0.5 shrink-0 rounded-full hover:bg-surface-low text-outline hover:text-on-surface transition"
            title="展開完整工具列"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 flex justify-center px-2 pointer-events-none">
      <div
        data-overlay-interactive="true"
        data-draggable-root="true"
        style={transformStyle}
        className="pointer-events-auto flex flex-col items-center gap-2 max-w-full"
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
      >
        {/* macOS Dock Style Ultra-Compact Icon Pill */}
        <div
          {...dragHandleProps}
          className={`flex items-center gap-0.5 whitespace-nowrap rounded-full bg-surface-lowest/95 text-on-surface border border-outline-variant/60 pl-2 pr-2 py-1 shadow-xl backdrop-blur-xl select-none ${
            isDragging ? 'ring-2 ring-primary/40 shadow-2xl cursor-grabbing' : ''
          }`}
        >
          <div
            className="flex items-center gap-1 pr-1.5 mr-0.5 shrink-0 cursor-grab active:cursor-grabbing select-none"
            title="按住此處可自由拖曳工具列"
          >
            <GripVertical className="w-3.5 h-3.5 text-outline shrink-0" />
            <BrandLogo size="sm" showClassLabel={false} />
          </div>

          <button
            type="button"
            onClick={onStartSnip}
            className={`inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition hover:scale-[1.03] active:scale-95 ${
              isSnipFlowActive
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-primary hover:bg-primary-container text-white'
            }`}
            title="框選螢幕截圖並由 AI 協助出題 (Alt+A)"
          >
            <Scissors className="w-3.5 h-3.5 shrink-0" />
            <span>截圖出題</span>
          </button>

          {session.activeQuestion && (
            <button
              type="button"
              onClick={onToggleResults}
              className={`ml-0.5 inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
                showResults
                  ? 'bg-primary/14 text-primary border border-primary/35'
                  : 'bg-secondary-container hover:bg-primary hover:text-white text-on-secondary-container border border-secondary/35'
              }`}
              title={showResults ? '點擊隱藏作答結果視窗' : '點擊展開全班作答結果畫面'}
            >
              {showResults ? (
                <>
                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {activeCount}
                    {connectedCount > 0 ? `/${connectedCount}` : ''}・收起
                  </span>
                </>
              ) : (
                <>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      session.activeQuestion.status === 'collecting'
                        ? 'bg-secondary animate-pulse'
                        : 'bg-outline'
                    }`}
                  />
                  <span>
                    {activeCount}
                    {connectedCount > 0 ? `/${connectedCount}` : ''}・結果
                  </span>
                </>
              )}
            </button>
          )}

          <div className="w-px h-4 bg-outline-variant/60 mx-1 shrink-0" />

          <DockIconButton
            active={drawingMode}
            label="畫筆"
            shortcut="Alt+D"
            onClick={onToggleDraw}
          >
            <PenTool className="w-4 h-4 shrink-0" />
          </DockIconButton>

          <DockIconButton
            active={showTimer}
            label="計時"
            shortcut="Alt+T"
            onClick={onToggleTimer}
          >
            <Timer className="w-4 h-4 shrink-0" />
          </DockIconButton>

          <DockIconButton
            active={showPicker}
            label="抽籤"
            shortcut="Alt+R"
            onClick={onTogglePicker}
          >
            <Shuffle className="w-4 h-4 shrink-0" />
          </DockIconButton>

          <DockIconButton
            active={Boolean(session.danmakuEnabled)}
            activeVariant="secondary"
            pulse
            label="彈幕"
            shortcut="Alt+B"
            onClick={onToggleDanmaku}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
          </DockIconButton>

          <DockIconButton
            active={showLeaderboard}
            badge={danmakuCount}
            label="課堂看板"
            shortcut="Alt+L"
            onClick={onToggleLeaderboard}
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
          </DockIconButton>

          <DockIconButton
            active={voiceMode === 'transcript'}
            activeVariant="secondary"
            pulse={captionStatus !== 'error'}
            errorDot={captionStatus === 'error'}
            badge={transcriptStatus.segmentCount}
            label={
              voiceMode === 'transcript'
                ? `逐字稿・${transcriptStatus.segmentCount}段`
                : '逐字稿'
            }
            shortcut="Alt+N"
            onClick={onToggleTranscript}
          >
            <Mic className="w-4 h-4 shrink-0" />
          </DockIconButton>

          <DockIconButton
            active={voiceMode === 'caption'}
            activeVariant="secondary"
            pulse={captionStatus !== 'error'}
            errorDot={captionStatus === 'error'}
            badge={voiceMode === 'caption' ? CAPTION_SHORT_LABELS[captionLanguage] : undefined}
            label={
              voiceMode === 'caption'
                ? `字幕・${CAPTION_SHORT_LABELS[captionLanguage]}`
                : '翻譯字幕'
            }
            shortcut="Alt+C"
            onClick={onToggleCaption}
          >
            {voiceMode === 'caption' &&
            (captionStatus === 'starting' || captionStatus === 'reconnecting') ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Captions className="w-4 h-4 shrink-0" />
            )}
          </DockIconButton>

          {voiceMode !== 'off' && (
            <DockIconButton
              active={showCaptionSettings}
              label="語音設定"
              onClick={onToggleCaptionSettings}
            >
              <Settings2 className="w-4 h-4 shrink-0" />
            </DockIconButton>
          )}

          <div className="w-px h-4 bg-outline-variant/60 mx-1 shrink-0" />

          <button
            type="button"
            onClick={onToggleQr}
            className={`group relative inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full px-2 py-1.5 text-xs font-medium transition hover:scale-105 active:scale-95 ${
              showQr
                ? 'bg-primary/14 text-primary font-semibold'
                : 'hover:bg-surface-low text-on-surface-variant'
            }`}
            aria-label="QR 掃碼"
          >
            <QrCode className="w-4 h-4 shrink-0" />
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold ${
                showQr
                  ? 'bg-primary text-white'
                  : awayCount > 0
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-surface-container text-on-surface-variant'
              }`}
            >
              {presenceLabel}
            </span>
            <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-lg bg-[#141b2b]/92 text-white text-[11px] font-medium whitespace-nowrap shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150">
              {awayCount > 0
                ? `QR・${session.connection.roomCode}（離開 ${awayCount}）`
                : `QR・${session.connection.roomCode}`}
              <span className="ml-1.5 text-[10px] text-white/65 font-mono">Alt+Q</span>
            </span>
          </button>

          <DockIconButton
            label="主視窗"
            onClick={() => window.soilAPI?.openDashboard()}
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
          </DockIconButton>

          <DockIconButton
            label="收合"
            onClick={() => onCollapsedChange(true)}
          >
            <ChevronDown className="w-4 h-4 shrink-0" />
          </DockIconButton>

          <button
            type="button"
            onClick={onStopSession}
            aria-label="下課"
            className="group relative p-2 shrink-0 rounded-full hover:bg-[#ffdad6] text-[#ba1a1a] transition-all hover:scale-110 active:scale-95"
          >
            <Power className="w-4 h-4" />
            <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded-lg bg-[#141b2b]/92 text-white text-[11px] font-medium whitespace-nowrap shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150">
              下課
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
