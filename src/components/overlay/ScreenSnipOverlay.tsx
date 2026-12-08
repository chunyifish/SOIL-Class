import React, { useEffect, useRef, useState } from 'react';
import { Maximize, Scissors, X } from 'lucide-react';

interface ScreenSnipOverlayProps {
  fullScreenshotUrl: string | null;
  onConfirmCrop: (croppedDataUrl: string) => void;
  onCancel: () => void;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const ScreenSnipOverlay: React.FC<ScreenSnipOverlayProps> = ({
  fullScreenshotUrl,
  onConfirmCrop,
  onCancel,
}) => {
  const [startPt, setStartPt] = useState<{ x: number; y: number } | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!fullScreenshotUrl) {
      setStartPt(null);
      setRect(null);
      return;
    }
    window.soilAPI?.setOverlayInteractive(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullScreenshotUrl, onCancel]);

  if (!fullScreenshotUrl) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setStartPt({ x: e.clientX, y: e.clientY });
    setRect({ x: e.clientX, y: e.clientY, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startPt) return;
    const x = Math.min(startPt.x, e.clientX);
    const y = Math.min(startPt.y, e.clientY);
    const w = Math.abs(e.clientX - startPt.x);
    const h = Math.abs(e.clientY - startPt.y);
    setRect({ x, y, w, h });
  };

  const handlePointerUp = () => {
    if (!startPt || !rect) return;
    setStartPt(null);

    // 若拖拉範圍太小（誤點），忽略不裁切
    if (rect.w < 32 || rect.h < 32) {
      setRect(null);
      return;
    }

    const img = imgRef.current;
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      onConfirmCrop(fullScreenshotUrl);
      return;
    }

    const scaleX = img.naturalWidth / window.innerWidth;
    const scaleY = img.naturalHeight / window.innerHeight;
    const sx = Math.max(0, Math.round(rect.x * scaleX));
    const sy = Math.max(0, Math.round(rect.y * scaleY));
    const sw = Math.min(img.naturalWidth - sx, Math.round(rect.w * scaleX));
    const sh = Math.min(img.naturalHeight - sy, Math.round(rect.h * scaleY));

    const canvas = document.createElement('canvas');
    // 限制最大寬度 1280 兼顧清晰度與行動網路傳輸速度
    const maxW = 1280;
    const ratio = sw > maxW ? maxW / sw : 1;
    canvas.width = Math.max(1, Math.round(sw * ratio));
    canvas.height = Math.max(1, Math.round(sh * ratio));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      const cropped = canvas.toDataURL('image/jpeg', 0.84);
      onConfirmCrop(cropped);
    } else {
      onConfirmCrop(fullScreenshotUrl);
    }
  };

  const confirmFullPage = () => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      onConfirmCrop(fullScreenshotUrl);
      return;
    }
    const maxW = 1280;
    const ratio = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
    if (ratio >= 1) {
      onConfirmCrop(fullScreenshotUrl);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      onConfirmCrop(canvas.toDataURL('image/jpeg', 0.82));
    } else {
      onConfirmCrop(fullScreenshotUrl);
    }
  };

  return (
    <div
      data-overlay-interactive="true"
      className="pointer-events-auto fixed inset-0 z-50 cursor-crosshair select-none overflow-hidden"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* 定格底圖 */}
      <img
        ref={imgRef}
        src={fullScreenshotUrl}
        alt="螢幕定格"
        draggable={false}
        className="fixed inset-0 w-full h-full object-fill pointer-events-none"
      />

      {/* 半透明暗色遮罩 */}
      <div className="fixed inset-0 bg-[#1b1c1a]/45 pointer-events-none" />

      {/* 亮出選取框 */}
      {rect && rect.w > 4 && rect.h > 4 && (
        <div
          className="fixed border-2 border-[#b6f171] shadow-[0_0_0_9999px_rgba(27,28,26,0.42)] pointer-events-none overflow-hidden"
          style={{
            left: rect.x,
            top: rect.y,
            width: rect.w,
            height: rect.h,
          }}
        >
          <img
            src={fullScreenshotUrl}
            alt=""
            draggable={false}
            className="max-w-none pointer-events-none"
            style={{
              width: window.innerWidth,
              height: window.innerHeight,
              transform: `translate(${-rect.x}px, ${-rect.y}px)`,
            }}
          />
          <div className="absolute bottom-1.5 right-1.5 rounded-full bg-primary/90 text-white px-2 py-0.5 text-[10px] font-mono">
            {Math.round(rect.w)} × {Math.round(rect.h)}
          </div>
        </div>
      )}

      {/* 頂部操作提示膠囊 */}
      <div className="fixed top-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2.5 whitespace-nowrap rounded-full bg-surface-lowest/96 text-on-surface border border-outline-variant/80 px-4 py-2 shadow-2xl backdrop-blur-xl">
          <Scissors className="w-4 h-4 text-primary shrink-0" />
          <span className="text-xs font-semibold">拖拉框選要出題的畫面區域（PPT、Word 或任何視窗）</span>
          <div className="w-px h-4 bg-outline-variant/60 shrink-0" />
          <button
            type="button"
            onClick={confirmFullPage}
            className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full bg-primary hover:bg-primary-container text-white px-3 py-1 text-xs font-medium transition cursor-pointer"
          >
            <Maximize className="w-3.5 h-3.5 shrink-0" />
            直接截整頁
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full bg-surface-container hover:bg-surface-high text-on-surface-variant px-3 py-1 text-xs font-medium transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            取消 (Esc)
          </button>
        </div>
      </div>
    </div>
  );
};
