import React, { useEffect, useRef, useState } from 'react';
import { Trash2, Undo2 } from 'lucide-react';

interface Stroke {
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
}

interface StudentDrawingPadProps {
  backgroundDataUrl?: string;
  disabled: boolean;
  submitted: boolean;
  onSubmit: (imageDataUrl: string) => void;
}

const COLORS = ['#004724', '#dc2626', '#2563eb', '#eab308', '#553523', '#1b1c1a'];
const CANVAS_W = 960;
const CANVAS_H = 540;

export const StudentDrawingPad: React.FC<StudentDrawingPadProps> = ({
  backgroundDataUrl,
  disabled,
  submitted,
  onSubmit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [color, setColor] = useState('#dc2626');
  const [width, setWidth] = useState(6);

  const redraw = (list: Stroke[], live?: Stroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (bgImgRef.current && bgImgRef.current.complete) {
      const img = bgImgRef.current;
      const scale = Math.min(CANVAS_W / img.width, CANVAS_H / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (CANVAS_W - dw) / 2;
      const dy = (CANVAS_H - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    const drawOne = (s: Stroke) => {
      if (s.points.length < 2) return;
      ctx.save();
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const s of list) drawOne(s);
    if (live) drawOne(live);
  };

  useEffect(() => {
    setStrokes([]);
    if (!backgroundDataUrl) {
      bgImgRef.current = null;
      redraw([]);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      bgImgRef.current = img;
      redraw([]);
    };
    img.src = backgroundDataUrl;
  }, [backgroundDataUrl]);

  useEffect(() => {
    redraw(strokes);
  }, [strokes]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    currentStrokeRef.current = { points: [toCanvasPoint(e)], color, width };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled || !currentStrokeRef.current) return;
    currentStrokeRef.current.points.push(toCanvasPoint(e));
    redraw(strokes, currentStrokeRef.current);
  };

  const handlePointerUp = () => {
    if (!currentStrokeRef.current) return;
    const finished = currentStrokeRef.current;
    currentStrokeRef.current = null;
    if (finished.points.length >= 2) {
      setStrokes((prev) => [...prev, finished]);
    }
  };

  const handleSubmit = () => {
    const canvas = canvasRef.current;
    if (!canvas || disabled) return;
    redraw(strokes);
    onSubmit(canvas.toDataURL('image/jpeg', 0.82));
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl overflow-hidden border border-outline-variant/80 bg-white">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full aspect-video block touch-none cursor-crosshair"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-lowest p-3 border border-outline-variant/60">
        <div className="flex items-center gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              disabled={disabled}
              onClick={() => setColor(c)}
              className={`w-6 h-6 rounded-full border transition ${
                color === c ? 'ring-2 ring-primary ring-offset-2 scale-110' : 'border-outline-variant'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {[4, 8, 14].map((w) => (
            <button
              key={w}
              type="button"
              disabled={disabled}
              onClick={() => setWidth(w)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                width === w
                  ? 'bg-primary text-white'
                  : 'bg-surface-container text-on-surface-variant'
              }`}
            >
              {w === 4 ? '細' : w === 8 ? '中' : '粗'}
            </button>
          ))}

          <button
            type="button"
            disabled={disabled || strokes.length === 0}
            onClick={() => setStrokes((prev) => prev.slice(0, -1))}
            className="p-1.5 rounded-full bg-surface-container hover:bg-surface-high disabled:opacity-40 text-on-surface-variant"
            title="復原"
          >
            <Undo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={disabled || strokes.length === 0}
            onClick={() => setStrokes([])}
            className="p-1.5 rounded-full bg-surface-container hover:bg-[#ffdad6] disabled:opacity-40 text-on-surface-variant hover:text-[#93000a]"
            title="重畫"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={handleSubmit}
        className="w-full py-3.5 px-6 rounded-full bg-primary hover:bg-primary-container disabled:opacity-40 text-white font-medium text-base tracking-wide active:scale-[0.98] transition-all"
      >
        {submitted ? '更新手繪標註' : '送出手繪標註'}
      </button>
    </div>
  );
};
