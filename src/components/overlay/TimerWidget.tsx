import React, { useEffect, useRef, useState } from 'react';
import { GripVertical, Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { useDraggable } from '../../hooks/useDraggable';

interface TimerWidgetProps {
  visible: boolean;
  initialSeconds?: number;
  onClose: () => void;
  onHoverChange: (hovering: boolean) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

function playBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    [0, 0.22, 0.44].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = offset === 0.44 ? 1046 : 880;
      gain.gain.setValueAtTime(0.16, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.2);
    });
  } catch {
    // ignore
  }
}

export const TimerWidget: React.FC<TimerWidgetProps> = ({
  visible,
  initialSeconds = 45,
  onClose,
  onHoverChange,
  onDragStateChange,
}) => {
  const [totalSeconds, setTotalSeconds] = useState(initialSeconds);
  const [remaining, setRemaining] = useState(initialSeconds);
  const [running, setRunning] = useState(false);
  const beepedRef = useRef(false);
  const { dragHandleProps, transformStyle, isDragging } = useDraggable(visible, onDragStateChange);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (!beepedRef.current) {
            beepedRef.current = true;
            playBeep();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  if (!visible) return null;

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const progress = totalSeconds > 0 ? (remaining / totalSeconds) * 100 : 0;
  const isUrgent = remaining > 0 && remaining <= 10;

  const setPreset = (sec: number) => {
    setTotalSeconds(sec);
    setRemaining(sec);
    setRunning(false);
    beepedRef.current = false;
  };

  return (
    <div
      data-overlay-interactive="true"
      data-draggable-root="true"
      {...dragHandleProps}
      style={transformStyle}
      className={`pointer-events-auto fixed bottom-20 left-5 z-30 w-60 rounded-2xl bg-surface-lowest/95 text-on-surface shadow-xl border border-outline-variant/60 backdrop-blur-xl p-4 cursor-grab active:cursor-grabbing select-none ${
        isDragging ? 'ring-2 ring-primary/40 shadow-2xl' : ''
      }`}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      title="按住空白處可自由拖曳移動計時器"
    >
      {/* Stitch Compact Header with Drag Handle & Inline Play/Reset */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1 text-xs font-medium text-on-surface-variant">
          <GripVertical className="w-3.5 h-3.5 text-outline shrink-0" />
          <Timer className="w-3.5 h-3.5 text-on-surface-variant" />
          <span>計時器</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (remaining === 0) {
                setRemaining(totalSeconds);
                beepedRef.current = false;
              }
              setRunning((r) => !r);
            }}
            className="w-7 h-7 rounded-full bg-primary hover:bg-primary-container text-white flex items-center justify-center transition"
            title={running ? '暫停' : '開始'}
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setRemaining(totalSeconds);
              beepedRef.current = false;
            }}
            className="w-7 h-7 rounded-full bg-surface-container hover:bg-surface-high text-on-surface-variant flex items-center justify-center transition"
            title="重設"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-surface-container text-outline hover:text-on-surface"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Time Readout matching Stitch overlay.png */}
      <div className="flex items-baseline justify-between mb-2">
        <div
          className={`text-3xl font-bold tracking-wider font-mono ${
            remaining === 0
              ? 'text-[#ba1a1a] animate-pulse'
              : isUrgent
              ? 'text-tertiary'
              : 'text-on-surface'
          }`}
        >
          {formatted}
        </div>
        <span className="text-[11px] text-outline">剩餘時間</span>
      </div>

      <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden mb-3">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            remaining === 0 ? 'bg-[#ba1a1a]' : isUrgent ? 'bg-tertiary' : 'bg-primary'
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {[
          { label: '30s', sec: 30 },
          { label: '1m', sec: 60 },
          { label: '3m', sec: 180 },
          { label: '5m', sec: 300 },
        ].map((p) => (
          <button
            key={p.sec}
            type="button"
            onClick={() => setPreset(p.sec)}
            className={`rounded-full py-1 text-[11px] font-label font-medium border transition ${
              totalSeconds === p.sec
                ? 'bg-primary/10 text-primary border-primary/40 font-semibold'
                : 'bg-surface-low text-on-surface-variant border-outline-variant/40 hover:bg-surface-container'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
};
