import React, { useCallback, useEffect, useRef, useState } from 'react';

interface Offset {
  x: number;
  y: number;
}

interface DragSession {
  pointerX: number;
  pointerY: number;
  originX: number;
  originY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * 讓懸浮面板／工具列可透過標題列或空白處自由拖曳移動：
 * 1) 綁定 window pointermove/pointerup，快速移動滑鼠也不會斷線。
 * 2) 拖曳期間鎖定 Electron overlay 為可互動狀態，避免觸發點擊穿透。
 * 3) 自動依據卡片實際尺寸限制在可視螢幕內，不會拖出畫面外。
 */
export function useDraggable(
  resetKey?: string | boolean,
  onDragStateChange?: (dragging: boolean) => void
) {
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const sessionRef = useRef<DragSession | null>(null);
  const dragCallbackRef = useRef(onDragStateChange);
  dragCallbackRef.current = onDragStateChange;

  const stopDragging = useCallback(() => {
    if (!sessionRef.current) return;
    sessionRef.current = null;
    setIsDragging(false);
    dragCallbackRef.current?.(false);
  }, []);

  useEffect(() => {
    if (resetKey === false) {
      stopDragging();
      setOffset({ x: 0, y: 0 });
    }
  }, [resetKey, stopDragging]);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const s = sessionRef.current;
      if (!s) return;
      const dx = e.clientX - s.pointerX;
      const dy = e.clientY - s.pointerY;
      const nextX = Math.max(s.minX, Math.min(s.maxX, s.originX + dx));
      const nextY = Math.max(s.minY, Math.min(s.maxY, s.originY + dy));
      setOffset({ x: nextX, y: nextY });
    };

    const handleUp = () => {
      stopDragging();
    };

    window.addEventListener('pointermove', handleMove, true);
    window.addEventListener('pointerup', handleUp, true);
    window.addEventListener('pointercancel', handleUp, true);
    window.addEventListener('blur', handleUp);

    return () => {
      window.removeEventListener('pointermove', handleMove, true);
      window.removeEventListener('pointerup', handleUp, true);
      window.removeEventListener('pointercancel', handleUp, true);
      window.removeEventListener('blur', handleUp);
      stopDragging();
    };
  }, [stopDragging]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, input, select, textarea, a, label, [data-no-drag="true"]')) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      const container =
        (e.currentTarget.closest('[data-draggable-root="true"]') as HTMLElement | null) ||
        e.currentTarget;
      const rect = container.getBoundingClientRect();
      const margin = 0;
      const baseLeft = rect.left - offset.x;
      const baseTop = rect.top - offset.y;

      const rawMinX = margin - baseLeft;
      const rawMaxX = window.innerWidth - margin - rect.width - baseLeft;
      const rawMinY = margin - baseTop;
      const rawMaxY = window.innerHeight - margin - rect.height - baseTop;

      const minX = Math.min(rawMinX, rawMaxX);
      const maxX = Math.max(rawMinX, rawMaxX);
      const minY = Math.min(rawMinY, rawMaxY);
      const maxY = Math.max(rawMinY, rawMaxY);

      window.soilAPI?.setOverlayInteractive(true);
      dragCallbackRef.current?.(true);
      setIsDragging(true);

      sessionRef.current = {
        pointerX: e.clientX,
        pointerY: e.clientY,
        originX: offset.x,
        originY: offset.y,
        minX,
        maxX,
        minY,
        maxY,
      };
    },
    [offset.x, offset.y]
  );

  const dragHandleProps = {
    onPointerDown,
  };

  const resetPosition = useCallback(() => setOffset({ x: 0, y: 0 }), []);

  return {
    offset,
    isDragging,
    dragHandleProps,
    resetPosition,
    transformStyle: {
      transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
    } as React.CSSProperties,
  };
}
