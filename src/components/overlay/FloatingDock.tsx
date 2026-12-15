import React from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  GripVertical,
  LayoutGrid,
  MessageSquare,
  PenTool,
  Power,
  QrCode,
  Scissors,
  Shuffle,
  Timer,
  Trophy,
} from 'lucide-react';
import { SessionSnapshot } from '../../shared/types';
import { BrandLogo } from '../BrandLogo';
import { useDraggable } from '../../hooks/useDraggable';

interface FloatingDockProps {
  session: SessionSnapshot;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  drawingMode: boolean;
  showResults: boolean;
  showTimer: boolean;
  showPicker: boolean;
  showQr: boolean;
  showLeaderboard: boolean;
  isSnipFlowActive: boolean;
  onStartSnip: () => void;
  onToggleDraw: () => void;
  onToggleResults: () => void;
  onToggleTimer: () => void;
  onTogglePicker: () => void;
  onToggleQr: () => void;
  onToggleDanmaku: () => void;
  onToggleLeaderboard: () => void;
  onStopSession: () => void;
  onHoverChange: (hovering: boolean) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({
  session,
  collapsed,
  onCollapsedChange,
  drawingMode,
  showResults,
  showTimer,
  showPicker,
  showQr,
  showLeaderboard,
  isSnipFlowActive,
  onStartSnip,
  onToggleDraw,
  onToggleResults,
  onToggleTimer,
  onTogglePicker,
  onToggleQr,
  onToggleDanmaku,
  onToggleLeaderboard,
  onStopSession,
  onHoverChange,
  onDragStateChange,
}) => {
  const { dragHandleProps, transformStyle, isDragging } = useDraggable(undefined, onDragStateChange);

  const connectedCount = session.participants.filter((p) => p.connected).length;
  const totalJoined = session.participants.length;
  const awayCount = Math.max(0, totalJoined - connectedCount);
  const presenceLabel = awayCount > 0 ? `${connectedCount}/${totalJoined}人` : `${connectedCount}人`;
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
        data-overlay-interactive="true"
        data-draggable-root="true"
        style={transformStyle}
        className="pointer-events-auto fixed bottom-0.5 right-2 z-40"
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
      >
        <div
          {...dragHandleProps}
          className={`flex items-center gap-1.5 whitespace-nowrap rounded-full bg-surface-lowest/95 hover:bg-surface-lowest text-on-surface border border-outline-variant/60 pl-2 pr-2.5 py-1.5 shadow-xl backdrop-blur-xl transition cursor-grab active:cursor-grabbing select-none ${
            isDragging ? 'ring-2 ring-primary/40' : ''
          }`}
        >
          <span
            className="text-outline hover:text-on-surface p-0.5 shrink-0"
            title="按住拖曳移動位置"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </span>

          <button
            type="button"
            onClick={onStartSnip}
            className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full bg-primary hover:bg-primary-container text-white px-2.5 py-1 text-[11px] font-semibold transition"
            title="框選截圖出題 (Alt+A)"
          >
            <Scissors className="w-3 h-3 shrink-0" />
            <span>截圖出題</span>
          </button>

          {session.activeQuestion && (
            <button
              type="button"
              onClick={onToggleResults}
              className={`inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                showResults
                  ? 'bg-primary/14 text-primary border border-primary/35'
                  : 'bg-secondary-container hover:bg-primary hover:text-white text-on-secondary-container border border-secondary/35'
              }`}
              title={showResults ? '點擊隱藏作答結果視窗' : '點擊展開全班作答結果畫面'}
            >
              {showResults ? (
                <>
                  <BarChart3 className="w-3 h-3 shrink-0" />
                  <span>
                    已答 {activeCount}
                    {connectedCount > 0 ? `/${connectedCount}` : ' 人'}・收起
                  </span>
                </>
              ) : (
                <>
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      session.activeQuestion.status === 'collecting'
                        ? 'bg-secondary animate-pulse'
                        : 'bg-outline'
                    }`}
                  />
                  <span>
                    已答 {activeCount}
                    {connectedCount > 0 ? `/${connectedCount}` : ' 人'}・顯示結果
                  </span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleQr}
            className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-medium transition ${
              showQr
                ? 'bg-primary/12 text-primary font-semibold'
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
            <span>{presenceLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => onCollapsedChange(false)}
            className="p-1 shrink-0 rounded-full hover:bg-surface-low text-outline hover:text-on-surface transition"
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
        {/* Ultra-Minimalist Snip-First Frosted Pill Dock */}
        <div
          {...dragHandleProps}
          className={`flex items-center gap-1 whitespace-nowrap rounded-full bg-surface-lowest/95 text-on-surface border border-outline-variant/60 pl-2.5 pr-3 py-1 shadow-xl backdrop-blur-xl select-none ${
            isDragging ? 'ring-2 ring-primary/40 shadow-2xl cursor-grabbing' : ''
          }`}
        >
          <div
            className="flex items-center gap-1 pr-2 mr-0.5 shrink-0 cursor-grab active:cursor-grabbing select-none"
            title="按住此處可自由拖曳工具列"
          >
            <GripVertical className="w-3.5 h-3.5 text-outline shrink-0" />
            <BrandLogo size="sm" showClassLabel={false} />
          </div>

          <button
            type="button"
            onClick={onStartSnip}
            className={`inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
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
              className={`inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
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
                    已回答 {activeCount}
                    {connectedCount > 0 ? `/${connectedCount}` : ''} 人・收起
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
                    已回答 {activeCount}
                    {connectedCount > 0 ? `/${connectedCount}` : ''} 人・顯示結果
                  </span>
                </>
              )}
            </button>
          )}

          <div className="w-px h-4 bg-outline-variant/60 mx-1 shrink-0" />

          <button
            type="button"
            onClick={onToggleDraw}
            className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              drawingMode ? 'bg-primary/12 text-primary font-semibold' : 'hover:bg-surface-low text-on-surface-variant'
            }`}
            title="螢幕畫筆 (Alt+D)"
          >
            <PenTool className="w-3.5 h-3.5 shrink-0" />
            <span>畫筆</span>
          </button>

          <button
            type="button"
            onClick={onToggleTimer}
            className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              showTimer ? 'bg-primary/12 text-primary font-semibold' : 'hover:bg-surface-low text-on-surface-variant'
            }`}
            title="計時器 (Alt+T)"
          >
            <Timer className="w-3.5 h-3.5 shrink-0" />
            <span>計時</span>
          </button>

          <button
            type="button"
            onClick={onTogglePicker}
            className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              showPicker ? 'bg-primary/12 text-primary font-semibold' : 'hover:bg-surface-low text-on-surface-variant'
            }`}
            title="抽籤 (Alt+R)"
          >
            <Shuffle className="w-3.5 h-3.5 shrink-0" />
            <span>抽籤</span>
          </button>

          <button
            type="button"
            onClick={onToggleDanmaku}
            className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              session.danmakuEnabled
                ? 'bg-secondary-container text-on-secondary-container font-semibold'
                : 'hover:bg-surface-low text-on-surface-variant'
            }`}
            title={session.danmakuEnabled ? '關閉課堂彈幕 (Alt+B)' : '開啟課堂彈幕 (Alt+B)'}
          >
            {session.danmakuEnabled && (
              <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse shrink-0" />
            )}
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>彈幕</span>
          </button>

          <button
            type="button"
            onClick={onToggleLeaderboard}
            className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              showLeaderboard
                ? 'bg-primary/12 text-primary font-semibold'
                : 'hover:bg-surface-low text-on-surface-variant'
            }`}
            title="開啟全部彈幕牆、低調計分與在線檢視 (Alt+L)"
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>彈幕牆／計分</span>
            {danmakuCount > 0 && (
              <span className="rounded-full bg-secondary-container text-on-secondary-container px-1.5 py-0.5 text-[10px] leading-none font-bold">
                {danmakuCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleQr}
            className={`inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
              showQr
                ? 'bg-primary/12 text-primary font-semibold'
                : 'hover:bg-surface-low text-on-surface-variant'
            }`}
            title={
              awayCount > 0
                ? `畫面內 ${connectedCount} 人、離開畫面 ${awayCount} 人（共 ${totalJoined} 人，代碼 ${session.connection.roomCode}，快捷鍵 Alt+Q）`
                : showQr
                ? `隱藏加入 QR Code（代碼 ${session.connection.roomCode}，快捷鍵 Alt+Q）`
                : `再次開啟加入 QR Code（代碼 ${session.connection.roomCode}，快捷鍵 Alt+Q）`
            }
          >
            <QrCode className="w-3.5 h-3.5 shrink-0" />
            <span>QR 掃碼</span>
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
          </button>

          <div className="w-px h-4 bg-outline-variant/60 mx-1 shrink-0" />

          <button
            type="button"
            onClick={() => window.soilAPI?.openDashboard()}
            className="p-1.5 shrink-0 rounded-full hover:bg-surface-low text-on-surface-variant hover:text-on-surface transition"
            title="開啟主設定視窗"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onCollapsedChange(true)}
            className="p-1.5 shrink-0 rounded-full hover:bg-surface-low text-on-surface-variant hover:text-on-surface transition"
            title="收合至右下角"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onStopSession}
            className="p-1.5 shrink-0 rounded-full hover:bg-[#ffdad6] text-[#ba1a1a] transition"
            title="結束上課"
          >
            <Power className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
