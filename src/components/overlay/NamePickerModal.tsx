import React, { useEffect, useRef, useState } from 'react';
import { GripVertical, RotateCcw, Shuffle, Sparkles, Users, X } from 'lucide-react';
import { StudentParticipant } from '../../shared/types';
import { useDraggable } from '../../hooks/useDraggable';

interface NamePickerModalProps {
  visible: boolean;
  participants: StudentParticipant[];
  roster: string[];
  onAwardPoints?: (studentId: string, points: number, reason?: string) => Promise<void>;
  onClose: () => void;
  onHoverChange: (hovering: boolean) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

export const NamePickerModal: React.FC<NamePickerModalProps> = ({
  visible,
  participants,
  roster,
  onAwardPoints,
  onClose,
  onHoverChange,
  onDragStateChange,
}) => {
  const connectedNames = participants.filter((p) => p.connected).map((p) => p.name);
  const [source, setSource] = useState<'connected' | 'roster'>('connected');
  const [noRepeat, setNoRepeat] = useState(true);
  const [pickedHistory, setPickedHistory] = useState<string[]>([]);
  const [displayName, setDisplayName] = useState<string>('準備抽籤');
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [awardNotice, setAwardNotice] = useState<string>('');
  const [awardBusy, setAwardBusy] = useState(false);
  const timerRef = useRef<number | null>(null);
  const { dragHandleProps, transformStyle, isDragging } = useDraggable(visible, onDragStateChange);

  useEffect(() => {
    if (visible && connectedNames.length === 0 && roster.length > 0) {
      setSource('roster');
    }
  }, [visible, connectedNames.length, roster.length]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  if (!visible) return null;

  const basePool = source === 'connected' ? connectedNames : roster;
  const availablePool = noRepeat
    ? basePool.filter((n) => !pickedHistory.includes(n))
    : basePool;

  const startPick = () => {
    if (isSpinning) return;
    if (availablePool.length === 0) {
      setDisplayName('已全數抽完');
      return;
    }

    setIsSpinning(true);
    setWinner(null);
    let ticks = 0;
    const maxTicks = 20;

    timerRef.current = window.setInterval(() => {
      ticks++;
      const randomCandidate = availablePool[Math.floor(Math.random() * availablePool.length)];
      setDisplayName(randomCandidate);

      if (ticks >= maxTicks) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        const chosen = availablePool[Math.floor(Math.random() * availablePool.length)];
        setDisplayName(chosen);
        setWinner(chosen);
        setPickedHistory((prev) => [chosen, ...prev]);
        setIsSpinning(false);
      }
    }, 75);
  };

  return (
    <div
      data-overlay-interactive="true"
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#2e1f14]/30 backdrop-blur-[2px]"
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
    >
      <div
        data-draggable-root="true"
        style={transformStyle}
        className={`w-[440px] rounded-3xl bg-white text-[#2e1f14] border border-[#e6e3d8] shadow-2xl p-6 ${
          isDragging ? 'ring-2 ring-primary/40' : ''
        }`}
      >
        <div
          {...dragHandleProps}
          className="flex items-center justify-between mb-4 cursor-grab active:cursor-grabbing select-none"
          title="按住標題列可自由拖曳移動視窗"
        >
          <div className="flex items-center gap-1.5 font-semibold text-base text-[#0e6135]">
            <GripVertical className="w-4 h-4 text-[#9b8e83]" />
            <Shuffle className="w-4 h-4" />
            隨機抽籤
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[#f3f1ea] text-[#9b8e83] hover:text-[#2e1f14]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 mb-4 text-xs">
          <div className="flex rounded-full bg-[#f3f1ea] p-1">
            <button
              type="button"
              onClick={() => setSource('connected')}
              className={`px-3 py-1 rounded-full font-medium transition ${
                source === 'connected'
                  ? 'bg-white text-[#0e6135] shadow-xs'
                  : 'text-[#6e6258] hover:text-[#2e1f14]'
              }`}
            >
              連線 ({connectedNames.length})
            </button>
            <button
              type="button"
              onClick={() => setSource('roster')}
              className={`px-3 py-1 rounded-full font-medium transition ${
                source === 'roster'
                  ? 'bg-white text-[#0e6135] shadow-xs'
                  : 'text-[#6e6258] hover:text-[#2e1f14]'
              }`}
            >
              名單 ({roster.length})
            </button>
          </div>

          <label className="flex items-center gap-1.5 text-[#6e6258] cursor-pointer">
            <input
              type="checkbox"
              checked={noRepeat}
              onChange={(e) => setNoRepeat(e.target.checked)}
              className="accent-[#0e6135]"
            />
            不重複
          </label>
        </div>

        <div
          className={`rounded-2xl border px-6 py-10 text-center mb-5 transition-all ${
            winner
              ? 'border-[#7cb33b] bg-[#eef6e3]/70'
              : 'border-[#efede6] bg-[#faf9f5]'
          }`}
        >
          {winner && (
            <div className="inline-flex items-center gap-1 rounded-full bg-[#0e6135] text-white text-[11px] font-medium px-3 py-0.5 mb-2">
              <Sparkles className="w-3 h-3" />
              中選
            </div>
          )}
          <div className="text-4xl font-bold tracking-wide text-[#2e1f14] break-words">
            {displayName}
          </div>
          <div className="mt-2 text-xs text-[#9b8e83] flex items-center justify-center gap-1">
            <Users className="w-3.5 h-3.5" />
            剩餘 {availablePool.length} / {basePool.length} 人
          </div>
          {winner && onAwardPoints && (() => {
            const matched = participants.find(
              (p) => p.name.trim().toLowerCase() === winner.trim().toLowerCase()
            );
            if (!matched) return null;
            return (
              <div className="mt-4 pt-3 border-t border-[#7cb33b]/30 flex flex-wrap items-center justify-center gap-2">
                <span className="text-[11px] font-medium text-[#0e6135]">順手加分：</span>
                {[2, 5].map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    disabled={awardBusy}
                    onClick={async () => {
                      setAwardBusy(true);
                      try {
                        await onAwardPoints(matched.id, pts, '抽籤點名回答加分');
                        setAwardNotice(`已給 ${matched.name} +${pts} 分`);
                        window.setTimeout(() => setAwardNotice(''), 2000);
                      } finally {
                        setAwardBusy(false);
                      }
                    }}
                    className="rounded-full bg-[#0e6135] hover:bg-[#0a4a28] text-white px-3 py-1 text-xs font-semibold transition disabled:opacity-40"
                  >
                    +{pts} 分
                  </button>
                ))}
                {awardNotice && (
                  <span className="text-[11px] font-bold text-[#3f6a00]">{awardNotice}</span>
                )}
              </div>
            );
          })()}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSpinning || availablePool.length === 0}
            onClick={startPick}
            className="flex-1 flex items-center justify-center gap-2 rounded-full bg-[#0e6135] hover:bg-[#0a4a28] disabled:opacity-40 text-white font-medium py-3 text-sm transition"
          >
            <Shuffle className="w-4 h-4" />
            {isSpinning ? '抽取中...' : '開始抽籤'}
          </button>

          <button
            type="button"
            onClick={() => {
              setPickedHistory([]);
              setWinner(null);
              setDisplayName('準備抽籤');
            }}
            className="p-3 rounded-full bg-[#f3f1ea] hover:bg-[#e6e3d8] text-[#6e6258] transition"
            title="重置已抽名單"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {pickedHistory.length > 0 && (
          <div className="mt-4 pt-3 border-t border-[#efede6]">
            <div className="text-[11px] text-[#9b8e83] mb-1.5">已抽過</div>
            <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
              {pickedHistory.map((name, i) => (
                <span
                  key={`${name}-${i}`}
                  className="rounded-full bg-[#faf9f5] border border-[#e6e3d8] text-[#6e6258] px-2.5 py-0.5 text-xs"
                >
                  {name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
