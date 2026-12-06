import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Highlighter, Pen, Trash2, Undo2, X } from 'lucide-react';

interface Stroke {
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
  isHighlighter: boolean;
}

interface DrawingCanvasProps {
  active: boolean;
  onExit: () => void;
}

const COLORS = [
  { label: '森林綠', value: '#0e6135' },
  { label: '紅', value: '#dc2626' },
  { label: '藍', value: '#2563eb' },
  { label: '暖黃', value: '#eab308' },
  { label: '大地棕', value: '#3b2416' },
  { label: '白', value: '#ffffff' },
];

export const DrawingCanvas: React.FC<DrawingCanvasProps> = ({ active, onExit }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const [color, setColor] = useState('#dc2626');
  const [width, setWidth] = useState(4);
  const [isHighlighter, setIsHighlighter] = useState(false);

  const redraw = (list: Stroke[], liveStroke?: Stroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const drawOne = (s: Stroke) => {
      if (s.points.length < 2) return;
      ctx.save();
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.isHighlighter ? s.width * 4 : s.width;
      ctx.globalAlpha = s.isHighlighter ? 0.32 : 1;
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const s of list) drawOne(s);
    if (liveStroke) drawOne(liveStroke);
  };

  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      redraw(strokes);
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [strokes]);

  useEffect(() => {
    redraw(strokes);
  }, [strokes]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExit();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        setStrokes((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, onExit]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    currentStrokeRef.current = {
      points: [{ x: e.clientX, y: e.clientY }],
      color,
      width,
      isHighlighter,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!active || !currentStrokeRef.current) return;
    currentStrokeRef.current.points.push({ x: e.clientX, y: e.clientY });
    redraw(strokes, currentStrokeRef.current);
  };

  const finishStroke = () => {
    if (!currentStrokeRef.current) return;
    const finished = currentStrokeRef.current;
    currentStrokeRef.current = null;
    if (finished.points.length >= 2) {
      setStrokes((prev) => [...prev, finished]);
    }
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        className={`fixed inset-0 z-10 ${
          active ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
        }`}
      />

      {active && (
        <div className="fixed top-4 inset-x-0 z-40 flex justify-center px-4 pointer-events-none">
          <div
            data-overlay-interactive="true"
            className="pointer-events-auto flex items-center gap-2 whitespace-nowrap rounded-full bg-white/96 px-4 py-2 text-[#2e1f14] shadow-xl border border-[#e6e3d8] backdrop-blur-xl"
            onPointerDown={(e) => e.stopPropagation()}
          >
          <span className="text-xs font-medium text-[#0e6135] pr-2 border-r border-[#efede6]">
            畫筆模式（Esc 退出）
          </span>

          <button
            type="button"
            onClick={() => setIsHighlighter(false)}
            className={`p-1.5 rounded-full transition ${
              !isHighlighter ? 'bg-[#0e6135] text-white' : 'hover:bg-[#f3f1ea] text-[#6e6258]'
            }`}
            title="畫筆"
          >
            <Pen className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsHighlighter(true)}
            className={`p-1.5 rounded-full transition ${
              isHighlighter ? 'bg-[#7cb33b] text-white' : 'hover:bg-[#f3f1ea] text-[#6e6258]'
            }`}
            title="螢光筆"
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1.5 px-2 border-x border-[#efede6]">
            {COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setColor(c.value)}
                className={`w-4 h-4 rounded-full border transition-transform ${
                  color === c.value ? 'ring-2 ring-[#0e6135] ring-offset-1 scale-115' : 'border-[#d2cec0]'
                }`}
                style={{ backgroundColor: c.value }}
                title={c.label}
              />
            ))}
          </div>

          <div className="flex items-center gap-1 pr-2 border-r border-[#efede6]">
            {[3, 6, 10].map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWidth(w)}
                className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                  width === w ? 'bg-[#f3f1ea] text-[#0e6135]' : 'text-[#9b8e83] hover:text-[#2e1f14]'
                }`}
              >
                {w === 3 ? '細' : w === 6 ? '中' : '粗'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setStrokes((prev) => prev.slice(0, -1))}
            className="p-1.5 rounded-full hover:bg-[#f3f1ea] text-[#6e6258]"
            title="復原 (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setStrokes([])}
            className="p-1.5 rounded-full hover:bg-rose-50 text-[#9b8e83] hover:text-rose-600"
            title="清除筆跡"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

            <button
              type="button"
              onClick={onExit}
              className="ml-1 flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full bg-[#2e1f14] hover:bg-[#463020] text-white px-3 py-1 text-xs font-medium"
            >
              <X className="w-3.5 h-3.5" />
              結束畫筆
            </button>
          </div>
        </div>
      )}

      {!active && strokes.length > 0 && (
        <div
          data-overlay-interactive="true"
          className="pointer-events-auto fixed top-4 right-4 z-30"
        >
          <button
            type="button"
            onClick={() => setStrokes([])}
            className="flex items-center gap-1.5 rounded-full bg-white/95 hover:bg-rose-50 text-[#2e1f14] hover:text-rose-600 px-3.5 py-1.5 text-xs font-medium shadow-lg border border-[#e6e3d8] transition"
          >
            <Eraser className="w-3.5 h-3.5" />
            清除筆跡
          </button>
        </div>
      )}
    </>
  );
};
