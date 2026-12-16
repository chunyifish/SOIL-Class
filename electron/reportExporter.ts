import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import {
  CAPTION_LANGUAGES,
  ExportedQuestionRecord,
  ExportedSessionPayload,
  Question,
  StudentParticipant,
  StudentScoreSummary,
  TranscriptSegment,
} from '../src/shared/types';
import { isMcqSelectionCorrect } from '../src/shared/scoring';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const TRUE_FALSE_LETTERS = ['O', 'X'];

function sanitizeFilename(raw: string): string {
  return (
    raw
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 48) || 'SOIL-Class-課堂'
  );
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function formatTimeOnly(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function captionLanguageLabel(code: string): string {
  return CAPTION_LANGUAGES.find((l) => l.code === code)?.label || code;
}

type TimelineItem =
  | { kind: 'transcript'; timeIso: string; segment: TranscriptSegment }
  | { kind: 'question'; timeIso: string; question: ExportedQuestionRecord };

function buildTeachingTimeline(payload: ExportedSessionPayload): TimelineItem[] {
  const items: TimelineItem[] = [];
  for (const seg of payload.transcripts || []) {
    items.push({ kind: 'transcript', timeIso: seg.startedAt, segment: seg });
  }
  for (const q of payload.questions) {
    items.push({ kind: 'question', timeIso: q.startedAt, question: q });
  }
  items.sort((a, b) => a.timeIso.localeCompare(b.timeIso));
  return items;
}

function buildTranscriptMarkdown(payload: ExportedSessionPayload): string {
  const transcripts = payload.transcripts || [];
  const timeline = buildTeachingTimeline(payload);
  const lines: string[] = [
    `# ${payload.session.title} — 課堂逐字稿與教學歷程`,
    '',
    `- **課堂代碼**：${payload.session.code}`,
    `- **開始時間**：${formatDateTime(payload.session.createdAt)}`,
    `- **結束時間**：${formatDateTime(payload.session.endedAt || new Date().toISOString())}`,
    `- **參與學生**：${payload.participants.length} 人 ｜ **互動題數**：${payload.questions.length} 題 ｜ **逐字稿段落**：${transcripts.length} 段`,
    '',
    '---',
    '',
  ];

  for (const item of timeline) {
    const t = formatTimeOnly(item.timeIso);
    if (item.kind === 'question') {
      const q = item.question;
      lines.push(`> 📌 **[${t}] 派發第 ${q.order} 題【${questionTypeLabel(q.question)}】**：${q.question.title}`);
      lines.push('');
    } else {
      const seg = item.segment;
      const modeTag =
        seg.source === 'live_caption'
          ? `（即時字幕・${captionLanguageLabel(seg.language)}）`
          : '';
      lines.push(`**[${t}]**${modeTag} ${seg.text}`);
      if (seg.translatedText) {
        lines.push(`> 譯文（${captionLanguageLabel(seg.language)}）：${seg.translatedText}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

function formatFolderTimestamp(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}_${pad(safe.getHours())}${pad(safe.getMinutes())}`;
}

function toExcelDate(iso: string | null | undefined): Date | '' {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000);
}

function questionTypeLabel(q: Question): string {
  if (q.type === 'mcq') {
    if (q.isTrueFalse) return '是非';
    return q.allowMultiple ? '多選' : '單選';
  }
  if (q.type === 'pin') return '點圖';
  if (q.type === 'drawing') return '手繪';
  if (q.type === 'wordcloud') return '文字雲';
  return '簡答';
}

function formatMcqIndices(q: Question, indices?: number[]): string {
  if (!indices || indices.length === 0) return '';
  const letters = q.isTrueFalse ? TRUE_FALSE_LETTERS : OPTION_LETTERS;
  return indices
    .map((idx) => {
      const code = letters[idx] ?? String(idx + 1);
      const optText = q.options?.[idx];
      return optText ? `${code}. ${optText}` : code;
    })
    .join('、');
}

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function fetchUrlAsDataUrl(url: string): Promise<string | undefined> {
  if (!url) return undefined;
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return undefined;
    const ct = res.headers.get('content-type') || 'image/png';
    const mime = ct.split(';')[0].trim() || 'image/png';
    const arr = new Uint8Array(await res.arrayBuffer());
    return `data:${mime};base64,${Buffer.from(arr).toString('base64')}`;
  } catch {
    return undefined;
  }
}

/** 併發下載全部截圖與手繪筆跡，轉為 Base64 內嵌至離線 HTML */
async function hydrateImages(payload: ExportedSessionPayload): Promise<number> {
  const tasks: Array<() => Promise<void>> = [];
  let failedCount = 0;

  for (const q of payload.questions) {
    if (!q.screenshotDataUrl && q.screenshotUrl) {
      tasks.push(async () => {
        const dataUrl = await fetchUrlAsDataUrl(q.screenshotUrl!);
        if (dataUrl) q.screenshotDataUrl = dataUrl;
        else failedCount++;
      });
    }
    for (const round of q.rounds) {
      for (const r of round.responses) {
        if (!r.imageDataUrl && r.imageUrl) {
          tasks.push(async () => {
            const dataUrl = await fetchUrlAsDataUrl(r.imageUrl!);
            if (dataUrl) r.imageDataUrl = dataUrl;
            else failedCount++;
          });
        }
      }
    }
  }

  const concurrency = 10;
  let cursor = 0;
  async function worker() {
    while (cursor < tasks.length) {
      const idx = cursor++;
      await tasks[idx]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker()));
  return failedCount;
}

function styleTableSheet(sheet: ExcelJS.Worksheet) {
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  if (sheet.columnCount > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: sheet.columnCount },
    };
  }
  const headerRow = sheet.getRow(1);
  headerRow.height = 28;
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0E6135' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1 && rowNumber % 2 === 0) {
      row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F7F4' } };
    }
    row.eachCell((cell) => {
      cell.alignment = { vertical: 'top', wrapText: true };
      cell.border = { bottom: { style: 'hair', color: { argb: 'FFD5DDD2' } } };
    });
  });
}

function normalizeNameForMatch(name: string): string {
  return name.trim().replace(/\s+/g, '').toLowerCase();
}

async function buildExcelFile(payload: ExportedSessionPayload, destPath: string): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SOIL Class 加分版';
  wb.created = new Date();
  wb.modified = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const participantCount = payload.participants.length;
  const questionCount = payload.questions.length;
  let totalAnswerRecords = 0;
  let sumQuestionResponseRate = 0;
  let totalGradedAnswers = 0;
  let totalCorrectAnswers = 0;

  for (const q of payload.questions) {
    const allStudentIds = new Set<string>();
    const latestRound = q.rounds[q.rounds.length - 1];
    for (const rd of q.rounds) {
      totalAnswerRecords += rd.responses.length;
      for (const r of rd.responses) allStudentIds.add(r.studentId);
    }
    if (participantCount > 0) {
      sumQuestionResponseRate += allStudentIds.size / participantCount;
    }
    if (
      q.question.type === 'mcq' &&
      q.question.correctIndices &&
      q.question.correctIndices.length > 0 &&
      latestRound
    ) {
      for (const r of latestRound.responses) {
        const ok = isMcqSelectionCorrect(r.selectedIndices, q.question.correctIndices);
        if (ok !== null) {
          totalGradedAnswers++;
          if (ok) totalCorrectAnswers++;
        }
      }
    }
  }

  const avgResponseRate = questionCount > 0 ? sumQuestionResponseRate / questionCount : 0;
  const avgCorrectRate = totalGradedAnswers > 0 ? totalCorrectAnswers / totalGradedAnswers : null;
  const startMs = new Date(payload.session.createdAt).getTime();
  const endMs = payload.session.endedAt ? new Date(payload.session.endedAt).getTime() : Date.now();
  const durationMinutes =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
      ? Math.round(((endMs - startMs) / 60000) * 10) / 10
      : 0;

  // 1. 總覽分頁
  const overview = wb.addWorksheet('總覽', { views: [{ state: 'frozen', ySplit: 2 }] });
  overview.columns = [{ width: 26 }, { width: 72 }];
  const titleRow = overview.addRow([`SOIL Class 課堂互動紀錄｜${payload.session.title}`]);
  overview.mergeCells('A1:B1');
  titleRow.height = 36;
  titleRow.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
  titleRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0E6135' } };
  titleRow.alignment = { vertical: 'middle', indent: 1 };
  overview.addRow([]);

  const addSection = (heading: string, rows: Array<[string, string | number | Date]>) => {
    const h = overview.addRow([heading]);
    overview.mergeCells(h.number, 1, h.number, 2);
    h.height = 24;
    h.font = { bold: true, color: { argb: 'FF0E6135' }, size: 11 };
    h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7F1E4' } };
    h.alignment = { vertical: 'middle', indent: 1 };
    for (const [k, v] of rows) {
      const r = overview.addRow([k, v]);
      r.getCell(1).font = { bold: true, color: { argb: 'FF26332B' } };
      r.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F8F5' } };
      r.eachCell((c) => {
        c.alignment = { vertical: 'middle', wrapText: true };
        c.border = { bottom: { style: 'hair', color: { argb: 'FFD5DDD2' } } };
      });
    }
    overview.addRow([]);
  };

  addSection('場次基本資訊', [
    ['課堂名稱', payload.session.title],
    ['課堂代碼', payload.session.code],
    ['開始時間', formatDateTime(payload.session.createdAt)],
    ['結束時間', formatDateTime(payload.session.endedAt || new Date().toISOString())],
    ['課堂時長（分鐘）', durationMinutes],
  ]);

  addSection('互動與計分統計', [
    ['累計入班人數', participantCount],
    ['預匯入名單人數', payload.session.roster.length],
    ['出題總數', questionCount],
    ['總作答筆數（含多輪／文字雲）', totalAnswerRecords],
    ['平均作答率', `${(avgResponseRate * 100).toFixed(1)}%`],
    [
      '選擇／是非平均正確率',
      avgCorrectRate === null ? '無設定正解題' : `${(avgCorrectRate * 100).toFixed(1)}%`,
    ],
    ['彈幕總數', payload.messages.length],
    ['老師手動加減分次數', payload.teacherPoints.length],
  ]);

  // 2. 參與者成績分頁（低調計分，不列排名）
  const standingMap = new Map<string, StudentScoreSummary>(
    payload.standings.map((s) => [s.studentId, s])
  );
  const membersSheet = wb.addWorksheet('參與者成績');
  membersSheet.columns = [
    { header: '姓名', key: 'name', width: 20 },
    { header: '出席狀態', key: 'attendance', width: 12 },
    { header: '總分', key: 'totalScore', width: 10 },
    { header: '自動參與分', key: 'autoScore', width: 13 },
    { header: '獎章分', key: 'badgeScore', width: 10 },
    { header: '老師加分', key: 'bonusScore', width: 11 },
    { header: '獲得獎章', key: 'badges', width: 26 },
    { header: '作答題數', key: 'answeredCount', width: 11 },
    { header: '答對題數', key: 'correctCount', width: 11 },
    { header: '搶先次數', key: 'quickCount', width: 11 },
    { header: '彈幕則數', key: 'danmakuCount', width: 11 },
    { header: '加入時間', key: 'joinedAt', width: 20 },
    { header: '最後活躍時間', key: 'lastSeenAt', width: 20 },
  ];

  const makeMemberRow = (p: StudentParticipant, attendance: string) => {
    const st = standingMap.get(p.id);
    return {
      name: p.name,
      attendance,
      totalScore: st?.totalScore ?? 0,
      autoScore: st?.autoScore ?? 0,
      badgeScore: st?.badgeScore ?? 0,
      bonusScore: st?.bonusScore ?? 0,
      badges: st?.badges.map((b) => `${b.icon}${b.label}`).join(' ') || '',
      answeredCount: st?.answeredCount ?? 0,
      correctCount: st?.correctCount ?? 0,
      quickCount: st?.quickCount ?? 0,
      danmakuCount: st?.danmakuCount ?? 0,
      joinedAt: toExcelDate(p.joinedAt),
      lastSeenAt: toExcelDate(p.lastSeenAt || p.joinedAt),
    };
  };

  if (payload.session.roster.length > 0) {
    const matchedIds = new Set<string>();
    const participantByNorm = new Map<string, StudentParticipant[]>();
    for (const p of payload.participants) {
      const k = normalizeNameForMatch(p.name);
      const arr = participantByNorm.get(k) || [];
      arr.push(p);
      participantByNorm.set(k, arr);
    }

    for (const rosterName of payload.session.roster) {
      const norm = normalizeNameForMatch(rosterName);
      const exactList = participantByNorm.get(norm);
      let found = exactList?.find((p) => !matchedIds.has(p.id));
      if (!found) {
        found = payload.participants.find(
          (p) =>
            !matchedIds.has(p.id) &&
            (normalizeNameForMatch(p.name).includes(norm) ||
              norm.includes(normalizeNameForMatch(p.name)))
        );
      }
      if (found) {
        matchedIds.add(found.id);
        membersSheet.addRow(makeMemberRow(found, '出席'));
      } else {
        membersSheet.addRow({
          name: rosterName,
          attendance: '未到',
          totalScore: '',
          autoScore: '',
          badgeScore: '',
          bonusScore: '',
          badges: '',
          answeredCount: '',
          correctCount: '',
          quickCount: '',
          danmakuCount: '',
          joinedAt: '',
          lastSeenAt: '',
        });
      }
    }
    for (const p of payload.participants) {
      if (!matchedIds.has(p.id)) {
        membersSheet.addRow(makeMemberRow(p, '不在名單'));
      }
    }
  } else {
    const sortedParticipants = [...payload.participants].sort((a, b) => {
      const sa = standingMap.get(a.id)?.totalScore ?? 0;
      const sb = standingMap.get(b.id)?.totalScore ?? 0;
      return sb - sa || a.name.localeCompare(b.name, 'zh-Hant');
    });
    for (const p of sortedParticipants) {
      membersSheet.addRow(makeMemberRow(p, '出席'));
    }
  }
  membersSheet.getColumn('joinedAt').numFmt = 'yyyy-mm-dd hh:mm:ss';
  membersSheet.getColumn('lastSeenAt').numFmt = 'yyyy-mm-dd hh:mm:ss';
  styleTableSheet(membersSheet);

  // 3. 老師加分明細分頁
  const pointsSheet = wb.addWorksheet('老師加分明細');
  pointsSheet.columns = [
    { header: '時間', key: 'createdAt', width: 20 },
    { header: '姓名', key: 'studentName', width: 20 },
    { header: '分數變動', key: 'points', width: 12 },
    { header: '理由／備註', key: 'reason', width: 42 },
  ];
  for (const pt of payload.teacherPoints) {
    pointsSheet.addRow({
      createdAt: toExcelDate(pt.createdAt),
      studentName: pt.studentName,
      points: pt.points,
      reason: pt.reason || '老師手動加分',
    });
  }
  pointsSheet.getColumn('createdAt').numFmt = 'yyyy-mm-dd hh:mm:ss';
  styleTableSheet(pointsSheet);

  // 4. 題目統計分頁
  const questionsSheet = wb.addWorksheet('題目統計');
  questionsSheet.columns = [
    { header: '題次', key: 'order', width: 8 },
    { header: '題型', key: 'type', width: 10 },
    { header: '題目', key: 'title', width: 44 },
    { header: '選項', key: 'options', width: 32 },
    { header: '正確答案', key: 'correctAnswer', width: 20 },
    { header: '輪次數', key: 'rounds', width: 10 },
    { header: '不重複作答人數', key: 'uniqueStudents', width: 16 },
    { header: '作答率', key: 'responseRate', width: 12 },
    { header: '正確率（最新一輪）', key: 'correctRate', width: 18 },
    { header: '出題時間', key: 'startedAt', width: 20 },
  ];

  for (const q of payload.questions) {
    const uniq = new Set<string>();
    for (const rd of q.rounds) {
      for (const r of rd.responses) uniq.add(r.studentId);
    }
    let correctRateVal: number | '' = '';
    const latestRound = q.rounds[q.rounds.length - 1];
    if (
      q.question.type === 'mcq' &&
      q.question.correctIndices &&
      q.question.correctIndices.length > 0 &&
      latestRound &&
      latestRound.responses.length > 0
    ) {
      let okCnt = 0;
      for (const r of latestRound.responses) {
        if (isMcqSelectionCorrect(r.selectedIndices, q.question.correctIndices)) okCnt++;
      }
      correctRateVal = okCnt / latestRound.responses.length;
    }

    questionsSheet.addRow({
      order: q.order,
      type: questionTypeLabel(q.question),
      title: q.question.title,
      options: (q.question.options || []).join(' / '),
      correctAnswer: formatMcqIndices(q.question, q.question.correctIndices),
      rounds: Math.max(1, q.rounds.length),
      uniqueStudents: uniq.size,
      responseRate: participantCount > 0 ? uniq.size / participantCount : 0,
      correctRate: correctRateVal,
      startedAt: toExcelDate(q.startedAt),
    });
  }
  questionsSheet.getColumn('responseRate').numFmt = '0.0%';
  questionsSheet.getColumn('correctRate').numFmt = '0.0%';
  questionsSheet.getColumn('startedAt').numFmt = 'yyyy-mm-dd hh:mm:ss';
  styleTableSheet(questionsSheet);

  // 5. 作答明細分頁
  const answersSheet = wb.addWorksheet('作答明細');
  answersSheet.columns = [
    { header: '題次', key: 'order', width: 8 },
    { header: '輪次', key: 'round', width: 8 },
    { header: '題型', key: 'type', width: 10 },
    { header: '姓名', key: 'studentName', width: 20 },
    { header: '作答內容', key: 'answer', width: 48 },
    { header: '判定', key: 'judgement', width: 12 },
    { header: '送出時間', key: 'submittedAt', width: 20 },
  ];

  for (const q of payload.questions) {
    const tLabel = questionTypeLabel(q.question);
    for (const rd of q.rounds) {
      for (const r of rd.responses) {
        let answerText = '';
        let judgement = '已作答';
        if (q.question.type === 'mcq') {
          answerText = formatMcqIndices(q.question, r.selectedIndices);
          const ok = isMcqSelectionCorrect(r.selectedIndices, q.question.correctIndices);
          judgement = ok === null ? '未設正解' : ok ? '正確' : '錯誤';
        } else if (q.question.type === 'pin') {
          answerText =
            typeof r.x === 'number' && typeof r.y === 'number'
              ? `座標 (${(r.x * 100).toFixed(1)}%, ${(r.y * 100).toFixed(1)}%)`
              : '';
        } else if (q.question.type === 'drawing') {
          answerText = '手繪作品（請見同資料夾離線 HTML 課堂精華回顧檢視大圖）';
        } else {
          answerText = r.text || '';
        }

        answersSheet.addRow({
          order: q.order,
          round: rd.roundNumber,
          type: tLabel,
          studentName: r.studentName,
          answer: answerText,
          judgement,
          submittedAt: toExcelDate(r.submittedAt),
        });
      }
    }
  }
  answersSheet.getColumn('submittedAt').numFmt = 'yyyy-mm-dd hh:mm:ss';
  styleTableSheet(answersSheet);

  // 6. 課堂彈幕分頁
  const danmakuSheet = wb.addWorksheet('課堂彈幕');
  danmakuSheet.columns = [
    { header: '時間', key: 'createdAt', width: 20 },
    { header: '姓名', key: 'studentName', width: 20 },
    { header: '顯示模式', key: 'displayMode', width: 12 },
    { header: '彈幕內容', key: 'content', width: 64 },
  ];
  for (const m of payload.messages) {
    danmakuSheet.addRow({
      createdAt: toExcelDate(m.createdAt),
      studentName: m.studentName,
      displayMode: m.anonymous ? '匿名顯示' : '具名顯示',
      content: m.content,
    });
  }
  danmakuSheet.getColumn('createdAt').numFmt = 'yyyy-mm-dd hh:mm:ss';
  styleTableSheet(danmakuSheet);

  // 7. 課堂逐字稿分頁（僅在有記錄逐字稿或即時字幕時新增，維持未錄音場次為原本 6 分頁）
  const transcripts = payload.transcripts || [];
  if (transcripts.length > 0) {
    const trSheet = wb.addWorksheet('課堂逐字稿');
    trSheet.columns = [
      { header: '開始時間', key: 'startedAt', width: 20 },
      { header: '記錄模式', key: 'source', width: 14 },
      { header: '字幕語言', key: 'language', width: 12 },
      { header: '老師口述逐字稿', key: 'text', width: 72 },
      { header: '即時譯文（若有）', key: 'translatedText', width: 52 },
    ];
    for (const seg of transcripts) {
      trSheet.addRow({
        startedAt: toExcelDate(seg.startedAt),
        source: seg.source === 'live_caption' ? '即時翻譯字幕' : '背景靜默逐字稿',
        language: captionLanguageLabel(seg.language),
        text: seg.text,
        translatedText: seg.translatedText || '',
      });
    }
    trSheet.getColumn('startedAt').numFmt = 'yyyy-mm-dd hh:mm:ss';
    styleTableSheet(trSheet);
  }

  await wb.xlsx.writeFile(destPath);
}

function renderQuestionHtml(q: ExportedQuestionRecord, anonMap: Map<string, string>): string {
  const typeTag = questionTypeLabel(q.question);
  const totalUnique = new Set(q.rounds.flatMap((rd) => rd.responses.map((r) => r.studentId))).size;

  const screenshotHtml = q.screenshotDataUrl
    ? `<div class="slide-wrap"><img class="slide-img zoomable" src="${q.screenshotDataUrl}" alt="題目截圖" /></div>`
    : '';

  const roundsHtml = q.rounds
    .map((rd) => {
      const roundHeader =
        q.rounds.length > 1
          ? `<div class="round-badge">第 ${rd.roundNumber} 輪・${new Set(rd.responses.map((r) => r.studentId)).size} 人作答</div>`
          : '';

      if (q.question.type === 'mcq') {
        const opts = q.question.options || (q.question.isTrueFalse ? ['是（正確）', '否（錯誤）'] : ['A', 'B', 'C', 'D']);
        const letters = q.question.isTrueFalse ? TRUE_FALSE_LETTERS : OPTION_LETTERS;
        const counts = opts.map((_, i) => rd.responses.filter((r) => r.selectedIndices?.includes(i)).length);
        const total = Math.max(1, rd.responses.length);
        const bars = opts
          .map((opt, i) => {
            const c = counts[i];
            const pct = Math.round((c / total) * 100);
            const isCorrect = q.question.correctIndices?.includes(i);
            return `<div class="bar-row ${isCorrect ? 'is-correct' : ''}">
              <div class="bar-label"><span class="opt-code">${letters[i] ?? i + 1}</span><span>${escapeHtml(opt)}</span>${isCorrect ? '<span class="correct-pill">正解</span>' : ''}</div>
              <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
              <div class="bar-num">${c} 人 (${pct}%)</div>
            </div>`;
          })
          .join('');
        return `${roundHeader}<div class="bars">${bars}</div>`;
      }

      if (q.question.type === 'pin') {
        if (!q.screenshotDataUrl) {
          return `${roundHeader}<p class="muted">共 ${rd.responses.length} 個標點（無底圖）</p>`;
        }
        const pins = rd.responses
          .filter((r) => typeof r.x === 'number' && typeof r.y === 'number')
          .map((r) => {
            const left = (r.x! * 100).toFixed(2);
            const top = (r.y! * 100).toFixed(2);
            const alias = anonMap.get(r.studentId) || '同學';
            return `<div class="pin-dot" style="left:${left}%;top:${top}%" title="${escapeHtml(r.studentName)}">
              <span class="pin-tag" data-real="${escapeHtml(r.studentName)}" data-anon="${escapeHtml(alias)}">${escapeHtml(r.studentName)}</span>
            </div>`;
          })
          .join('');
        return `${roundHeader}<div class="pin-stage"><img src="${q.screenshotDataUrl}" alt="圖上點選底圖" />${pins}</div>`;
      }

      if (q.question.type === 'drawing') {
        const cards = rd.responses
          .map((r) => {
            const alias = anonMap.get(r.studentId) || '同學';
            const imgMarkup = r.imageDataUrl
              ? `<div class="draw-canvas-box zoomable-draw" data-bg="${q.screenshotDataUrl || ''}" data-ink="${r.imageDataUrl}" data-ink-only="${r.inkOnly ? '1' : '0'}">
                  ${r.inkOnly && q.screenshotDataUrl ? `<img class="draw-bg" src="${q.screenshotDataUrl}" alt="" />` : ''}
                  <img class="draw-ink" src="${r.imageDataUrl}" alt="手繪作品" />
                </div>`
              : `<div class="draw-missing">圖片未能下載</div>`;
            return `<figure class="draw-card">
              ${imgMarkup}
              <figcaption><span class="name-field" data-real="${escapeHtml(r.studentName)}" data-anon="${escapeHtml(alias)}">${escapeHtml(r.studentName)}</span><span class="time-sub">${escapeHtml(formatDateTime(r.submittedAt).slice(11, 16))}</span></figcaption>
            </figure>`;
          })
          .join('');
        return `${roundHeader}<div class="draw-grid">${cards || '<p class="muted">尚無手繪作答</p>'}</div>`;
      }

      if (q.question.type === 'wordcloud') {
        const freq = new Map<string, number>();
        for (const r of rd.responses) {
          const w = (r.text || '').trim();
          if (!w) continue;
          freq.set(w, (freq.get(w) || 0) + 1);
        }
        const sorted = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);
        const max = sorted[0]?.[1] || 1;
        const pills = sorted
          .map(([word, count]) => {
            const size = (13 + (count / max) * 18).toFixed(1);
            return `<span class="wc-tag" style="font-size:${size}px">${escapeHtml(word)}<sup>${count}</sup></span>`;
          })
          .join('');
        return `${roundHeader}<div class="wc-box">${pills || '<p class="muted">尚無文字雲輸入</p>'}</div>`;
      }

      // short_answer
      const cards = rd.responses
        .map((r) => {
          const alias = anonMap.get(r.studentId) || '同學';
          return `<div class="sa-card">
            <div class="sa-text">${escapeHtml(r.text || '')}</div>
            <div class="sa-meta"><span class="name-field" data-real="${escapeHtml(r.studentName)}" data-anon="${escapeHtml(alias)}">${escapeHtml(r.studentName)}</span><span>${escapeHtml(formatDateTime(r.submittedAt).slice(11, 16))}</span></div>
          </div>`;
        })
        .join('');
      return `${roundHeader}<div class="sa-grid">${cards || '<p class="muted">尚無簡答作答</p>'}</div>`;
    })
    .join('');

  return `<section class="card q-card">
    <div class="q-head">
      <div class="q-badges"><span class="q-num">第 ${q.order} 題</span><span class="q-type">${escapeHtml(typeTag)}</span><span class="q-stat">${totalUnique} 人作答</span></div>
      <div class="q-time">${escapeHtml(formatDateTime(q.startedAt))}</div>
    </div>
    <h3 class="q-title">${escapeHtml(q.question.title)}</h3>
    ${q.question.type !== 'pin' && q.question.type !== 'drawing' ? screenshotHtml : ''}
    ${roundsHtml || '<p class="muted">本題尚無作答紀錄</p>'}
    ${q.question.explanation ? `<div class="q-exp"><strong>講評參考：</strong>${escapeHtml(q.question.explanation)}</div>` : ''}
  </section>`;
}

function buildOfflineHtml(payload: ExportedSessionPayload): string {
  const anonMap = new Map<string, string>();
  payload.participants.forEach((p, idx) => {
    anonMap.set(p.id, `同學 #${idx + 1}`);
  });

  const totalAnswers = payload.questions.reduce(
    (sum, q) => sum + q.rounds.reduce((s, r) => s + r.responses.length, 0),
    0
  );

  const standingsRows = payload.standings
    .map((s) => {
      const alias = anonMap.get(s.studentId) || '同學';
      const badges = s.badges
        .map((b) => `<span class="badge-pill" title="${escapeHtml(b.detail)}">${escapeHtml(b.icon)} ${escapeHtml(b.label)}</span>`)
        .join('');
      return `<tr>
        <td><span class="name-field" data-real="${escapeHtml(s.studentName)}" data-anon="${escapeHtml(alias)}">${escapeHtml(s.studentName)}</span></td>
        <td class="num score-total">${s.totalScore}</td>
        <td class="num">${s.autoScore}</td>
        <td class="num">${s.badgeScore}</td>
        <td class="num ${s.bonusScore > 0 ? 'pos' : s.bonusScore < 0 ? 'neg' : ''}">${s.bonusScore > 0 ? '+' + s.bonusScore : s.bonusScore}</td>
        <td>${badges || '<span class="muted">—</span>'}</td>
        <td class="num">${s.answeredCount}</td>
        <td class="num">${s.gradedCount > 0 ? `${s.correctCount}/${s.gradedCount}` : '—'}</td>
        <td class="num">${s.danmakuCount}</td>
      </tr>`;
    })
    .join('');

  const questionsHtml = payload.questions.map((q) => renderQuestionHtml(q, anonMap)).join('');

  const danmakuHtml = payload.messages
    .map((m) => {
      const alias = anonMap.get(m.studentId) || '同學';
      const displayReal = m.anonymous ? `${m.studentName}（當時匿名）` : m.studentName;
      return `<div class="dm-row">
        <span class="dm-time">${escapeHtml(formatDateTime(m.createdAt).slice(11, 19))}</span>
        <span class="dm-name name-field" data-real="${escapeHtml(displayReal)}" data-anon="${escapeHtml(alias)}">${escapeHtml(displayReal)}</span>
        <span class="dm-text">${escapeHtml(m.content)}</span>
      </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>SOIL Class 課堂精華回顧｜${escapeHtml(payload.session.title)}</title>
<style>
  :root {
    --bg: #faf9f5; --card: #ffffff; --ink: #1d2620; --muted: #5d6b62;
    --primary: #0e6135; --accent: #7cb33b; --line: #e2e7df; --soft: #eef4ec;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Microsoft JhengHei", "PingFang TC", system-ui, sans-serif; background: var(--bg); color: var(--ink); line-height: 1.6; }
  .topbar { position: sticky; top: 0; z-index: 20; background: rgba(250,249,245,.94); backdrop-filter: blur(10px); border-bottom: 1px solid var(--line); padding: 12px 24px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
  .brand { font-weight: 800; color: var(--primary); font-size: 16px; display: flex; align-items: center; gap: 8px; }
  .brand small { font-weight: 600; color: var(--muted); font-size: 12px; }
  .actions { display: flex; gap: 8px; }
  .btn { border: 1px solid var(--line); background: var(--card); color: var(--ink); border-radius: 999px; padding: 7px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
  .btn.active { background: var(--primary); color: #fff; border-color: var(--primary); }
  .wrap { max-width: 1080px; margin: 24px auto 64px; padding: 0 20px; display: flex; flex-direction: column; gap: 22px; }
  .hero { background: linear-gradient(135deg, #0e6135, #187946); color: #fff; border-radius: 20px; padding: 26px 28px; }
  .hero h1 { margin: 0 0 6px; font-size: 24px; }
  .hero-meta { font-size: 13px; opacity: .9; display: flex; flex-wrap: wrap; gap: 16px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-top: 18px; }
  .kpi { background: rgba(255,255,255,.14); border-radius: 14px; padding: 12px 14px; }
  .kpi .k { font-size: 12px; opacity: .88; }
  .kpi .v { font-size: 24px; font-weight: 800; margin-top: 2px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 22px 24px; box-shadow: 0 2px 10px rgba(14,97,53,.04); }
  h2 { margin: 0 0 14px; font-size: 18px; color: var(--primary); display: flex; align-items: center; gap: 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 9px 10px; border-bottom: 1px solid var(--line); text-align: left; }
  th { background: var(--soft); color: var(--primary); font-weight: 700; }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  .score-total { font-weight: 800; color: var(--primary); font-size: 15px; }
  .pos { color: #15803d; font-weight: 700; }
  .neg { color: #b91c1c; font-weight: 700; }
  .badge-pill { display: inline-block; background: var(--soft); color: var(--primary); border-radius: 999px; padding: 2px 8px; font-size: 12px; font-weight: 600; margin: 2px 4px 2px 0; }
  .muted { color: var(--muted); font-size: 13px; }
  .q-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
  .q-badges { display: flex; gap: 6px; align-items: center; }
  .q-num { background: var(--primary); color: #fff; border-radius: 999px; padding: 2px 10px; font-size: 12px; font-weight: 700; }
  .q-type { background: var(--soft); color: var(--primary); border-radius: 999px; padding: 2px 10px; font-size: 12px; font-weight: 700; }
  .q-stat, .q-time { font-size: 12px; color: var(--muted); }
  .q-title { margin: 4px 0 14px; font-size: 17px; }
  .slide-wrap { margin-bottom: 14px; }
  .slide-img { max-width: 100%; max-height: 360px; border-radius: 12px; border: 1px solid var(--line); cursor: zoom-in; display: block; }
  .round-badge { display: inline-block; font-size: 12px; font-weight: 700; color: var(--primary); background: var(--soft); padding: 2px 10px; border-radius: 999px; margin: 12px 0 8px; }
  .bars { display: flex; flex-direction: column; gap: 8px; }
  .bar-row { display: grid; grid-template-columns: minmax(120px, 240px) 1fr 96px; align-items: center; gap: 10px; font-size: 13px; }
  .bar-label { display: flex; align-items: center; gap: 6px; }
  .opt-code { display: inline-flex; width: 22px; height: 22px; border-radius: 999px; background: var(--soft); color: var(--primary); align-items: center; justify-content: center; font-weight: 700; font-size: 12px; flex-shrink: 0; }
  .bar-row.is-correct .opt-code { background: var(--primary); color: #fff; }
  .correct-pill { font-size: 11px; background: #dcfce7; color: #166534; padding: 1px 6px; border-radius: 999px; font-weight: 700; }
  .bar-track { height: 12px; background: #edf1eb; border-radius: 999px; overflow: hidden; }
  .bar-fill { height: 100%; background: #82a78f; border-radius: 999px; }
  .bar-row.is-correct .bar-fill { background: var(--primary); }
  .bar-num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
  .pin-stage { position: relative; display: inline-block; max-width: 100%; border-radius: 12px; overflow: hidden; border: 1px solid var(--line); }
  .pin-stage img { display: block; max-width: 100%; max-height: 460px; }
  .pin-dot { position: absolute; width: 14px; height: 14px; border-radius: 50%; background: #e11d48; border: 2px solid #fff; transform: translate(-50%, -50%); box-shadow: 0 2px 6px rgba(0,0,0,.35); }
  .pin-tag { position: absolute; left: 16px; top: -6px; background: rgba(14,97,53,.88); color: #fff; font-size: 11px; padding: 1px 6px; border-radius: 6px; white-space: nowrap; }
  .draw-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
  .draw-card { margin: 0; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: #fff; }
  .draw-canvas-box { position: relative; aspect-ratio: 16 / 9; background: #f3f5f1; cursor: zoom-in; overflow: hidden; }
  .draw-canvas-box img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  .draw-missing { aspect-ratio: 16/9; display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 12px; background: #f3f5f1; }
  .draw-card figcaption { padding: 7px 10px; font-size: 12px; font-weight: 600; display: flex; justify-content: space-between; border-top: 1px solid var(--line); }
  .time-sub { color: var(--muted); font-weight: 400; }
  .wc-box { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: baseline; padding: 10px 6px; }
  .wc-tag { color: var(--primary); font-weight: 700; background: var(--soft); padding: 3px 10px; border-radius: 999px; }
  .wc-tag sup { font-size: 11px; margin-left: 3px; color: var(--muted); }
  .sa-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px; }
  .sa-card { border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; background: #fcfcfa; display: flex; flex-direction: column; justify-content: space-between; gap: 8px; }
  .sa-text { font-size: 14px; white-space: pre-wrap; word-break: break-word; }
  .sa-meta { font-size: 12px; color: var(--muted); display: flex; justify-content: space-between; }
  .q-exp { margin-top: 12px; padding: 10px 14px; background: var(--soft); border-radius: 10px; font-size: 13px; color: #1f3c2b; }
  .dm-list { display: flex; flex-direction: column; gap: 6px; max-height: 460px; overflow-y: auto; }
  .dm-row { display: grid; grid-template-columns: 72px 140px 1fr; gap: 10px; font-size: 13px; padding: 6px 10px; border-radius: 8px; background: #f8faf7; }
  .dm-time { color: var(--muted); font-variant-numeric: tabular-nums; }
  .dm-name { font-weight: 700; color: var(--primary); }
  .tr-list { display: flex; flex-direction: column; gap: 8px; }
  .tr-row { padding: 10px 12px; border-radius: 10px; background: #f8faf7; border-left: 3px solid #7cb33b; font-size: 14px; line-height: 1.65; }
  .tr-q { padding: 8px 12px; border-radius: 10px; background: #eef6ee; border-left: 3px solid var(--primary); font-size: 13px; font-weight: 700; color: var(--primary); }
  .tr-trans { margin-top: 4px; font-size: 13px; color: var(--muted); }
  .lightbox { position: fixed; inset: 0; z-index: 99; background: rgba(10,20,14,.85); display: none; align-items: center; justify-content: center; padding: 24px; cursor: zoom-out; }
  .lightbox.open { display: flex; }
  .lightbox-inner { position: relative; max-width: 92vw; max-height: 88vh; aspect-ratio: 16/9; width: min(92vw, 1120px); background: #fff; border-radius: 12px; overflow: hidden; }
  .lightbox-inner img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  @media print {
    .topbar, .lightbox { display: none !important; }
    .card { break-inside: avoid; box-shadow: none; }
    .dm-list { max-height: none; overflow: visible; }
  }
</style>
</head>
<body>
<header class="topbar">
  <div class="brand">SOIL Class 加分版 <small>離線課堂精華回顧（所有截圖與手繪已內嵌）</small></div>
  <div class="actions">
    <button type="button" id="anonBtn" class="btn">👁️ 匿名展示模式：關</button>
    <button type="button" class="btn" onclick="window.print()">🖨️ 列印 / 另存 PDF</button>
  </div>
</header>

<main class="wrap">
  <section class="hero">
    <h1>${escapeHtml(payload.session.title)}</h1>
    <div class="hero-meta">
      <span>課堂代碼：${escapeHtml(payload.session.code)}</span>
      <span>開始：${escapeHtml(formatDateTime(payload.session.createdAt))}</span>
      <span>結束：${escapeHtml(formatDateTime(payload.session.endedAt || new Date().toISOString()))}</span>
    </div>
    <div class="kpi-grid">
      <div class="kpi"><div class="k">參與學生</div><div class="v">${payload.participants.length} 人</div></div>
      <div class="kpi"><div class="k">互動題數</div><div class="v">${payload.questions.length} 題</div></div>
      <div class="kpi"><div class="k">總作答筆數</div><div class="v">${totalAnswers} 筆</div></div>
      <div class="kpi"><div class="k">課堂彈幕</div><div class="v">${payload.messages.length} 則</div></div>
      ${
        (payload.transcripts?.length || 0) > 0
          ? `<div class="kpi"><div class="k">口述逐字稿</div><div class="v">${payload.transcripts!.length} 段</div></div>`
          : ''
      }
    </div>
  </section>

  <section class="card">
    <h2>✨ 課堂參與積分與獎章一覽</h2>
    ${
      payload.standings.length > 0
        ? `<div style="overflow-x:auto"><table>
            <thead><tr>
              <th>姓名</th><th class="num">總分</th><th class="num">自動分</th>
              <th class="num">獎章分</th><th class="num">老師加分</th><th>獎章</th>
              <th class="num">作答題數</th><th class="num">答對</th><th class="num">彈幕</th>
            </tr></thead>
            <tbody>${standingsRows}</tbody>
          </table></div>`
        : '<p class="muted">本堂課尚無學生計分資料</p>'
    }
  </section>

  ${questionsHtml || '<section class="card"><p class="muted">本堂課尚未派發互動題目</p></section>'}

  <section class="card">
    <h2>💬 課堂彈幕紀錄（共 ${payload.messages.length} 則）</h2>
    <div class="dm-list">${danmakuHtml || '<p class="muted">本堂課無彈幕紀錄</p>'}</div>
  </section>

  ${
    (payload.transcripts?.length || 0) > 0
      ? `<section class="card">
          <h2>🎙️ 課堂教學歷程（老師口述逐字稿與出題時間軸・共 ${payload.transcripts!.length} 段）</h2>
          <div class="tr-list">
            ${buildTeachingTimeline(payload)
              .map((item) => {
                const t = escapeHtml(formatTimeOnly(item.timeIso));
                if (item.kind === 'question') {
                  return `<div class="tr-q"><span class="dm-time">[${t}]</span> 📌 派發第 ${item.question.order} 題【${escapeHtml(questionTypeLabel(item.question.question))}】：${escapeHtml(item.question.question.title)}</div>`;
                }
                const seg = item.segment;
                return `<div class="tr-row">
                  <div><span class="dm-time">[${t}]</span> ${escapeHtml(seg.text)}</div>
                  ${
                    seg.translatedText
                      ? `<div class="tr-trans">${escapeHtml(captionLanguageLabel(seg.language))}譯文：${escapeHtml(seg.translatedText)}</div>`
                      : ''
                  }
                </div>`;
              })
              .join('')}
          </div>
        </section>`
      : ''
  }
</main>

<div class="lightbox" id="lightbox"><div class="lightbox-inner" id="lightboxInner"></div></div>

<script>
(function(){
  var anon = false;
  var btn = document.getElementById('anonBtn');
  btn.addEventListener('click', function(){
    anon = !anon;
    btn.classList.toggle('active', anon);
    btn.textContent = anon ? '👁️ 匿名展示模式：開' : '👁️ 匿名展示模式：關';
    document.querySelectorAll('.name-field, .pin-tag').forEach(function(el){
      el.textContent = anon ? el.getAttribute('data-anon') : el.getAttribute('data-real');
    });
  });

  var lb = document.getElementById('lightbox');
  var inner = document.getElementById('lightboxInner');
  lb.addEventListener('click', function(){ lb.classList.remove('open'); inner.innerHTML = ''; });

  document.querySelectorAll('.zoomable').forEach(function(img){
    img.addEventListener('click', function(){
      inner.innerHTML = '<img src="' + img.getAttribute('src') + '" alt="" />';
      lb.classList.add('open');
    });
  });

  document.querySelectorAll('.zoomable-draw').forEach(function(box){
    box.addEventListener('click', function(){
      var bg = box.getAttribute('data-bg');
      var ink = box.getAttribute('data-ink');
      var inkOnly = box.getAttribute('data-ink-only') === '1';
      inner.innerHTML = (inkOnly && bg ? '<img src="' + bg + '" alt="" />' : '') + '<img src="' + ink + '" alt="" />';
      lb.classList.add('open');
    });
  });
})();
</script>
</body>
</html>`;
}

export async function exportSessionToFiles(
  payload: ExportedSessionPayload,
  baseDir: string
): Promise<{
  folderPath: string;
  xlsxPath: string;
  htmlPath: string;
  transcriptPath?: string;
  transcriptCount: number;
  imageFailures: number;
}> {
  const imageFailures = await hydrateImages(payload);

  const folderName = `${formatFolderTimestamp(payload.session.createdAt)}_${sanitizeFilename(payload.session.title)}`;
  const folderPath = path.join(baseDir, folderName);
  fs.mkdirSync(folderPath, { recursive: true });

  const xlsxPath = path.join(folderPath, '互動與成績明細.xlsx');
  const htmlPath = path.join(folderPath, '課堂精華回顧.html');
  const transcripts = payload.transcripts || [];
  let transcriptPath: string | undefined;

  await buildExcelFile(payload, xlsxPath);
  const htmlContent = buildOfflineHtml(payload);
  fs.writeFileSync(htmlPath, htmlContent, 'utf-8');

  if (transcripts.length > 0) {
    transcriptPath = path.join(folderPath, '課堂逐字稿.md');
    fs.writeFileSync(transcriptPath, buildTranscriptMarkdown(payload), 'utf-8');
  }

  const xlsxStat = fs.statSync(xlsxPath);
  const htmlStat = fs.statSync(htmlPath);
  if (xlsxStat.size <= 0 || htmlStat.size <= 0) {
    throw new Error('匯出檔案驗證失敗，請確認磁碟空間與權限。');
  }

  return {
    folderPath,
    xlsxPath,
    htmlPath,
    transcriptPath,
    transcriptCount: transcripts.length,
    imageFailures,
  };
}
