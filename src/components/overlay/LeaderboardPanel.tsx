import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  GripVertical,
  Maximize2,
  MessageSquare,
  MessageSquareOff,
  Search,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DanmakuMessage, SessionSnapshot } from '../../shared/types';
import { useDraggable } from '../../hooks/useDraggable';

interface LeaderboardPanelProps {
  visible: boolean;
  session: SessionSnapshot;
  onClose: () => void;
  onAwardPoints: (studentId: string, points: number, reason?: string) => Promise<void>;
  onMuteStudent: (studentId: string, muted: boolean) => Promise<void>;
  onToggleDanmaku: (opts: { enabled?: boolean; anonymous?: boolean }) => Promise<void>;
  onHoverChange: (hovering: boolean) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({
  visible,
  session,
  onClose,
  onAwardPoints,
  onMuteStudent,
  onToggleDanmaku,
  onHoverChange,
  onDragStateChange,
}) => {
  const { dragHandleProps, transformStyle, isDragging } = useDraggable(visible, onDragStateChange);
  const [tab, setTab] = useState<'danmaku' | 'scores' | 'presence'>('danmaku');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [flashMsg, setFlashMsg] = useState<string>('');
  const [danmakuQuery, setDanmakuQuery] = useState<string>('');
  const [revealAuthorsInList, setRevealAuthorsInList] = useState<boolean>(false);
  const [spotlightMsg, setSpotlightMsg] = useState<DanmakuMessage | null>(null);

  const participantMap = useMemo(
    () => new Map(session.participants.map((p) => [p.id, p])),
    [session.participants]
  );

  const focusedCount = session.participants.filter((p) => p.connected).length;
  const totalJoined = session.participants.length;
  const awayCount = Math.max(0, totalJoined - focusedCount);
  const allMessages = session.danmakuMessages || [];

  const filteredMessages = useMemo(() => {
    const q = danmakuQuery.trim().toLowerCase();
    const reversed = [...allMessages].reverse();
    if (!q) return reversed;
    return reversed.filter(
      (m) =>
        m.content.toLowerCase().includes(q) ||
        (revealAuthorsInList && m.studentName.toLowerCase().includes(q))
    );
  }, [allMessages, danmakuQuery, revealAuthorsInList]);

  const rows = useMemo(() => {
    const lb = session.leaderboard || [];
    if (lb.length > 0) {
      return lb.map((s) => ({
        ...s,
        participant: participantMap.get(s.studentId),
      }));
    }
    return session.participants.map((p) => ({
      studentId: p.id,
      studentName: p.name,
      totalScore: 0,
      autoScore: 0,
      badgeScore: 0,
      bonusScore: 0,
      rank: 1,
      classSize: session.participants.length,
      badges: [],
      answeredCount: 0,
      correctCount: 0,
      gradedCount: 0,
      quickCount: 0,
      danmakuCount: 0,
      participant: p,
    }));
  }, [session.leaderboard, session.participants, participantMap]);

  const sortedRows = useMemo(() => {
    if (tab === 'scores') {
      // 低調計分不列排名，依姓名排序方便老師找人加分
      return [...rows].sort((a, b) => a.studentName.localeCompare(b.studentName, 'zh-Hant'));
    }
    // 在線檢視：離開畫面的同學排前面，方便一眼辨識
    return [...rows].sort((a, b) => {
      const aOn = a.participant?.connected ? 1 : 0;
      const bOn = b.participant?.connected ? 1 : 0;
      if (aOn !== bOn) return aOn - bOn;
      return a.studentName.localeCompare(b.studentName, 'zh-Hant');
    });
  }, [rows, tab]);

  if (!visible) return null;

  const triggerPoints = async (studentId: string, label: string, pts: number, reason?: string) => {
    if (busyId) return;
    setBusyId(studentId);
    try {
      await onAwardPoints(studentId, pts, reason || (pts > 0 ? '老師課堂加分' : '老師調整分數'));
      setFlashMsg(`${label} ${pts > 0 ? `+${pts}` : pts} 分`);
      window.setTimeout(() => setFlashMsg(''), 1800);
    } finally {
      setBusyId(null);
    }
  };

  const triggerMute = async (studentId: string, muted: boolean) => {
    if (busyId) return;
    setBusyId(studentId);
    try {
      await onMuteStudent(studentId, muted);
    } finally {
      setBusyId(null);
    }
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('zh-TW', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <>
      <div
        data-overlay-interactive="true"
        data-draggable-root="true"
        style={transformStyle}
        className={`pointer-events-auto fixed top-4 left-4 z-40 w-[450px] max-w-[calc(100vw-32px)] max-h-[82vh] flex flex-col rounded-2xl bg-surface-lowest/96 text-on-surface border border-outline-variant/70 shadow-2xl backdrop-blur-xl ${
          isDragging ? 'ring-2 ring-primary/40' : ''
        }`}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
      >
        {/* Header */}
        <div
          {...dragHandleProps}
          className="flex items-center justify-between gap-2 px-4 py-3 border-b border-outline-variant/40 cursor-grab active:cursor-grabbing select-none"
          title="按住標題列拖曳面板"
        >
          <div className="flex items-center gap-1.5 font-bold text-sm text-primary">
            <GripVertical className="w-4 h-4 text-outline" />
            <Sparkles className="w-4 h-4 text-secondary" />
            <span>彈幕牆・低調計分</span>
          </div>
          <div className="flex items-center gap-1.5">
            {flashMsg && (
              <span className="rounded-full bg-secondary-container text-on-secondary-container px-2.5 py-0.5 text-[11px] font-bold">
                {flashMsg}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full hover:bg-surface-low text-outline hover:text-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Presence + Danmaku Quick Controls */}
        <div className="px-4 py-2.5 bg-surface-low/70 border-b border-outline-variant/40 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                畫面內 {focusedCount} 人
              </span>
              <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                離開畫面 {awayCount} 人
              </span>
              <span className="text-outline">（共 {totalJoined} 人）</span>
            </div>

            <div className="flex items-center gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => onToggleDanmaku({ enabled: !session.danmakuEnabled })}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold border transition ${
                  session.danmakuEnabled
                    ? 'bg-secondary-container text-on-secondary-container border-secondary/40'
                    : 'bg-surface-lowest text-on-surface-variant border-outline-variant/70'
                }`}
                title="開啟或關閉學生彈幕"
              >
                {session.danmakuEnabled ? (
                  <MessageSquare className="w-3 h-3" />
                ) : (
                  <MessageSquareOff className="w-3 h-3" />
                )}
                <span>彈幕{session.danmakuEnabled ? '開' : '關'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleDanmaku({ anonymous: !(session.danmakuAnonymous ?? true) })}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold border transition ${
                  session.danmakuAnonymous ?? true
                    ? 'bg-primary/12 text-primary border-primary/35'
                    : 'bg-surface-lowest text-on-surface-variant border-outline-variant/70'
                }`}
                title="切換大螢幕飛行彈幕是否隱藏學生姓名（預設匿名）"
              >
                {session.danmakuAnonymous ?? true ? (
                  <EyeOff className="w-3 h-3" />
                ) : (
                  <Eye className="w-3 h-3" />
                )}
                <span>{session.danmakuAnonymous ?? true ? '匿名' : '具名'}</span>
              </button>
            </div>
          </div>

          <div className="flex rounded-full bg-surface-lowest border border-outline-variant/60 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setTab('danmaku')}
              className={`flex-1 px-2.5 py-1 rounded-full font-semibold transition ${
                tab === 'danmaku'
                  ? 'bg-primary text-white'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <MessageSquare className="w-3 h-3 inline mr-1" />
              全部彈幕 ({allMessages.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('scores')}
              className={`flex-1 px-2.5 py-1 rounded-full font-semibold transition ${
                tab === 'scores'
                  ? 'bg-primary text-white'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Sparkles className="w-3 h-3 inline mr-1" />
              積分加分
            </button>
            <button
              type="button"
              onClick={() => setTab('presence')}
              className={`flex-1 px-2.5 py-1 rounded-full font-semibold transition ${
                tab === 'presence'
                  ? 'bg-primary text-white'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Users className="w-3 h-3 inline mr-1" />
              在線檢視
            </button>
          </div>
        </div>

        {/* Tab Content */}
        {tab === 'danmaku' ? (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="px-3 py-2 border-b border-outline-variant/35 flex items-center gap-2 bg-surface-lowest">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-outline absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={danmakuQuery}
                  onChange={(e) => setDanmakuQuery(e.target.value)}
                  placeholder="搜尋彈幕內容…"
                  className="w-full rounded-full bg-surface-low border border-outline-variant/60 focus:border-primary focus:outline-none pl-8 pr-3 py-1 text-xs text-on-surface"
                />
              </div>
              <button
                type="button"
                onClick={() => setRevealAuthorsInList((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border shrink-0 transition ${
                  revealAuthorsInList
                    ? 'bg-primary/12 text-primary border-primary/35'
                    : 'bg-surface-low text-on-surface-variant border-outline-variant/60'
                }`}
                title="決定此彈幕列表是否顯示發送者姓名（投影時建議維持隱藏，仍可點 +2/+5 默默幫該同學加分）"
              >
                {revealAuthorsInList ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>{revealAuthorsInList ? '已顯姓名' : '隱藏姓名'}</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-outline-variant/35 px-3 py-1">
              {filteredMessages.length === 0 ? (
                <div className="py-10 text-center text-xs text-outline space-y-1">
                  <div>{allMessages.length === 0 ? '目前尚無學生發送彈幕。' : '找不到符合關鍵字的彈幕。'}</div>
                  {allMessages.length === 0 && !session.danmakuEnabled && (
                    <div className="text-[11px]">點擊上方「彈幕關」或按 Alt+B 即可開放全班發送彈幕。</div>
                  )}
                </div>
              ) : (
                filteredMessages.map((msg) => {
                  const participant = participantMap.get(msg.studentId);
                  const isMuted = Boolean(participant?.muted);
                  const isBusy = busyId === msg.studentId;
                  const displayAuthor = revealAuthorsInList ? msg.studentName : '匿名同學';
                  return (
                    <div
                      key={msg.id}
                      className="py-2.5 px-1.5 space-y-1.5 hover:bg-surface-low/60 rounded-xl transition"
                    >
                      <div className="text-sm font-medium text-on-surface leading-snug break-words">
                        {msg.content}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2 text-outline min-w-0">
                          <span className="font-mono shrink-0">{formatTime(msg.createdAt)}</span>
                          <span className="font-semibold text-primary/85 truncate">{displayAuthor}</span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSpotlightMsg(msg)}
                            className="p-1 rounded-full hover:bg-surface-container text-on-surface-variant hover:text-primary transition"
                            title="大字聚焦顯示此則彈幕給全班討論"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                          {[2, 5].map((pts) => (
                            <button
                              key={pts}
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                triggerPoints(
                                  msg.studentId,
                                  revealAuthorsInList ? msg.studentName : '該同學',
                                  pts,
                                  `彈幕發言加分：${msg.content.slice(0, 24)}`
                                )
                              }
                              className="rounded-full bg-secondary-container/70 hover:bg-primary hover:text-white text-on-secondary-container px-2 py-0.5 text-[11px] font-bold transition disabled:opacity-40"
                              title="給發送此彈幕的同學加分"
                            >
                              +{pts}
                            </button>
                          ))}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => triggerMute(msg.studentId, !isMuted)}
                            className={`p-1 rounded-full transition disabled:opacity-40 ${
                              isMuted
                                ? 'bg-red-100 text-red-700'
                                : 'hover:bg-surface-container text-outline hover:text-on-surface'
                            }`}
                            title={isMuted ? '已靜音彈幕（點擊解除）' : '靜音此同學彈幕'}
                          >
                            {isMuted ? (
                              <VolumeX className="w-3.5 h-3.5" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto divide-y divide-outline-variant/35 px-3 py-1">
            {sortedRows.length === 0 ? (
              <div className="py-10 text-center text-xs text-outline">
                尚無學生加入課堂，請開啟 QR Code 讓學生掃碼入班。
              </div>
            ) : (
              sortedRows.map((row) => {
                const isOnline = Boolean(row.participant?.connected);
                const isMuted = Boolean(row.participant?.muted);
                const isBusy = busyId === row.studentId;
                return (
                  <div
                    key={row.studentId}
                    className="py-2 px-1.5 flex items-center justify-between gap-2 hover:bg-surface-low/60 rounded-xl transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isOnline ? 'bg-secondary' : 'bg-amber-400'
                          }`}
                          title={isOnline ? '目前停留在課堂畫面' : '目前離開畫面或鎖屏'}
                        />
                        <span className="text-xs font-bold text-on-surface truncate">
                          {row.studentName}
                        </span>
                        {!isOnline && (
                          <span className="rounded-full bg-amber-100 text-amber-800 px-1.5 py-0 text-[10px] font-semibold shrink-0">
                            離開畫面
                          </span>
                        )}
                        {row.badges.length > 0 && (
                          <span
                            className="text-xs shrink-0"
                            title={row.badges.map((b) => `${b.label}：${b.detail}`).join('｜')}
                          >
                            {row.badges.map((b) => b.icon).join('')}
                          </span>
                        )}
                      </div>
                      <div className="pl-3.5 text-[10px] text-on-surface-variant flex items-center gap-2 mt-0.5">
                        <span className="font-bold text-primary text-[11px]">{row.totalScore} 分</span>
                        <span>自動 {row.autoScore}</span>
                        {row.badgeScore > 0 && <span>獎章 +{row.badgeScore}</span>}
                        {row.bonusScore !== 0 && (
                          <span
                            className={
                              row.bonusScore > 0
                                ? 'text-secondary font-semibold'
                                : 'text-red-700 font-semibold'
                            }
                          >
                            師 {row.bonusScore > 0 ? `+${row.bonusScore}` : row.bonusScore}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quick Teacher Bonus & Mute Buttons */}
                    <div className="flex items-center gap-1 shrink-0">
                      {[1, 2, 5].map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          disabled={isBusy}
                          onClick={() => triggerPoints(row.studentId, row.studentName, pts)}
                          className="rounded-full bg-secondary-container/70 hover:bg-primary hover:text-white text-on-secondary-container px-2 py-0.5 text-[11px] font-bold transition disabled:opacity-40"
                          title={`給 ${row.studentName} 加 ${pts} 分`}
                        >
                          +{pts}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => triggerPoints(row.studentId, row.studentName, -1)}
                        className="rounded-full bg-surface-container hover:bg-red-100 hover:text-red-700 text-on-surface-variant px-1.5 py-0.5 text-[11px] font-bold transition disabled:opacity-40"
                        title={`扣 ${row.studentName} 1 分`}
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => triggerMute(row.studentId, !isMuted)}
                        className={`p-1 rounded-full transition disabled:opacity-40 ${
                          isMuted
                            ? 'bg-red-100 text-red-700'
                            : 'hover:bg-surface-container text-outline hover:text-on-surface'
                        }`}
                        title={isMuted ? '已靜音彈幕（點擊解除）' : '靜音此學生彈幕'}
                      >
                        {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Rules Footer */}
        <div className="px-4 py-2 border-t border-outline-variant/40 text-[10px] text-outline flex items-center justify-between bg-surface-low/50 rounded-b-2xl">
          <span>作答+10・答對+5・前3名+5・彈幕+2(上限20)・獎章+15</span>
          <span>不列排名・離開畫面不扣分</span>
        </div>
      </div>

      {/* Spotlight Single Danmaku Modal for Class Discussion */}
      {spotlightMsg && (
        <div
          data-overlay-interactive="true"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#1b241e]/45 backdrop-blur-[2px] p-6"
          onClick={() => setSpotlightMsg(null)}
          onMouseEnter={() => onHoverChange(true)}
          onMouseLeave={() => onHoverChange(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-surface-lowest border border-outline-variant/70 shadow-2xl p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 text-xs text-outline">
              <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                <MessageSquare className="w-4 h-4 text-secondary" />
                課堂彈幕聚焦
                {!(session.danmakuAnonymous ?? true) && (
                  <span className="text-on-surface-variant">・{spotlightMsg.studentName}</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setSpotlightMsg(null)}
                className="p-1.5 rounded-full hover:bg-surface-low text-outline hover:text-on-surface"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-3xl font-bold text-on-surface leading-relaxed break-words">
              {spotlightMsg.content}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-outline-variant/40 text-xs text-outline">
              <span>{formatTime(spotlightMsg.createdAt)}</span>
              <div className="flex items-center gap-2">
                {[2, 5].map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    disabled={busyId === spotlightMsg.studentId}
                    onClick={() =>
                      triggerPoints(
                        spotlightMsg.studentId,
                        '該同學',
                        pts,
                        `課堂討論加分：${spotlightMsg.content.slice(0, 24)}`
                      )
                    }
                    className="rounded-full bg-secondary-container hover:bg-primary hover:text-white text-on-secondary-container px-3 py-1 font-bold transition disabled:opacity-40"
                  >
                    給發問同學 +{pts} 分
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
