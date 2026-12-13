#!/usr/bin/env node
/**
 * SOIL Class v0.6.1 真機＋虛擬大班混合彩排助手
 *
 * 用途：
 *   讓老師用真實免安裝版開課、自己手上的實體手機掃碼入班的同時，
 *   派出 1～300 位虛擬學生加入「同一堂真實課堂」，測試：
 *   - 教師端 Electron 畫面、結果統計、文字雲與手繪畫廊在百人規模下的流暢度
 *   - 同秒爆量（burst）交卷與長時間（如 60 分鐘）掛機輪詢穩定度
 *   - 虛擬大班湧入當下，老師手上真實 4G/5G 手機作答與手繪是否仍順暢
 *   - 估算單堂課的 Supabase Edge Function 呼叫數與上傳／下載流量
 *
 * 安全性：
 *   本腳本完全比照學生端瀏覽器（src/cloudStudent.ts），僅使用 QR 卡片「複製連結」，
 *   不需要也不會讀取任何教師授權碼或 Supabase 管理權杖。
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { setTimeout as wait } from 'node:timers/promises';
import { deflateSync } from 'node:zlib';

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
  [217, 56, 41, 235],   // 珊瑚紅
  [14, 97, 53, 235],    // SOIL 森林綠
  [29, 99, 214, 235],   // 寶藍
  [217, 119, 6, 235],   // 琥珀橘
  [124, 58, 237, 235],  // 紫羅蘭
  [15, 118, 110, 235],  // 深青
];

// --- 純 Node PNG 編碼器（960x540 透明底彩色手繪筆跡，零外部相依） ---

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
    raw[y * (stride + 1)] = 0; // filter type 0 (None)
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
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

    // 畫一個明顯的重點圈選（在畫廊縮圖上立刻辨識）
    const cx = 140 + rng() * (DRAWING_W - 280);
    const cy = 110 + rng() * (DRAWING_H - 220);
    const rx = 55 + rng() * 65;
    const ry = 35 + rng() * 45;
    drawCircle(rgba, cx, cy, rx, ry, 3.2, mainColor);

    // 補上波浪底線或箭頭折線模擬真實作答筆跡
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

// --- 統計工具 ---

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
SOIL Class v0.6.1 真機＋虛擬大班混合彩排助手

用法：
  npm.cmd run rehearsal
  node tests/class-rehearsal.mjs --url "<QR卡片複製的連結>" [選項]

常用選項：
  --url <link>          老師端 QR 卡片點「複製連結」得到的完整網址
  --count <1..300>      虛擬學生人數（預設：100）
  --mode <模式>         natural（自然課堂，預設）| burst（同秒爆量交卷）| slow（每批 24 人保守）
  --duration <分鐘>     最長運行分鐘數（預設：0 = 持續跟隨直到老師按下結束本堂課）
  --prefix <文字>       虛擬學生姓名前綴（預設：彩排）
  --ink-strokes <數>    手繪筆跡線段數（預設：8，可調大模擬更重的手繪圖檔）
  --no-fetch-slide      略過模擬下載題目截圖底圖（預設會下載以估算真實流量）
  --dry-run             僅檢查參數與手繪樣本產生，不連網
  --help                顯示本說明

範例（200 人同秒爆量彩排）：
  node tests/class-rehearsal.mjs --url "https://.../?session=...&api=...&code=1234" --count 200 --mode burst

範例（150 人 60 分鐘整堂長時彩排）：
  node tests/class-rehearsal.mjs --url "https://.../?session=...&api=...&code=1234" --count 150 --mode natural --duration 60
`);
}

function parseCliArgs(argv) {
  const opts = {
    url: '',
    api: '',
    session: '',
    code: '',
    count: null,
    mode: '',
    duration: null,
    prefix: '彩排',
    inkStrokes: 8,
    fetchSlide: true,
    allowHttp: false,
    dryRun: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--no-fetch-slide') opts.fetchSlide = false;
    else if (a === '--allow-http') opts.allowHttp = true;
    else if (a === '--url') opts.url = argv[++i] || '';
    else if (a === '--api') opts.api = argv[++i] || '';
    else if (a === '--session') opts.session = argv[++i] || '';
    else if (a === '--code') opts.code = argv[++i] || '';
    else if (a === '--count') opts.count = Number(argv[++i]);
    else if (a === '--mode') opts.mode = (argv[++i] || '').toLowerCase();
    else if (a === '--duration') opts.duration = Number(argv[++i]);
    else if (a === '--prefix') opts.prefix = argv[++i] || '彩排';
    else if (a === '--ink-strokes') opts.inkStrokes = Number(argv[++i]);
  }
  return opts;
}

function parseSessionLink(rawUrl, allowHttp) {
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('連結格式不正確，請直接貼上 QR 卡片「複製連結」的完整網址。');
  }
  const api = (parsed.searchParams.get('api') || '').trim().replace(/\/+$/, '');
  const session = (parsed.searchParams.get('session') || '').trim();
  const code = (parsed.searchParams.get('code') || '').trim();
  validateTarget({ api, session, code }, allowHttp);
  return { api, session, code };
}

function validateTarget({ api, session, code }, allowHttp) {
  const okApi = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(api)
    || (allowHttp && /^http:\/\/127\.0\.0\.1:\d+$/.test(api));
  if (!okApi) {
    throw new Error('連結中的 Supabase Project URL 格式不符（應為 https://<20碼>.supabase.co）。');
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(session)) {
    throw new Error('連結缺少有效的 session 參數，請確認是「大班雲端版 v0.6.1」的 QR 連結。');
  }
  if (!/^\d{4}$/.test(code)) {
    throw new Error('課堂代碼應為 4 位數字，請確認 QR 連結是否完整複製。');
  }
}

async function promptConfig(cli) {
  const rl = readline.createInterface({ input, output });
  try {
    console.log('\n=== SOIL Class v0.6.1 真機＋虛擬大班混合彩排助手 ===');
    console.log('請先在 SOIL Class v0.6.1 點「開始上課」，再於右上角 QR 卡片點「複製連結」。\n');

    let target;
    while (!target) {
      const link = cli.url || (await rl.question('1) 請貼上 QR 卡片複製的課堂連結：'));
      cli.url = '';
      try {
        target = parseSessionLink(link, cli.allowHttp);
      } catch (err) {
        console.log(`   [格式不符] ${err.message}`);
      }
    }

    let count = cli.count;
    while (!Number.isInteger(count) || count < 1 || count > 300) {
      const ans = (await rl.question('2) 虛擬學生人數（1–300，預設 100）：')).trim();
      count = ans === '' ? 100 : Number(ans);
      if (!Number.isInteger(count) || count < 1 || count > 300) {
        console.log('   請輸入 1 到 300 之間的整數。');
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
    // 偏向選項 B/C，讓長條圖高低自然有層次
    const weights = Array.from({ length: len }, (_, i) => (i === 1 ? 0.36 : i === 2 ? 0.28 : 0.36 / Math.max(1, len - 2)));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < len; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return len - 1;
  };
  if (!question.allowMultiple) {
    return [pickWeighted()];
  }
  const chosen = new Set([pickWeighted()]);
  if (Math.random() < 0.65) {
    chosen.add(Math.floor(Math.random() * len));
  }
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

// --- 主流程 ---

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.help) {
    printHelp();
    return;
  }

  let cfg;
  if (cli.url || (cli.api && cli.session && cli.code)) {
    const target = cli.url
      ? parseSessionLink(cli.url, cli.allowHttp)
      : { api: cli.api.replace(/\/+$/, ''), session: cli.session, code: cli.code };
    validateTarget(target, cli.allowHttp);
    cfg = {
      ...cli,
      ...target,
      count: Number.isInteger(cli.count) && cli.count >= 1 && cli.count <= 300 ? cli.count : 100,
      mode: ['natural', 'burst', 'slow'].includes(cli.mode) ? cli.mode : 'natural',
      duration: typeof cli.duration === 'number' && !Number.isNaN(cli.duration) && cli.duration >= 0 ? cli.duration : 0,
    };
  } else if (cli.dryRun) {
    cfg = {
      ...cli,
      api: 'https://dryrun00000000000000.supabase.co',
      session: '00000000-0000-4000-8000-000000000000',
      code: '1234',
      count: Number.isInteger(cli.count) && cli.count >= 1 && cli.count <= 300 ? cli.count : 100,
      mode: ['natural', 'burst', 'slow'].includes(cli.mode) ? cli.mode : 'natural',
      duration: 0,
    };
  } else {
    cfg = await promptConfig(cli);
  }

  const strokes = Number.isInteger(cfg.inkStrokes) && cfg.inkStrokes >= 1 && cfg.inkStrokes <= 60 ? cfg.inkStrokes : 8;
  const inkSamples = generateInkSamples(16, strokes);
  const avgInkBytes = Math.round(inkSamples.reduce((acc, b) => acc + b.length, 0) / inkSamples.length);

  console.log('\n------------------------------------------------------------');
  console.log(`彩排設定：人數 ${cfg.count} 人｜模式 ${cfg.mode}｜手繪樣本平均 ${formatBytes(avgInkBytes)}｜下載底圖 ${cfg.fetchSlide ? '是' : '否'}`);
  console.log(`目標課堂：代碼 ${cfg.code}｜${cfg.duration > 0 ? `最長 ${cfg.duration} 分鐘` : '持續到老師按下「結束本堂課」或 Ctrl+C'}`);
  console.log('------------------------------------------------------------\n');

  if (cfg.dryRun) {
    console.log(`[dry-run] 驗證通過：已產生 ${inkSamples.length} 張 ${DRAWING_W}x${DRAWING_H} 透明 PNG（首張 ${formatBytes(inkSamples[0].length)}）。`);
    return;
  }

  // 全域指標
  const startedAt = Date.now();
  const metrics = {
    edgeCalls: 0,
    rpcCalls: 0,
    rpcFailures: 0,
    rpcTimes: [],
    uploadBytes: 0,
    downloadBytes: 0,
    slideFetches: 0,
    slideFetchFailures: 0,
    joinOk: 0,
    joinFail: 0,
    joinRetries: 0,
    joinTimes: [],
  };

  /** @type {Map<string, any>} */
  const rounds = new Map();
  let latestActiveKey = '';
  let latestActiveLabel = '等待老師派題';
  let stopping = false;
  let stopReason = '';

  const students = Array.from({ length: cfg.count }, (_, idx) => ({
    index: idx,
    name: `${cfg.prefix}${String(idx + 1).padStart(3, '0')}`,
    token: crypto.randomUUID(),
    publishable: '',
    joined: false,
    ink: inkSamples[idx % inkSamples.length],
    answeredKeys: new Set(),
    submittingKeys: new Set(),
    fetchedSlideKeys: new Set(),
  }));

  function requestStop(reason) {
    if (stopping) return;
    stopping = true;
    stopReason = reason;
    console.log(`\n[收尾中] ${reason}，正在結束虛擬學生連線並整理報告...`);
  }

  process.on('SIGINT', () => requestStop('收到 Ctrl+C 手動停止'));

  async function callEdge(student, op, fields, inkBuffer) {
    const payloadObj = { room: cfg.session, request: crypto.randomUUID(), ...fields };
    const payloadStr = JSON.stringify(payloadObj);
    const headers = { 'x-soil-student': student.token };
    let body = payloadStr;
    let reqBytes = Buffer.byteLength(payloadStr);
    if (inkBuffer) {
      const form = new FormData();
      form.set('payload', payloadStr);
      form.set('image', new Blob([inkBuffer], { type: 'image/png' }), 'ink.png');
      body = form;
      reqBytes += inkBuffer.length;
    } else {
      headers['content-type'] = 'application/json';
    }

    let retryCount = 0;
    const t0 = Date.now();
    for (let attempt = 0; ; attempt++) {
      metrics.edgeCalls++;
      metrics.uploadBytes += reqBytes;
      try {
        const res = await fetch(`${cfg.api}/functions/v1/soil-class/${op}`, {
          method: 'POST',
          headers,
          body,
          redirect: 'error',
          signal: AbortSignal.timeout(15000),
        });
        const text = await res.text();
        metrics.downloadBytes += Buffer.byteLength(text);
        if (res.status === 429 || res.status >= 500) {
          throw new Error(`HTTP ${res.status} ${text.slice(0, 120)}`);
        }
        let data = {};
        try { data = JSON.parse(text); } catch { data = { error: text.slice(0, 120) }; }
        if (data.ended) {
          requestStop('老師已按下「結束本堂課」');
          return { ok: false, ended: true, ms: Date.now() - t0, retries: retryCount };
        }
        if (!res.ok) {
          return { ok: false, status: res.status, error: data.error || `HTTP ${res.status}`, ms: Date.now() - t0, retries: retryCount };
        }
        return { ok: true, data, ms: Date.now() - t0, retries: retryCount };
      } catch (err) {
        if (stopping || attempt >= 2) {
          return { ok: false, error: err?.message || 'network error', ms: Date.now() - t0, retries: retryCount };
        }
        retryCount++;
        await wait((400 + Math.random() * 600) * (2 ** attempt));
      }
    }
  }

  async function callView(student) {
    const body = JSON.stringify({ r: cfg.session, token: student.token });
    metrics.rpcCalls++;
    metrics.uploadBytes += Buffer.byteLength(body);
    const t0 = Date.now();
    try {
      const res = await fetch(`${cfg.api}/rest/v1/rpc/soil_view`, {
        method: 'POST',
        headers: { apikey: student.publishable, 'Content-Type': 'application/json' },
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(9000),
      });
      const text = await res.text();
      metrics.downloadBytes += Buffer.byteLength(text);
      const ms = Date.now() - t0;
      if (!res.ok) {
        metrics.rpcFailures++;
        return null;
      }
      metrics.rpcTimes.push(ms);
      const view = JSON.parse(text);
      if (view.ended) {
        requestStop('老師已按下「結束本堂課」');
        return null;
      }
      return view;
    } catch {
      metrics.rpcFailures++;
      return null;
    }
  }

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
        burstStartAt: Date.now() + 1200,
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
    if (!/^https?:\/\//.test(active.screenshotDataUrl)) return;
    metrics.slideFetches++;
    try {
      const res = await fetch(active.screenshotDataUrl, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) {
        metrics.slideFetchFailures++;
        return;
      }
      const buf = await res.arrayBuffer();
      metrics.downloadBytes += buf.byteLength;
    } catch {
      metrics.slideFetchFailures++;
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
      const baseFields = { questionId: q.id, roundNumber: active.roundNumber };

      if (q.type === 'wordcloud') {
        const words = pickWordcloudWords();
        let allOk = true;
        let totalMs = 0;
        let totalRetries = 0;
        let closedReject = false;
        for (let i = 0; i < words.length; i++) {
          if (stopping) return;
          if (i > 0) await wait(cfg.mode === 'burst' ? 150 + Math.random() * 250 : 900 + Math.random() * 1400);
          const res = await callEdge(student, 'submit', { ...baseFields, text: words[i] });
          totalMs += res.ms;
          totalRetries += res.retries;
          if (!res.ok) {
            if (res.ended) return;
            if (res.status && res.status >= 400 && res.status < 500) {
              closedReject = true;
              break;
            }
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
        let fields = { ...baseFields };
        let inkBuf = null;
        if (q.type === 'mcq') fields.selectedIndices = pickMcqIndices(q);
        else if (q.type === 'short_answer') fields.text = pickShortAnswer(student.index);
        else if (q.type === 'pin') Object.assign(fields, pickPinPoint());
        else if (q.type === 'drawing') inkBuf = student.ink;

        const res = await callEdge(student, 'submit', fields, inkBuf);
        if (res.ended) return;
        round.retries += res.retries;
        round.lastDoneAt = Date.now();
        if (res.ok) {
          round.ok++;
          round.times.push(res.ms);
        } else if (res.status && res.status >= 400 && res.status < 500) {
          round.closedRejected++;
        } else {
          round.fail++;
        }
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

    const joinedList = students.filter((s) => s.joined);
    const isDrawing = active.question.type === 'drawing';

    if (cfg.mode === 'slow') {
      (async () => {
        for (let i = 0; i < joinedList.length && !stopping; i += 24) {
          const tick = Date.now();
          await Promise.all(joinedList.slice(i, i + 24).map((s) => submitOneStudent(s, active, round, 0)));
          if (i + 24 < joinedList.length && !stopping) {
            await wait(Math.max(0, 900 - (Date.now() - tick)));
          }
        }
      })();
      return;
    }

    for (const s of joinedList) {
      let delayMs = 0;
      if (cfg.mode === 'burst') {
        // 全班集中於 0.8~2.2 秒內同秒爆量交卷
        delayMs = Math.max(0, round.burstStartAt - Date.now()) + Math.random() * 1400;
      } else {
        // 自然課堂：一般題 1.5~10 秒，手繪題 3~15 秒
        delayMs = isDrawing ? (3000 + Math.random() * 12000) : (1500 + Math.random() * 8500);
      }
      submitOneStudent(s, active, round, delayMs);
    }
  }

  // 1) 虛擬學生分批入班
  console.log(`[入班中] 正在讓 ${cfg.count} 位虛擬學生加入課堂（你可同時用真實手機掃碼入班）...`);
  const joinStart = Date.now();
  const joinTasks = [];
  if (cfg.mode === 'slow') {
    for (let i = 0; i < students.length && !stopping; i += 24) {
      const tick = Date.now();
      await Promise.all(students.slice(i, i + 24).map(async (s) => {
        const res = await callEdge(s, 'join', { roomCode: cfg.code, name: s.name });
        metrics.joinRetries += res.retries;
        if (res.ok && res.data?.publishable) {
          s.publishable = res.data.publishable;
          s.joined = true;
          metrics.joinOk++;
          metrics.joinTimes.push(res.ms);
          if (res.data.state?.activeQuestion?.status === 'collecting') {
            scheduleRoundForClass(res.data.state.activeQuestion);
          }
        } else if (!res.ended) {
          metrics.joinFail++;
        }
      }));
      if (i + 24 < students.length && !stopping) {
        await wait(Math.max(0, 900 - (Date.now() - tick)));
      }
    }
  } else {
    const spreadMs = cfg.mode === 'burst' ? 2500 : 10000;
    for (const s of students) {
      joinTasks.push((async () => {
        await wait(Math.random() * spreadMs);
        if (stopping) return;
        const res = await callEdge(s, 'join', { roomCode: cfg.code, name: s.name });
        metrics.joinRetries += res.retries;
        if (res.ok && res.data?.publishable) {
          s.publishable = res.data.publishable;
          s.joined = true;
          metrics.joinOk++;
          metrics.joinTimes.push(res.ms);
          if (res.data.state?.activeQuestion?.status === 'collecting') {
            scheduleRoundForClass(res.data.state.activeQuestion);
          }
        } else if (!res.ended) {
          metrics.joinFail++;
        }
      })());
    }
    await Promise.all(joinTasks);
  }

  console.log(
    `[入班完成] 成功 ${metrics.joinOk}/${cfg.count}`
    + (metrics.joinFail ? `｜失敗 ${metrics.joinFail}` : '')
    + `｜重試 ${metrics.joinRetries}｜p50 ${percentile(metrics.joinTimes, 50)}ms｜p95 ${percentile(metrics.joinTimes, 95)}ms｜耗時 ${formatDuration(Date.now() - joinStart)}`
  );

  if (metrics.joinOk === 0) {
    console.log('\n沒有任何虛擬學生成功入班，請檢查：1) 課堂是否仍在進行中；2) QR 連結是否為最新這堂課；3) 網路是否正常。');
    process.exitCode = 1;
    return;
  }

  console.log('\n[就緒] 虛擬大班已在線輪詢！現在請直接在 SOIL Class 按 Alt+A 派題（任何七種題型、再做一次皆自動作答）。');
  console.log('       按 Ctrl+C 或在老師端點「結束本堂課」即可停止並檢視完整流量與延遲報告。\n');

  // 2) 背景持續輪詢（完全比照 CloudStudent 2.8~4.2 秒隨機間隔）
  const pollWorkers = students.filter((s) => s.joined).map(async (s) => {
    await wait(Math.random() * 3500);
    while (!stopping) {
      const view = await callView(s);
      if (stopping) break;
      const active = view?.activeQuestion;
      if (active && active.status === 'collecting') {
        const key = `${active.question.id}#${active.roundNumber}`;
        const existing = rounds.get(key);
        if (!existing) {
          scheduleRoundForClass(active);
        } else if (!s.answeredKeys.has(key) && !s.submittingKeys.has(key)) {
          // 補漏：若有學生在派題當下剛完成入班，也補送
          submitOneStudent(s, active, existing, 300 + Math.random() * 1200);
        }
      }
      await wait(2800 + Math.random() * 1400);
    }
  });

  // 3) 狀態心跳列與最長時間計時
  const statusTimer = setInterval(() => {
    if (stopping) return;
    const round = latestActiveKey ? rounds.get(latestActiveKey) : null;
    const roundInfo = round
      ? `${latestActiveLabel}（已交 ${round.ok}/${metrics.joinOk}${round.fail ? `・失敗 ${round.fail}` : ''}）`
      : '等待老師派題';
    console.log(
      `[執行中 ${formatDuration(Date.now() - startedAt)}] 在線 ${metrics.joinOk} 人｜輪詢 ${metrics.rpcCalls} 次(p95 ${percentile(metrics.rpcTimes, 95)}ms, 錯 ${metrics.rpcFailures})｜${roundInfo}`
    );
  }, 10000);

  let durationTimer = null;
  if (cfg.duration > 0) {
    durationTimer = setTimeout(() => {
      requestStop(`已達設定彩排時間 ${cfg.duration} 分鐘`);
    }, cfg.duration * 60 * 1000);
  }

  await Promise.all(pollWorkers);
  clearInterval(statusTimer);
  if (durationTimer) clearTimeout(durationTimer);

  // 4) 輸出最終完整報告並自動存檔至 outputs/
  const totalElapsed = Date.now() - startedAt;
  const edgePct = ((metrics.edgeCalls / 500000) * 100).toFixed(2);
  const egressPct = ((metrics.downloadBytes / (5 * 1024 * 1024 * 1024)) * 100).toFixed(2);

  const reportLines = [
    '==================== 混合彩排結案報告 ====================',
    `結束時間　：${new Date().toLocaleString('zh-TW', { hour12: false })}`,
    `結束原因　：${stopReason || '正常結束'}`,
    `總彩排時間：${formatDuration(totalElapsed)}｜人數 ${metrics.joinOk}/${cfg.count}｜模式 ${cfg.mode}`,
    `入班表現　：成功 ${metrics.joinOk}｜失敗 ${metrics.joinFail}｜重試 ${metrics.joinRetries}｜p50 ${percentile(metrics.joinTimes, 50)}ms｜p95 ${percentile(metrics.joinTimes, 95)}ms`,
    `背景輪詢　：總次數 ${metrics.rpcCalls}｜失敗 ${metrics.rpcFailures}｜p50 ${percentile(metrics.rpcTimes, 50)}ms｜p95 ${percentile(metrics.rpcTimes, 95)}ms`,
  ];
  if (cfg.fetchSlide) {
    reportLines.push(`底圖載入　：總下載 ${metrics.slideFetches} 次｜失敗 ${metrics.slideFetchFailures} 次`);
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
    'Supabase 估算用量（供對照免費方案參考）：',
    `  - Edge Functions 呼叫：${metrics.edgeCalls.toLocaleString()} 次（約佔免費月額度 500,000 次的 ${edgePct}%）`,
    `  - PostgREST 輪詢查詢 ：${metrics.rpcCalls.toLocaleString()} 次`,
    `  - 估算上傳流量（含筆跡）：${formatBytes(metrics.uploadBytes)}`,
    `  - 估算下載流量（含底圖）：${formatBytes(metrics.downloadBytes)}（約佔免費月額度 5 GB 的 ${egressPct}%）`,
    '=========================================================='
  );

  const reportText = reportLines.join('\n');
  console.log(`\n${reportText}\n`);

  if (!cfg.allowHttp) {
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const outDir = path.resolve(process.cwd(), 'outputs');
      fs.mkdirSync(outDir, { recursive: true });
      const logPath = path.join(outDir, `rehearsal-${cfg.count}-${cfg.mode}-${stamp}.log`);
      fs.writeFileSync(logPath, `${reportText}\n`, 'utf8');
      console.log(`[已存檔] 結案報告已自動保存至：${logPath}\n`);
    } catch {
      // 忽略存檔失敗，不影響結案輸出
    }
  }
}

main().catch((err) => {
  console.error(`\n[錯誤] ${err?.message || err}`);
  process.exitCode = 1;
});
