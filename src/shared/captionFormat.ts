const STRONG_BREAK = /[。！？!?]/;
const SOFT_BREAK = /[，、；,;：:]/;

function charUnits(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  // ASCII 可見字元與空白寬度約為全形字的 0.55 倍
  if (code <= 0x00ff) return 0.55;
  return 1;
}

export function measureCaptionUnits(text: string): number {
  let total = 0;
  for (const ch of text) {
    total += charUnits(ch);
  }
  return total;
}

/**
 * 滾動字幕視窗：當老師連續講話不中斷時，自動從較早的標點／空白處淘汰已讀過的舊句，
 * 僅保留最新約 1～2 句（預設 42 個全形字單位），避免字幕不斷膨脹遮擋畫面。
 */
export function trimRollingCaption(rawText: string, maxUnits = 42): string {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';

  const chars = Array.from(normalized);
  const units = chars.map(charUnits);
  const total = units.reduce((a, b) => a + b, 0);
  if (total <= maxUnits) return normalized;

  // 從尾端往回找最多可容納 maxUnits 的起始索引
  let acc = 0;
  let minStart = chars.length - 1;
  for (let i = chars.length - 1; i >= 0; i--) {
    acc += units[i];
    if (acc > maxUnits) {
      minStart = Math.min(chars.length - 1, i + 1);
      break;
    }
    minStart = i;
  }

  // 在安全視窗前半段優先尋找句末標點，再找逗號／分號，再找空白，避免從詞彙中間硬切
  const searchEnd = Math.min(
    chars.length - 1,
    minStart + Math.max(6, Math.floor((chars.length - minStart) * 0.45))
  );

  let bestBreak = -1;
  for (let i = minStart; i < searchEnd; i++) {
    if (STRONG_BREAK.test(chars[i])) {
      bestBreak = i + 1;
      break;
    }
  }
  if (bestBreak === -1) {
    for (let i = minStart; i < searchEnd; i++) {
      if (SOFT_BREAK.test(chars[i])) {
        bestBreak = i + 1;
        break;
      }
    }
  }
  if (bestBreak === -1) {
    for (let i = minStart; i < searchEnd; i++) {
      if (chars[i] === ' ') {
        bestBreak = i + 1;
        break;
      }
    }
  }

  const startIndex = bestBreak !== -1 && bestBreak < chars.length - 3 ? bestBreak : minStart;
  return chars.slice(startIndex).join('').trim();
}
