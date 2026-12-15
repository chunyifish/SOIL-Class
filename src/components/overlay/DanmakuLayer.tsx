import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DanmakuMessage } from '../../shared/types';

interface DanmakuLayerProps {
  enabled: boolean;
  anonymous: boolean;
  messages: DanmakuMessage[];
}

interface LaneState {
  startMs: number;
  widthPx: number;
  speedPxPerSec: number;
}

interface ScheduledDanmaku {
  lane: number;
  durationSec: number;
  delaySec: number;
  text: string;
}

const LANE_COUNT = 8;
const MAX_VISIBLE_ITEMS = 24;
const HORIZONTAL_GAP_PX = 140;
const TAIL_SAFETY_PX = 48;

function estimateTextWidthPx(text: string): number {
  let width = 44;
  for (const ch of text) {
    const code = ch.codePointAt(0) || 0;
    width += code > 0x2e80 ? 22 : 12;
  }
  return Math.min(width, 640);
}

function computeSpeedPxPerSec(content: string): number {
  const len = Array.from(content).length;
  const t = Math.min(1, Math.max(0, (len - 4) / 24));
  // 短字略快、長字略慢，維持舒適閱讀速度
  return 165 + (125 - 165) * t;
}

function earliestStartForLane(
  prev: LaneState | null,
  nextSpeed: number,
  viewportWidth: number
): number {
  if (!prev) return 0;
  // 條件 1：前一條完全進入畫面並留出間距
  const tailClearMs = prev.startMs + ((prev.widthPx + HORIZONTAL_GAP_PX) / prev.speedPxPerSec) * 1000;
  // 條件 2：後一條在離開左邊界前不會追撞前一條尾部
  const catchUpMs =
    prev.startMs +
    ((viewportWidth + prev.widthPx) / prev.speedPxPerSec -
      (viewportWidth - TAIL_SAFETY_PX) / nextSpeed) *
      1000;
  return Math.max(tailClearMs, catchUpMs);
}

export const DanmakuLayer: React.FC<DanmakuLayerProps> = ({ enabled, anonymous, messages }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [sinceIso, setSinceIso] = useState<string>('');
  const wasEnabledRef = useRef<boolean>(false);

  const scheduleMapRef = useRef<Map<string, ScheduledDanmaku>>(new Map());
  const lanesRef = useRef<Array<LaneState | null>>(Array.from({ length: LANE_COUNT }, () => null));
  const [, forceRender] = useState(0);

  // 每次重新開啟彈幕時，從最新時間點開始飛，不重播先前關閉期間的舊訊息
  useEffect(() => {
    if (enabled && !wasEnabledRef.current) {
      const latest = messages.length > 0 ? messages[messages.length - 1].createdAt : '';
      setSinceIso(latest);
      scheduleMapRef.current.clear();
      lanesRef.current = Array.from({ length: LANE_COUNT }, () => null);
    }
    wasEnabledRef.current = enabled;
  }, [enabled, messages]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setViewportWidth(entry.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const visibleMessages = useMemo(() => {
    if (!enabled) return [];
    const filtered = sinceIso ? messages.filter((m) => m.createdAt > sinceIso) : messages;
    return filtered.slice(-MAX_VISIBLE_ITEMS);
  }, [enabled, messages, sinceIso]);

  useEffect(() => {
    if (!enabled || viewportWidth <= 0) return;
    const now = performance.now();
    let changed = false;

    for (const msg of visibleMessages) {
      if (scheduleMapRef.current.has(msg.id)) continue;
      const showAnon = anonymous || msg.anonymous;
      const displayText = showAnon ? msg.content : `${msg.studentName}：${msg.content}`;
      const widthPx = estimateTextWidthPx(displayText);
      const speed = computeSpeedPxPerSec(msg.content);

      let bestLane = 0;
      let bestStart = earliestStartForLane(lanesRef.current[0], speed, viewportWidth);
      for (let i = 1; i < LANE_COUNT; i++) {
        const candidate = earliestStartForLane(lanesRef.current[i], speed, viewportWidth);
        if (candidate < bestStart) {
          bestLane = i;
          bestStart = candidate;
        }
      }

      const startMs = Math.max(now, bestStart);
      const durationSec = (viewportWidth + widthPx + TAIL_SAFETY_PX) / speed;
      const delaySec = Math.max(0, (startMs - now) / 1000);

      scheduleMapRef.current.set(msg.id, {
        lane: bestLane,
        durationSec,
        delaySec,
        text: displayText,
      });
      lanesRef.current[bestLane] = {
        startMs,
        widthPx,
        speedPxPerSec: speed,
      };
      changed = true;
    }

    if (scheduleMapRef.current.size > visibleMessages.length) {
      const keepIds = new Set(visibleMessages.map((m) => m.id));
      for (const id of Array.from(scheduleMapRef.current.keys())) {
        if (!keepIds.has(id)) scheduleMapRef.current.delete(id);
      }
    }

    if (changed) forceRender((n) => n + 1);
  }, [enabled, anonymous, visibleMessages, viewportWidth]);

  if (!enabled) return null;

  return (
    <div
      ref={containerRef}
      aria-live="polite"
      className="fixed inset-0 z-20 pointer-events-none overflow-hidden select-none"
    >
      {visibleMessages.map((msg) => {
        const item = scheduleMapRef.current.get(msg.id);
        if (!item) return null;
        return (
          <div
            key={msg.id}
            className="soil-danmaku-item rounded-full bg-[#0e6135]/88 text-white border border-white/30 px-4 py-1.5 text-lg font-bold tracking-wide shadow-lg backdrop-blur-sm"
            style={{
              top: `${7 + item.lane * 9.5}%`,
              animationDuration: `${item.durationSec.toFixed(2)}s`,
              animationDelay: `${item.delaySec.toFixed(2)}s`,
              textShadow: '0 1px 2px rgba(0,0,0,0.35)',
            }}
          >
            {item.text}
          </div>
        );
      })}
    </div>
  );
};
