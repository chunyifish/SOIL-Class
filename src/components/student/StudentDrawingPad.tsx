import React, { useEffect, useRef, useState } from 'react';
import { Trash2, Undo2 } from 'lucide-react';
import { DRAWING_CANVAS_WIDTH as CANVAS_W, DRAWING_CANVAS_HEIGHT as CANVAS_H, DRAWING_MAX_BYTES } from '../../shared/types';

interface Stroke {
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
}

interface StudentDrawingPadProps {
  draftKey?: string;
  backgroundDataUrl?: string;
  disabled: boolean;
  submitted: boolean;
  onSubmit: (ink: ArrayBuffer) => Promise<string | undefined>;
}

const COLORS = ['#004724', '#dc2626', '#2563eb', '#eab308', '#553523', '#1b1c1a'];
export const StudentDrawingPad: React.FC<StudentDrawingPadProps> = ({
  draftKey,
  backgroundDataUrl,
  disabled,
  submitted,
  onSubmit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentStrokeRef = useRef<Stroke | null>(null);
  const submittingRef = useRef(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [color, setColor] = useState('#dc2626');
  const [width, setWidth] = useState(6);
  const [backgroundStatus, setBackgroundStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [backgroundAttempt, setBackgroundAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [draftWarning, setDraftWarning] = useState(false);
  const locked = disabled || submitting;
  const backgroundSrc = backgroundAttempt && backgroundDataUrl?.startsWith('/')
    ? `${backgroundDataUrl}?retry=${backgroundAttempt}`
    : backgroundDataUrl;

  const drawStroke = (ctx: CanvasRenderingContext2D, stroke: Stroke, start = 0) => {
    const { points } = stroke;
    if (points.length - start < 2) return;
    ctx.beginPath();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.moveTo(points[start].x, points[start].y);
    for (let i = start + 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();
  };

  useEffect(() => {
    if (!backgroundSrc || backgroundStatus !== 'loading') return;
    const timer = window.setTimeout(() => setBackgroundStatus('error'), 8000);
    return () => window.clearTimeout(timer);
  }, [backgroundSrc, backgroundStatus, backgroundAttempt]);

  useEffect(() => {
    if (!draftKey || !backgroundSrc || backgroundStatus !== 'error' || backgroundAttempt >= 2) return;
    const timer = window.setTimeout(() => {
      setBackgroundStatus('loading');
      setBackgroundAttempt(attempt => attempt + 1);
    }, 500 + Math.random() * 1000);
    return () => window.clearTimeout(timer);
  }, [draftKey, backgroundSrc, backgroundStatus, backgroundAttempt]);

  const replaceStrokes = (next: Stroke[]) => {
    setStrokes(next);
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    next.forEach((stroke) => drawStroke(ctx, stroke));
  };

  useEffect(() => {
    if (!draftKey) return;
    try {
      const saved = sessionStorage.getItem(draftKey);
      if (saved) replaceStrokes(JSON.parse(saved));
    } catch {
      setDraftWarning(true);
    }
  }, [draftKey]);

  const saveStrokes = (next: Stroke[]) => {
    if (!draftKey) return;
    try {
      if (next.length) sessionStorage.setItem(draftKey, JSON.stringify(next));
      else sessionStorage.removeItem(draftKey);
      setDraftWarning(false);
    } catch {
      setDraftWarning(true);
    }
  };

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (locked || currentStrokeRef.current || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    currentStrokeRef.current = { points: [toCanvasPoint(e)], color, width };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const stroke = currentStrokeRef.current;
    if (locked || !stroke || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    stroke.points.push(toCanvasPoint(e));
    const ctx = e.currentTarget.getContext('2d');
    if (ctx) drawStroke(ctx, stroke, stroke.points.length - 2);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!currentStrokeRef.current || !e.isPrimary) return;
    const finished = currentStrokeRef.current;
    currentStrokeRef.current = null;
    if (finished.points.length >= 2) {
      if (!draftKey) {
        setStrokes(prev => [...prev, finished]);
        return;
      }
      const next = [...strokes, finished];
      setStrokes(next);
      saveStrokes(next);
    }
  };

  const handleSubmit = async () => {
    const canvas = canvasRef.current;
    if (!canvas || disabled || submittingRef.current || backgroundStatus !== 'ready') return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob || blob.size > DRAWING_MAX_BYTES) {
        setSubmitError('筆跡無法轉成圖片或檔案過大，請復原部分筆畫後再試。');
        return;
      }
      setSubmitError((await onSubmit(await blob.arrayBuffer())) || '');
    } catch {
      setSubmitError('作品暫時無法送出，筆跡已保留，請再試一次。');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative rounded-xl overflow-hidden border border-outline-variant/80 bg-white">
        {backgroundSrc && (
          <img
            key={`${backgroundAttempt}:${backgroundSrc}`}
            src={backgroundSrc}
            alt="原題底圖"
            onLoad={() => setBackgroundStatus('ready')}
            onError={() => setBackgroundStatus('error')}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
          />
        )}
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative w-full aspect-video block touch-none cursor-crosshair"
        />
      </div>

      {backgroundStatus !== 'ready' && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm" role="status">
          <span>
            {!backgroundSrc ? '本題缺少底圖，請老師重新派題。' : backgroundStatus === 'loading'
              ? '正在載入投影片底圖…'
              : '底圖載入失敗。你的筆跡仍在，請重新載入底圖。'}
          </span>
          {backgroundSrc && backgroundStatus === 'error' && (
            <button
              type="button"
              onClick={() => {
                setBackgroundStatus('loading');
                setBackgroundAttempt((attempt) => attempt + 1);
              }}
              className="rounded-full bg-surface-container px-3 py-1.5 font-medium"
            >
              重新載入底圖
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-lowest p-3 border border-outline-variant/60">
        <div className="flex items-center gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              disabled={locked}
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
              disabled={locked}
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
            disabled={locked || strokes.length === 0}
            onClick={() => {
              const next = strokes.slice(0, -1);
              replaceStrokes(next);
              saveStrokes(next);
            }}
            className="p-1.5 rounded-full bg-surface-container hover:bg-surface-high disabled:opacity-40 text-on-surface-variant"
            title="復原"
          >
            <Undo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={locked || strokes.length === 0}
            onClick={() => { replaceStrokes([]); saveStrokes([]); }}
            className="p-1.5 rounded-full bg-surface-container hover:bg-[#ffdad6] disabled:opacity-40 text-on-surface-variant hover:text-[#93000a]"
            title="重畫"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {draftWarning && <p role="alert">此瀏覽器無法保存草稿，交卷前請勿重新整理或關閉分頁。</p>}
      {submitError && <p role="alert" className="text-sm text-[#93000a]">{submitError}</p>}
      <button
        type="button"
        disabled={locked || backgroundStatus !== 'ready'}
        onClick={handleSubmit}
        className="w-full py-3.5 px-6 rounded-full bg-primary hover:bg-primary-container disabled:opacity-40 text-white font-medium text-base tracking-wide active:scale-[0.98] transition-all"
      >
        {submitting ? (draftKey ? '正在確認收件，請勿關閉分頁…' : '傳送中…') : submitted ? '更新手繪標註' : '送出手繪標註'}
      </button>
    </div>
  );
};
