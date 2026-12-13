#!/usr/bin/env node
/**
 * SOIL Class 小班本機版（v0.4.6 / v0.4.7）真機＋虛擬大班混合彩排助手
 *
 * 用途：
 *   讓老師用小班本機版免安裝執行檔開課、自己手上的實體手機掃碼入班的同時，
 *   派出 1～200 位虛擬學生透過真實 Socket.IO（經 Cloudflare / Pinggy 公網通道或區網）
 *   加入「同一堂真實課堂」，實測：
 *   - 老師筆電＋公網通道（Cloudflare Quick Tunnel / Pinggy 443）在 50～100 人規模下的實際承載
 *   - WebSocket 與 HTTP polling 實際連線比例與斷線重連狀況
 *   - 全七種題型（含底圖載入與 960x540 透明手繪筆跡上傳）的延遲與收件成功率
 *   - 百人湧入當下，老師手上真實 4G/5G 手機作答與手繪是否仍順暢
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { setTimeout as wait } from 'node:timers/promises';
import { deflateSync } from 'node:zlib';
import { io } from 'socket.io-client';

const DRAWING_W = 960;
const DRAWING_H = 540;

const WORDCLOUD_POOL = [
  '專注', '提問', '視覺化', '互動', '即時回饋', '分組討論', '案例分析',
  '思考', '反思', '重點整理', '結構化', '實作', '好奇心', '共學',
  '拆解問題', '同理心', '驗證', '摘要', '故事力', '簡報設計',
  '溝通', '精準', '連結經驗', '主動學習',
];

const SHORT_ANSWER_OPENERS = [
  '我覺得最關鍵的是',
  '在課堂實務上我會先',
  '剛剛這張投影片讓我注意到',
  '如果要帶學生做，我會強調',
  '我的想法是先釐清核心問題，再',
  '比較容易忽略的地方在於',
];

const SHORT_ANSWER_BODIES = [
  '把抽象概念轉成生活例子，讓大家一眼看懂。',
  '先用是非或單選暖身，再進到手繪或簡答收斂。',
  '控制每頁資訊量，讓焦點留在單一主旨。',
  '請同學互看作品並說出差異，記憶點更深。',
  '留白與對比做得好，後排學生閱讀輕鬆很多。',
  '先收集直覺答案，講解完再做一次對照前後變化。',
];

const PIN_HOTSPOTS = [
  { x: 0.28, y: 0.36, spread: 0.08, weight: 0.42 },
  { x: 0.67, y: 0.44, spread: 0.09, weight: 0.36 },
  { x: 0.48, y: 0.72, spread: 0.11, weight: 0.22 },
];

const INK_PALETTE = [
  [217, 56, 41, 235],
  [14, 97, 53, 235],
  [29, 99, 214, 235],
  [217, 119, 6, 235],
  [124, 58, 237, 235],
  [15, 118, 110, 235],
];

// --- 純 Node PNG 編碼器（960x540 透明底彩色手繪筆跡） ---

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function plotDisc(rgba, cx, cy, radius, color) {
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(DRAWING_W - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(DRAWING_H - 1, Math.ceil(cy + radius));
  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      if (dx * dx + dy * dy <= r2) {
        const idx = (y * DRAWING_W + x) * 4;
        rgba[idx] = color[0];
        rgba[idx + 1] = color[1];
        rgba[idx + 2] = color[2];
        rgba[idx + 3] = color[3];
      }
    }
  }
}

function drawLine(rgba, x0, y0, x1, y1, radius, color) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    plotDisc(rgba, x0 + dx * t, y0 + dy * t, radius, color);
  }
}

function drawCircle(rgba, cx, cy, rx, ry, radius, color) {
  const steps = 72;
  let prevX = cx + rx;
  let prevY = cy;
  for (let i = 1; i <= steps; i++) {
    const ang = (i / steps) * Math.PI * 2;
    const x = cx + Math.cos(ang) * rx;
    const y = cy + Math.sin(ang) * ry;
    drawLine(rgba, prevX, prevY, x, y, radius, color);
    prevX = x;
    prevY = y;
  }
}

function generateInkSamples(sampleCount, strokesPerSample) {
  const samples = [];
  for (let idx = 0; idx < sampleCount; idx++) {
    const rng = makeRng(20261213 + idx * 7919);
    const rgba = Buffer.alloc(DRAWING_W * DRAWING_H * 4);
    const mainColor = INK_PALETTE[idx % INK_PALETTE.length];
    const accentColor = INK_PALETTE[(idx + 2) % INK_PALETTE.length];

    const cx = 140 + rng() * (DRAWING_W - 280);
    const cy = 110 + rng() * (DRAWING_H - 220);
    const rx = 55 + rng() * 65;
    const ry = 35 + rng() * 45;
    drawCircle(rgba, cx, cy, rx, ry, 3.2, mainColor);

    for (let s = 0; s < strokesPerSample; s++) {
      const col = s % 3 === 0 ? accentColor : mainColor;
      let px = 60 + rng() * (DRAWING_W - 120);
      let py = 60 + rng() * (DRAWING_H - 120);
      const segments = 3 + Math.floor(rng() * 3);
      for (let seg = 0; seg < segments; seg++) {
        const nx = Math.max(30, Math.min(DRAWING_W - 30, px + (rng() - 0.5) * 260));
        const ny = Math.max(30, Math.min(DRAWING_H - 30, py + (rng() - 0.5) * 180));
        drawLine(rgba, px, py, nx, ny, 2.4, col);
        px = nx;
        py = ny;
      }
    }
    samples.push(encodeRgbaPng(DRAWING_W, DRAWING_H, rgba));
  }
  return samples;
}

// --- 工具函式 ---

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx]);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDuration(ms) {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return m > 0 ? `${m} 分 ${s} 秒` : `${s} 秒`;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function randNormal() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

// --- 參數解析 ---

function printHelp() {
  console.log(`
SOIL Class 小班本機版（v0.4.6 / v0.4.7）真機＋虛擬大班混合彩排助手

用法：
  npm.cmd run rehearsal:local
  node tests/local-rehearsal.mjs --url "<QR卡片複製的連結>" [選項]

常用選項：
  --url <link>              小班版 QR 卡片點「複製連結」的完整網址（公網或區網皆可）
  --count <1..200>          虛擬學生人數（預設：100）
  --mode <模式>             natural（自然課堂，預設）| burst（同秒爆量）| slow（每批 20 人保守）
  --transport <協定>        auto（預設，比照手機 WS+Polling）| websocket | polling
  --duration <分鐘>         最長運行分鐘數（預設：0 = 持續直到老師按結束本堂課）
  --prefix <文字>           虛擬學生姓名前綴（預設：小班彩排）
  --ink-strokes <數>        手繪筆跡線段數（預設：8）
  --no-fetch-slide          略過模擬下載題目截圖底圖
  --no-save-log             不寫入 outputs/ 結案檔案
  --dry-run                 僅檢查參數與手繪樣本產生，不連網
  --help                    顯示本說明

範例（透過公網通道測 100 人自然課堂）：
  node tests/local-rehearsal.mjs --url "https://xxxx.trycloudflare.com/?code=1234" --count 100 --mode natural
`);
}

function parseCliArgs(argv) {
  const opts = {
    url: '',
    code: '',
    count: null,
    mode: '',
    transport: 'auto',
    duration: null,
    prefix: '小班彩排',
    inkStrokes: 8,
    fetchSlide: true,
    saveLog: true,
    dryRun: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--no-fetch-slide') opts.fetchSlide = false;
    else if (a === '--no-save-log') opts.saveLog = false;
    else if (a === '--url') opts.url = argv[++i] || '';
    else if (a === '--code') opts.code = argv[++i] || '';
    else if (a === '--count') opts.count = Number(argv[++i]);
    else if (a === '--mode') opts.mode = (argv[++i] || '').toLowerCase();
    else if (a === '--transport') opts.transport = (argv[++i] || 'auto').toLowerCase();
    else if (a === '--duration') opts.duration = Number(argv[++i]);
    else if (a === '--prefix') opts.prefix = argv[++i] || '小班彩排';
    else if (a === '--ink-strokes') opts.inkStrokes = Number(argv[++i]);
  }
  return opts;
}

function parseLocalLink(rawUrl, fallbackCode) {
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('連結格式不正確，請直接貼上小班版 QR 卡片「複製連結」的完整網址。');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('連結必須是 http:// 或 https:// 網址。');
  }
  if (parsed.searchParams.get('session') && parsed.searchParams.get('api')) {
    throw new Error('這個連結是「大班雲端版」連結，請改用 npm.cmd run rehearsal。');
  }
  const code = (parsed.searchParams.get('code') || fallbackCode || '').trim();
  if (!/^\d{4}$/.test(code)) {
    throw new Error('連結中找不到 4 位數課堂代碼（?code=XXXX），請確認是否完整複製或加上 --code 1234。');
  }
  const isLan = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(parsed.hostname);
  return { origin: parsed.origin, code, isLan };
}

async function promptConfig(cli) {
  const rl = readline.createInterface({ input, output });
  try {
    console.log('\n=== SOIL Class 小班本機版（v0.4.7）真機＋虛擬大班混合彩排助手 ===');
    console.log('請先開啟 SOIL-Class-Portable-0.4.7.exe 點「開始上課」，再於 QR 卡片點「複製連結」。\n');

    let target;
    while (!target) {
      const link = cli.url || (await rl.question('1) 請貼上小班版 QR 卡片複製的課堂連結（公網或區網皆可）：'));
      cli.url = '';
      try {
        target = parseLocalLink(link, cli.code);
      } catch (err) {
        console.log(`   [格式不符] ${err.message}`);
      }
    }

    let count = cli.count;
    while (!Number.isInteger(count) || count < 1 || count > 200) {
      const ans = (await rl.question('2) 虛擬學生人數（1–200，預設 100）：')).trim();
      count = ans === '' ? 100 : Number(ans);
      if (!Number.isInteger(count) || count < 1 || count > 200) {
        console.log('   請輸入 1 到 200 之間的整數。');
      }
    }

    let mode = cli.mode;
    while (!['natural', 'burst', 'slow'].includes(mode)) {
      const ans = (await rl.question('3) 交卷節奏 [1=自然課堂(預設) / 2=同秒爆量(burst) / 3=保守分批(slow)]：')).trim();
      if (ans === '' || ans === '1' || ans === 'natural') mode = 'natural';
      else if (ans === '2' || ans === 'burst') mode = 'burst';
      else if (ans === '3' || ans === 'slow') mode = 'slow';
      else console.log('   請輸入 1、2 或 3。');
    }

    let duration = cli.duration;
    while (duration === null || Number.isNaN(duration) || duration < 0) {
      const ans = (await rl.question('4) 最長彩排分鐘數（0 = 跟隨直到老師按結束本堂課，預設 0）：')).trim();
      duration = ans === '' ? 0 : Number(ans);
      if (Number.isNaN(duration) || duration < 0) {
        console.log('   請輸入大於或等於 0 的數字。');
      }
    }

    return { ...cli, ...target, count, mode, duration };
  } finally {
    rl.close();
  }
}

// --- 答案生成 ---

function pickMcqIndices(question) {
  const len = Math.max(2, question.options?.length || 2);
  if (question.isTrueFalse || len === 2) {
    return [Math.random() < 0.65 ? 0 : 1];
  }
  const pickWeighted = () => {
    const weights = Array.from({ length: len }, (_, i) => (i === 1 ? 0.36 : i === 2 ? 0.28 : 0.36 / Math.max(1, len - 2)));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < len; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return len - 1;
  };
  if (!question.allowMultiple) return [pickWeighted()];
  const chosen = new Set([pickWeighted()]);
  if (Math.random() < 0.65) chosen.add(Math.floor(Math.random() * len));
  return [...chosen].sort((a, b) => a - b);
}

function pickWordcloudWords() {
  const howMany = Math.random() < 0.45 ? 2 : 1;
  const chosen = new Set();
  while (chosen.size < howMany) {
    chosen.add(WORDCLOUD_POOL[Math.floor(Math.random() * WORDCLOUD_POOL.length)]);
  }
  return [...chosen];
}

function pickShortAnswer(studentIndex) {
  const opener = SHORT_ANSWER_OPENERS[studentIndex % SHORT_ANSWER_OPENERS.length];
  const body = SHORT_ANSWER_BODIES[Math.floor(Math.random() * SHORT_ANSWER_BODIES.length)];
  return `${opener}${body}`;
}

function pickPinPoint() {
  let r = Math.random();
  let spot = PIN_HOTSPOTS[0];
  for (const h of PIN_HOTSPOTS) {
    r -= h.weight;
    if (r <= 0) {
      spot = h;
      break;
    }
  }
  return {
    x: Number(clamp(spot.x + randNormal() * spot.spread, 0.05, 0.95).toFixed(4)),
    y: Number(clamp(spot.y + randNormal() * spot.spread, 0.05, 0.95).toFixed(4)),
  };
}

function toArrayBuffer(buf) {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

// --- 主流程 ---

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.help) {
    printHelp();
    return;
  }

  let cfg;
  if (cli.url) {
    const target = parseLocalLink(cli.url, cli.code);
    cfg = {
      ...cli,
      ...target,
      count: Number.isInteger(cli.count) && cli.count >= 1 && cli.count <= 200 ? cli.count : 100,
      mode: ['natural', 'burst', 'slow'].includes(cli.mode) ? cli.mode : 'natural',
      duration: typeof cli.duration === 'number' && !Number.isNaN(cli.duration) && cli.duration >= 0 ? cli.duration : 0,
    };
  } else if (cli.dryRun) {
    cfg = {
      ...cli,
      origin: 'http://127.0.0.1:4567',
      code: '1234',
      isLan: true,
      count: Number.isInteger(cli.count) && cli.count >= 1 && cli.count <= 200 ? cli.count : 100,
      mode: ['natural', 'burst', 'slow'].includes(cli.mode) ? cli.mode : 'natural',
      duration: 0,
    };
  } else {
    cfg = await promptConfig(cli);
  }

  const transports = cfg.transport === 'websocket'
    ? ['websocket']
    : cfg.transport === 'polling'
      ? ['polling']
      : ['websocket', 'polling'];

  const strokes = Number.isInteger(cfg.inkStrokes) && cfg.inkStrokes >= 1 && cfg.inkStrokes <= 60 ? cfg.inkStrokes : 8;
  const inkSamples = generateInkSamples(16, strokes);
  const avgInkBytes = Math.round(inkSamples.reduce((acc, b) => acc + b.length, 0) / inkSamples.length);

  console.log('\n------------------------------------------------------------');
  console.log(`小班彩排設定：人數 ${cfg.count} 人｜模式 ${cfg.mode}｜通道 ${cfg.isLan ? '區域網路' : '公開網路通道'}｜協定 ${transports.join('+')}`);
  console.log(`手繪樣本平均：${formatBytes(avgInkBytes)}｜下載底圖 ${cfg.fetchSlide ? '是' : '否'}｜代碼 ${cfg.code}`);
  console.log(`彩排時長　　：${cfg.duration > 0 ? `最長 ${cfg.duration} 分鐘` : '持續到老師按下「結束本堂課」或 Ctrl+C'}`);
  console.log('------------------------------------------------------------\n');

  if (cfg.dryRun) {
    console.log(`[dry-run] 驗證通過：已產生 ${inkSamples.length} 張 ${DRAWING_W}x${DRAWING_H} 透明 PNG（首張 ${formatBytes(inkSamples[0].length)}）。`);
    return;
  }

  const startedAt = Date.now();
  const metrics = {
    connectOk: 0,
    connectFail: 0,
    joinOk: 0,
    joinFail: 0,
    joinTimes: [],
    disconnects: 0,
    reconnects: 0,
    wsCount: 0,
    pollingCount: 0,
    slideFetches: 0,
    slideRetries: 0,
    slideFetchFailures: 0,
    uploadBytes: 0,
    downloadBytes: 0,
  };

  /** @type {Map<string, any>} */
  const rounds = new Map();
  let latestActiveKey = '';
  let latestActiveLabel = '等待老師派題';
  let stopping = false;
  let stopReason = '';
  let resolveDone;
  const donePromise = new Promise((resolve) => { resolveDone = resolve; });

  const students = Array.from({ length: cfg.count }, (_, idx) => ({
    index: idx,
    name: `${cfg.prefix}${String(idx + 1).padStart(3, '0')}`,
    joinToken: crypto.randomBytes(16).toString('hex'),
    studentId: undefined,
    socket: null,
    joined: false,
    connected: false,
    transportName: '',
    ink: inkSamples[idx % inkSamples.length],
    answeredKeys: new Set(),
    submittingKeys: new Set(),
    fetchedSlideKeys: new Set(),
  }));

  function requestStop(reason) {
    if (stopping) return;
    stopping = true;
    stopReason = reason;
    console.log(`\n[收尾中] ${reason}，正在中斷虛擬學生連線並整理報告...`);
    for (const s of students) {
      try {
        s.socket?.removeAllListeners();
        s.socket?.close();
      } catch { /* ignore */ }
    }
    resolveDone();
  }

  process.on('SIGINT', () => requestStop('收到 Ctrl+C 手動停止'));

  function getOrCreateRound(active) {
    const key = `${active.question.id}#${active.roundNumber}`;
    let round = rounds.get(key);
    if (!round) {
      const typeLabel = active.question.type === 'mcq'
        ? (active.question.isTrueFalse ? '是非' : active.question.allowMultiple ? '多選' : '單選')
        : ({ wordcloud: '文字雲', short_answer: '簡答', pin: '點圖', drawing: '手繪' }[active.question.type] || active.question.type);
      round = {
        key,
        questionId: active.question.id,
        roundNumber: active.roundNumber,
        type: active.question.type,
        typeLabel,
        title: (active.question.title || '').slice(0, 26),
        detectedAt: Date.now(),
        lastDoneAt: Date.now(),
        ok: 0,
        fail: 0,
        closedRejected: 0,
        retries: 0,
        times: [],
        reported: false,
        triggered: false,
        burstStartAt: Date.now() + 1000,
      };
      rounds.set(key, round);
      latestActiveKey = key;
      latestActiveLabel = `${typeLabel} R${active.roundNumber}「${round.title}」`;
      console.log(`\n[偵測新題] ${latestActiveLabel}（模式：${cfg.mode}，開始派送虛擬學生作答）`);
    }
    return round;
  }

  async function maybeFetchSlide(student, active, key) {
    if (!cfg.fetchSlide || !active.screenshotDataUrl || student.fetchedSlideKeys.has(key)) return;
    student.fetchedSlideKeys.add(key);
    if (active.screenshotDataUrl.startsWith('data:')) return;
    let baseSlideUrl;
    try {
      baseSlideUrl = new URL(active.screenshotDataUrl, cfg.origin).href;
    } catch {
      return;
    }
    // 比照小班版 v0.4.7 真實手機：0~1.8 秒隨機錯峰載圖＋最多自動重試 2 次
    await wait(Math.floor(Math.random() * 1800));
    if (stopping) return;
    metrics.slideFetches++;
    for (let attempt = 0; attempt <= 2; attempt++) {
      if (stopping) return;
      const slideUrl = attempt > 0
        ? `${baseSlideUrl}${baseSlideUrl.includes('?') ? '&' : '?'}retry=${attempt}`
        : baseSlideUrl;
      try {
        const res = await fetch(slideUrl, { signal: AbortSignal.timeout(10000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        metrics.downloadBytes += buf.byteLength;
        return;
      } catch {
        if (attempt >= 2) {
          metrics.slideFetchFailures++;
          return;
        }
        metrics.slideRetries++;
        const backoff = attempt === 0 ? 900 + Math.random() * 900 : 2000 + Math.random() * 1200;
        await wait(backoff);
      }
    }
  }

  async function emitWithRetry(student, event, payload, timeoutMs, payloadBytes, maxRetries = 1) {
    let retries = 0;
    const t0 = Date.now();
    for (let attempt = 0; ; attempt++) {
      if (stopping || !student.socket?.connected) {
        return { ok: false, error: 'disconnected', ms: Date.now() - t0, retries };
      }
      metrics.uploadBytes += payloadBytes;
      try {
        const res = await student.socket.timeout(timeoutMs).emitWithAck(event, payload);
        if (res?.ok) {
          return { ok: true, res, ms: Date.now() - t0, retries };
        }
        const errText = String(res?.error || '');
        const isClosed = /已停止|已結束|未開放|輪次|過期/.test(errText);
        return { ok: false, closed: isClosed, error: errText || 'rejected', ms: Date.now() - t0, retries };
      } catch (err) {
        if (stopping || attempt >= maxRetries) {
          return { ok: false, error: err?.message || 'timeout', ms: Date.now() - t0, retries };
        }
        retries++;
        await wait(500 + Math.random() * 700);
      }
    }
  }

  async function submitOneStudent(student, active, round, delayMs) {
    if (student.answeredKeys.has(round.key) || student.submittingKeys.has(round.key) || stopping) return;
    student.submittingKeys.add(round.key);
    try {
      if (delayMs > 0) await wait(delayMs);
      if (stopping) return;

      await maybeFetchSlide(student, active, round.key);
      if (stopping) return;

      const q = active.question;
      if (q.type === 'wordcloud') {
        const words = pickWordcloudWords();
        let allOk = true;
        let closedReject = false;
        let totalMs = 0;
        let totalRetries = 0;
        for (let i = 0; i < words.length; i++) {
          if (stopping) return;
          if (i > 0) await wait(cfg.mode === 'burst' ? 150 + Math.random() * 250 : 800 + Math.random() * 1200);
          const text = words[i];
          const res = await emitWithRetry(student, 'student:submit_text', { text }, 12000, Buffer.byteLength(text) + 32, 1);
          totalMs += res.ms;
          totalRetries += res.retries;
          if (!res.ok) {
            if (res.closed) { closedReject = true; break; }
            allOk = false;
            break;
          }
        }
        round.retries += totalRetries;
        round.lastDoneAt = Date.now();
        if (closedReject) round.closedRejected++;
        else if (allOk) { round.ok++; round.times.push(totalMs); }
        else round.fail++;
      } else {
        let res;
        if (q.type === 'mcq') {
          const selectedIndices = pickMcqIndices(q);
          res = await emitWithRetry(student, 'student:submit_mcq', { selectedIndices }, 12000, 48, 1);
        } else if (q.type === 'short_answer') {
          const text = pickShortAnswer(student.index);
          res = await emitWithRetry(student, 'student:submit_text', { text }, 12000, Buffer.byteLength(text) + 32, 1);
        } else if (q.type === 'pin') {
          const pt = pickPinPoint();
          res = await emitWithRetry(student, 'student:submit_pin', pt, 12000, 48, 1);
        } else if (q.type === 'drawing') {
          const payload = { ink: toArrayBuffer(student.ink), questionId: q.id, roundNumber: active.roundNumber };
          res = await emitWithRetry(student, 'student:submit_drawing', payload, 15000, student.ink.length + 96, 1);
        } else {
          res = { ok: false, error: 'unknown type', ms: 0, retries: 0 };
        }
        round.retries += res.retries;
        round.lastDoneAt = Date.now();
        if (res.ok) { round.ok++; round.times.push(res.ms); }
        else if (res.closed) round.closedRejected++;
        else round.fail++;
      }
      student.answeredKeys.add(round.key);
    } finally {
      student.submittingKeys.delete(round.key);
      const finished = round.ok + round.fail + round.closedRejected;
      if (!round.reported && finished >= metrics.joinOk && metrics.joinOk > 0) {
        round.reported = true;
        console.log(
          `[本輪完成] ${round.typeLabel} R${round.roundNumber}｜成功 ${round.ok}/${metrics.joinOk}`
          + (round.closedRejected ? `｜停答拒收 ${round.closedRejected}` : '')
          + (round.fail ? `｜失敗 ${round.fail}` : '')
          + `｜重試 ${round.retries}｜p50 ${percentile(round.times, 50)}ms｜p95 ${percentile(round.times, 95)}ms｜最慢 ${percentile(round.times, 100)}ms｜總歷時 ${formatDuration(round.lastDoneAt - round.detectedAt)}`
        );
      }
    }
  }

  function scheduleRoundForClass(active) {
    const round = getOrCreateRound(active);
    if (round.triggered) return;
    round.triggered = true;

    const joinedList = students.filter((s) => s.joined && s.connected);
    const isDrawing = active.question.type === 'drawing';

    if (cfg.mode === 'slow') {
      (async () => {
        for (let i = 0; i < joinedList.length && !stopping; i += 20) {
          const tick = Date.now();
          await Promise.all(joinedList.slice(i, i + 20).map((s) => submitOneStudent(s, active, round, 0)));
          if (i + 20 < joinedList.length && !stopping) {
            await wait(Math.max(0, 900 - (Date.now() - tick)));
          }
        }
      })();
      return;
    }

    for (const s of joinedList) {
      let delayMs = 0;
      if (cfg.mode === 'burst') {
        delayMs = Math.max(0, round.burstStartAt - Date.now()) + Math.random() * 1400;
      } else {
        delayMs = isDrawing ? (3000 + Math.random() * 12000) : (1500 + Math.random() * 8500);
      }
      submitOneStudent(s, active, round, delayMs);
    }
  }

  function handleState(student, viewState) {
    const active = viewState?.activeQuestion;
    if (!active || active.status !== 'collecting') return;
    const key = `${active.question.id}#${active.roundNumber}`;
    const existing = rounds.get(key);
    if (!existing) {
      scheduleRoundForClass(active);
    } else if (!student.answeredKeys.has(key) && !student.submittingKeys.has(key)) {
      submitOneStudent(student, active, existing, 300 + Math.random() * 1000);
    }
  }

  function connectAndJoin(student) {
    return new Promise((resolve) => {
      if (stopping) return resolve();
      const t0 = Date.now();
      let settled = false;
      const finish = () => {
        if (!settled) { settled = true; resolve(); }
      };

      const socket = io(cfg.origin, {
        transports,
        tryAllTransports: cfg.transport === 'auto',
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 2500,
        timeout: 8000,
      });
      student.socket = socket;

      const joinGuard = setTimeout(() => {
        if (!student.joined) {
          metrics.joinFail++;
          finish();
        }
      }, 16000);

      socket.on('connect', async () => {
        const wasJoined = student.joined;
        student.connected = true;
        const tr = socket.io?.engine?.transport?.name || 'unknown';
        if (!student.transportName) {
          student.transportName = tr;
          metrics.connectOk++;
          if (tr === 'websocket') metrics.wsCount++;
          else metrics.pollingCount++;
        } else if (wasJoined) {
          metrics.reconnects++;
        }

        try {
          const res = await socket.timeout(10000).emitWithAck('student:join', {
            name: student.name,
            roomCode: cfg.code,
            studentId: student.studentId,
            joinToken: student.joinToken,
          });
          if (res?.ok && res.state) {
            student.studentId = res.studentId || student.studentId;
            if (!wasJoined) {
              student.joined = true;
              metrics.joinOk++;
              metrics.joinTimes.push(Date.now() - t0);
              clearTimeout(joinGuard);
              finish();
            }
            handleState(student, res.state);
          } else if (!wasJoined) {
            metrics.joinFail++;
            clearTimeout(joinGuard);
            finish();
          }
        } catch {
          if (!wasJoined) {
            metrics.joinFail++;
            clearTimeout(joinGuard);
            finish();
          }
        }
      });

      socket.on('connect_error', () => {
        if (!student.connected && !settled) {
          metrics.connectFail++;
        }
      });

      socket.on('session:state', (nextState) => {
        if (stopping) return;
        handleState(student, nextState);
      });

      socket.on('session:ended', () => {
        requestStop('老師已按下「結束本堂課」');
      });

      socket.on('disconnect', (reason) => {
        student.connected = false;
        if (stopping) return;
        if (reason === 'io server disconnect') {
          requestStop('老師已結束課堂（伺服器主動中斷連線）');
          return;
        }
        metrics.disconnects++;
      });
    });
  }

  // 1) 虛擬學生分批連線入班
  console.log(`[入班中] 正在讓 ${cfg.count} 位虛擬學生連入小班版課堂（你可同時用真實手機掃碼入班）...`);
  const joinStart = Date.now();
  if (cfg.mode === 'slow') {
    for (let i = 0; i < students.length && !stopping; i += 20) {
      const tick = Date.now();
      await Promise.all(students.slice(i, i + 20).map((s) => connectAndJoin(s)));
      if (i + 20 < students.length && !stopping) {
        await wait(Math.max(0, 900 - (Date.now() - tick)));
      }
    }
  } else {
    const spreadMs = cfg.mode === 'burst' ? 2500 : 10000;
    await Promise.all(students.map(async (s) => {
      await wait(Math.random() * spreadMs);
      if (!stopping) await connectAndJoin(s);
    }));
  }

  console.log(
    `[入班完成] 成功 ${metrics.joinOk}/${cfg.count}`
    + (metrics.joinFail ? `｜失敗 ${metrics.joinFail}` : '')
    + `｜WS ${metrics.wsCount} / Polling ${metrics.pollingCount}`
    + `｜p50 ${percentile(metrics.joinTimes, 50)}ms｜p95 ${percentile(metrics.joinTimes, 95)}ms｜耗時 ${formatDuration(Date.now() - joinStart)}`
  );

  if (metrics.joinOk === 0) {
    console.log('\n沒有任何虛擬學生成功連入小班版，請檢查：1) 課堂是否仍在進行中；2) 連結與 4 位數代碼是否正確；3) 公網通道是否已顯示綠燈就緒。');
    for (const s of students) {
      try { s.socket?.disconnect(); } catch { /* ignore */ }
    }
    process.exitCode = 1;
    return;
  }

  console.log('\n[就緒] 虛擬小班已全數連線待命！現在請直接在 SOIL Class v0.4.7 按 Alt+A 派題（任何七種題型、再做一次皆自動作答）。');
  console.log('       按 Ctrl+C 或在老師端點「結束本堂課」即可停止並檢視完整報告。\n');

  const statusTimer = setInterval(() => {
    if (stopping) return;
    const onlineNow = students.filter((s) => s.connected).length;
    const round = latestActiveKey ? rounds.get(latestActiveKey) : null;
    const roundInfo = round
      ? `${latestActiveLabel}（已交 ${round.ok}/${metrics.joinOk}${round.fail ? `・失敗 ${round.fail}` : ''}）`
      : '等待老師派題';
    console.log(
      `[執行中 ${formatDuration(Date.now() - startedAt)}] 在線 ${onlineNow}/${metrics.joinOk} 人｜斷線 ${metrics.disconnects} / 重連 ${metrics.reconnects}｜${roundInfo}`
    );
  }, 10000);

  let durationTimer = null;
  if (cfg.duration > 0) {
    durationTimer = setTimeout(() => {
      requestStop(`已達設定彩排時間 ${cfg.duration} 分鐘`);
    }, cfg.duration * 60 * 1000);
  }

  await donePromise;
  clearInterval(statusTimer);
  if (durationTimer) clearTimeout(durationTimer);

  const totalElapsed = Date.now() - startedAt;
  const reportLines = [
    '================ 小班本機版混合彩排結案報告 ================',
    `結束時間　：${new Date().toLocaleString('zh-TW', { hour12: false })}`,
    `結束原因　：${stopReason || '正常結束'}`,
    `總彩排時間：${formatDuration(totalElapsed)}｜人數 ${metrics.joinOk}/${cfg.count}｜模式 ${cfg.mode}`,
    `連線路徑　：${cfg.isLan ? '區域網路' : '公開網路通道（Cloudflare / Pinggy）'}｜WS ${metrics.wsCount} 人 / Polling ${metrics.pollingCount} 人`,
    `入班表現　：成功 ${metrics.joinOk}｜失敗 ${metrics.joinFail}｜p50 ${percentile(metrics.joinTimes, 50)}ms｜p95 ${percentile(metrics.joinTimes, 95)}ms`,
    `連線穩定度：中途斷線 ${metrics.disconnects} 次｜自動重連 ${metrics.reconnects} 次`,
  ];
  if (cfg.fetchSlide) {
    reportLines.push(`底圖載入　：總下載 ${metrics.slideFetches} 次｜重試 ${metrics.slideRetries} 次｜最終失敗 ${metrics.slideFetchFailures} 次`);
  }

  if (rounds.size > 0) {
    reportLines.push('', '各題作答統計：');
    for (const r of rounds.values()) {
      reportLines.push(
        `  - ${r.typeLabel} R${r.roundNumber}「${r.title}」：`
        + `成功 ${r.ok}/${metrics.joinOk}`
        + (r.closedRejected ? `，停答拒收 ${r.closedRejected}` : '')
        + (r.fail ? `，失敗 ${r.fail}` : '')
        + `，重試 ${r.retries}，p50 ${percentile(r.times, 50)}ms，p95 ${percentile(r.times, 95)}ms，最慢 ${percentile(r.times, 100)}ms`
      );
    }
  } else {
    reportLines.push('', '各題作答統計：（本次彩排期間未派發題目）');
  }

  reportLines.push(
    '',
    '老師電腦本機通道估算流量：',
    `  - 估算學生上傳（含筆跡）：${formatBytes(metrics.uploadBytes)}`,
    `  - 估算學生下載（含底圖）：${formatBytes(metrics.downloadBytes)}`,
    '============================================================'
  );

  const reportText = reportLines.join('\n');
  console.log(`\n${reportText}\n`);

  if (cfg.saveLog) {
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const outDir = path.resolve(process.cwd(), 'outputs');
      fs.mkdirSync(outDir, { recursive: true });
      const logPath = path.join(outDir, `rehearsal-local-${cfg.count}-${cfg.mode}-${stamp}.log`);
      fs.writeFileSync(logPath, `${reportText}\n`, 'utf8');
      console.log(`[已存檔] 結案報告已自動保存至：${logPath}\n`);
    } catch {
      // ignore
    }
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(`\n[錯誤] ${err?.message || err}`);
  process.exitCode = 1;
});
