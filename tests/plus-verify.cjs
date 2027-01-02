const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ExcelJS = require('exceljs');

const { computeSessionStandings } = require('../dist-electron/src/shared/scoring.js');
const { exportSessionToFiles } = require('../dist-electron/electron/reportExporter.js');

// 1x1 tiny PNG & JPEG data URLs for offline HTML embedding test
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function main() {
  // 1. Validate class-setup.json bundle
  const setupBundle = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'dist-electron', 'class-setup.json'), 'utf8')
  );
  for (const key of ['sql', 'upgrade', 'plusUpgrade', 'source']) {
    assert.ok(typeof setupBundle[key] === 'string' && setupBundle[key].length > 100, `Missing ${key}`);
  }
  for (const token of [
    'soil_messages',
    'soil_points',
    'soil_compute_standings',
    'soil_export',
    'soil_list_classes',
    'soil_purge',
    'set_correct',
    'drop function if exists public.soil_view(uuid, uuid)',
  ]) {
    assert.ok(setupBundle.plusUpgrade.includes(token), `plusUpgrade missing ${token}`);
  }
  for (const op of ['danmaku', 'export', 'purge', 'list_classes']) {
    assert.ok(setupBundle.source.includes(`'${op}'`), `Edge Function missing op ${op}`);
  }

  // 2. Validate scoring & badges engine
  const participants = [
    { id: 's1', name: '王小明', connected: true, focused: true, joinedAt: '2026-12-15T10:00:00Z' },
    { id: 's2', name: '林佳穎', connected: false, focused: false, joinedAt: '2026-12-15T10:00:05Z' },
    { id: 's3', name: '陳柏翰', connected: true, focused: true, joinedAt: '2026-12-15T10:00:10Z' },
    { id: 's4', name: '張雅婷', connected: true, focused: true, joinedAt: '2026-12-15T10:00:15Z' },
  ];

  const questions = [
    {
      id: 'q1',
      question: {
        id: 'q1',
        type: 'mcq',
        title: '地下水上升會降低有效應力？',
        isTrueFalse: true,
        options: ['是（正確）', '否（錯誤）'],
        correctIndices: [0],
      },
    },
    {
      id: 'q2',
      question: {
        id: 'q2',
        type: 'mcq',
        title: '哪個屬於凝聚性土壤？',
        options: ['礫石', '粗砂', '黏土', '粉砂'],
        correctIndices: [2],
      },
    },
    {
      id: 'q3',
      question: {
        id: 'q3',
        type: 'mcq',
        title: '液化最常發生於哪類土壤？',
        options: ['飽和疏鬆砂土', '堅硬花崗岩', '乾黏土'],
        correctIndices: [0],
      },
    },
  ];

  // s1 answers all 3 first & all correct -> auto: 3*10 + 3*5 + 3*5 = 60, + danmaku 12 msgs capped at 20 -> 80
  // badges for s1: perfect(15) + quick(15) + accurate(15) + vocal(15) = 60
  // teacher bonus for s1: +5 -> total = 145
  const answers = [
    { questionId: 'q1', roundNumber: 1, studentId: 's1', submittedAt: '2026-12-15T10:01:01Z', selectedIndices: [0] },
    { questionId: 'q1', roundNumber: 1, studentId: 's2', submittedAt: '2026-12-15T10:01:02Z', selectedIndices: [0] },
    { questionId: 'q1', roundNumber: 1, studentId: 's3', submittedAt: '2026-12-15T10:01:03Z', selectedIndices: [1] },
    { questionId: 'q1', roundNumber: 1, studentId: 's4', submittedAt: '2026-12-15T10:01:04Z', selectedIndices: [0] },

    { questionId: 'q2', roundNumber: 1, studentId: 's1', submittedAt: '2026-12-15T10:05:01Z', selectedIndices: [2] },
    { questionId: 'q2', roundNumber: 1, studentId: 's2', submittedAt: '2026-12-15T10:05:02Z', selectedIndices: [2] },
    { questionId: 'q2', roundNumber: 1, studentId: 's3', submittedAt: '2026-12-15T10:05:03Z', selectedIndices: [1] },

    { questionId: 'q3', roundNumber: 1, studentId: 's1', submittedAt: '2026-12-15T10:10:01Z', selectedIndices: [0] },
    { questionId: 'q3', roundNumber: 1, studentId: 's3', submittedAt: '2026-12-15T10:10:02Z', selectedIndices: [0] },
  ];

  const messages = Array.from({ length: 12 }, (_, i) => ({
    id: `m-${i}`,
    studentId: 's1',
    studentName: '王小明',
    content: `彈幕測試 ${i + 1}`,
    anonymous: i % 2 === 0,
    createdAt: `2026-12-15T10:02:${String(i * 4).padStart(2, '0')}Z`,
  }));

  const teacherPoints = [
    { id: 'tp1', studentId: 's1', studentName: '王小明', points: 5, reason: '主動回答', createdAt: '2026-12-15T10:12:00Z' },
    { id: 'tp2', studentId: 's4', studentName: '張雅婷', points: 2, reason: '抽籤加分', createdAt: '2026-12-15T10:13:00Z' },
  ];

  const standings = computeSessionStandings({
    participants,
    questions,
    answers,
    messages,
    teacherPoints,
  });

  const s1 = standings.find((r) => r.studentId === 's1');
  assert.equal(s1.autoScore, 80, 's1 autoScore should cap danmaku at 20 -> 80');
  assert.equal(s1.badges.length, 4, 's1 should earn all 4 badges');
  assert.equal(s1.badgeScore, 60);
  assert.equal(s1.bonusScore, 5);
  assert.equal(s1.totalScore, 145);
  assert.equal(s1.rank, 1);

  // s4 answered q1 as 4th person -> NOT in top 3 quick
  const s4 = standings.find((r) => r.studentId === 's4');
  assert.equal(s4.quickCount, 0, '4th submission must not receive quick bonus');
  assert.equal(s4.autoScore, 15, '10 participation + 5 correct');
  assert.equal(s4.totalScore, 17, '15 auto + 2 teacher bonus');

  // 3. Validate dual export (.xlsx + offline .html)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'soil-plus-export-'));
  try {
    const payload = {
      session: {
        id: '11111111-1111-4111-8111-111111111111',
        title: '土壤力學加分版驗證',
        code: '4821',
        roster: ['王小明', '林佳穎', '缺席同學'],
        createdAt: '2026-12-15T10:00:00Z',
        endedAt: '2026-12-15T10:50:00Z',
      },
      participants,
      questions: [
        {
          id: 'q1',
          order: 1,
          question: questions[0].question,
          startedAt: '2026-12-15T10:01:00Z',
          screenshotDataUrl: TINY_PNG,
          rounds: [
            {
              roundNumber: 1,
              responses: [
                { id: 'a1', studentId: 's1', studentName: '王小明', submittedAt: '2026-12-15T10:01:01Z', selectedIndices: [0] },
                { id: 'a2', studentId: 's3', studentName: '陳柏翰', submittedAt: '2026-12-15T10:01:03Z', selectedIndices: [1] },
              ],
            },
          ],
        },
        {
          id: 'q-draw',
          order: 2,
          question: { id: 'q-draw', type: 'drawing', title: '請在圖上圈出滑動面' },
          startedAt: '2026-12-15T10:20:00Z',
          screenshotDataUrl: TINY_PNG,
          rounds: [
            {
              roundNumber: 1,
              responses: [
                { id: 'd1', studentId: 's1', studentName: '王小明', submittedAt: '2026-12-15T10:20:30Z', imageDataUrl: TINY_PNG, inkOnly: true },
              ],
            },
          ],
        },
        {
          id: 'q-pin',
          order: 3,
          question: { id: 'q-pin', type: 'pin', title: '請點選安全係數最低位置' },
          startedAt: '2026-12-15T10:25:00Z',
          screenshotDataUrl: TINY_PNG,
          rounds: [
            {
              roundNumber: 1,
              responses: [
                { id: 'p1', studentId: 's2', studentName: '林佳穎', submittedAt: '2026-12-15T10:25:15Z', x: 0.42, y: 0.65 },
              ],
            },
          ],
        },
      ],
      messages,
      teacherPoints,
      standings,
    };

    const exported = await exportSessionToFiles(payload, tmpDir);
    assert.equal(exported.imageFailures, 0);
    assert.ok(fs.existsSync(exported.xlsxPath), 'xlsx missing');
    assert.ok(fs.existsSync(exported.htmlPath), 'html missing');

    // Re-read workbook with ExcelJS
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(exported.xlsxPath);
    const sheetNames = wb.worksheets.map((w) => w.name);
    assert.deepEqual(sheetNames, [
      '總覽',
      '參與者成績',
      '老師加分明細',
      '題目統計',
      '作答明細',
      '課堂彈幕',
    ]);

    const memberSheet = wb.getWorksheet('參與者成績');
    const attendanceList = [];
    memberSheet.eachRow((row, idx) => {
      if (idx > 1) attendanceList.push(`${row.getCell(1).value}:${row.getCell(2).value}`);
    });
    assert.ok(attendanceList.includes('王小明:出席'));
    assert.ok(attendanceList.includes('缺席同學:未到'));
    assert.ok(attendanceList.includes('陳柏翰:不在名單'));

    // Check offline HTML content
    const html = fs.readFileSync(exported.htmlPath, 'utf8');
    assert.ok(html.includes('匿名展示模式'), 'HTML missing anonymous toggle');
    assert.ok(html.includes(TINY_PNG), 'HTML missing embedded Base64 image');
    assert.ok(html.includes('left:42.00%;top:65.00%'), 'HTML missing pin coordinate');
    assert.ok(html.includes('彈幕測試 1'), 'HTML missing danmaku timeline');

    console.log('PLUS_VERIFY_PASS', {
      s1Score: s1.totalScore,
      sheets: sheetNames.length,
      xlsxBytes: fs.statSync(exported.xlsxPath).size,
      htmlBytes: fs.statSync(exported.htmlPath).size,
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
