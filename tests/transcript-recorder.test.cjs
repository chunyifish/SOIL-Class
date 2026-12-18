const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ExcelJS = require('exceljs');
const {
  TranscriptRecorder,
  encodePcm16ToWav,
  computePcmRms,
} = require('../dist-electron/electron/transcriptRecorder');
const { exportSessionToFiles } = require('../dist-electron/electron/reportExporter');

function makePcmChunk(ms, amplitude) {
  const samples = Math.floor(16 * ms);
  const buf = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) {
    const val = Math.round(Math.sin((i / 16) * Math.PI * 2) * amplitude * 32767);
    buf.writeInt16LE(val, i * 2);
  }
  return buf;
}

async function run() {
  // 1. WAV encoding & RMS detection
  const silent = makePcmChunk(100, 0);
  const speech = makePcmChunk(100, 0.25);
  assert.equal(computePcmRms(silent), 0);
  assert.ok(computePcmRms(speech) > 0.1);

  const wav = encodePcm16ToWav(speech);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.readUInt32LE(24), 16000);
  assert.equal(wav.length, 44 + speech.length);

  // 2. TranscriptRecorder silence skip, pause split, retry, live merge, and flush
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'soil-transcript-test-'));
  try {
    const calls = [];
    let failOnce = true;
    const statuses = [];

    const recorder = new TranscriptRecorder(
      (s) => statuses.push(s),
      {
        dataDir: tmpDir,
        targetChunkMs: 600,
        maxChunkMs: 1200,
        pauseSplitSilenceMs: 200,
        earlyPauseMs: 500,
        earlyPauseSilenceMs: 400,
        minVoicedMs: 200,
        transcribeFn: async (params) => {
          calls.push(params);
          if (failOnce) {
            failOnce = false;
            throw new Error('temporary network blip');
          }
          if (calls.length === 2) return '今天我們介紹可視化與可識化的差別。';
          return '下課前記得把重點整理成一張心智圖。';
        },
      }
    );

    recorder.resetForSession('room-001', 'SOIL 教學心法');
    const bad = recorder.startSilent({ apiKey: '' });
    assert.equal(bad.ok, false);

    const ok = recorder.startSilent({ apiKey: 'AIza-demo', terms: 'SOIL Class, 可視化與可識化' });
    assert.equal(ok.ok, true);

    // Pure silence should NOT trigger any API calls
    for (let i = 0; i < 10; i++) recorder.pushPcm(silent);
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(calls.length, 0);

    // Push 500ms speech + 300ms silence -> triggers chunk 1 (fails once, retries and succeeds)
    for (let i = 0; i < 5; i++) recorder.pushPcm(speech);
    for (let i = 0; i < 3; i++) recorder.pushPcm(silent);
    await new Promise((r) => setTimeout(r, 1750));
    assert.equal(calls.length, 2);
    assert.equal(calls[0].terms, 'SOIL Class, 可視化與可識化');
    assert.equal(recorder.getSegments().length, 1);

    // Append a live caption bilingual segment into the same timeline
    recorder.appendLiveSegment({
      startedAt: new Date(Date.now() + 1000).toISOString(),
      endedAt: new Date(Date.now() + 2000).toISOString(),
      language: 'en',
      sourceText: '請大家用手機回答這題。',
      targetText: 'Please answer this question on your phone.',
    });

    // Push short tail speech (300ms) and flush on class end
    for (let i = 0; i < 3; i++) recorder.pushPcm(speech);
    const allSegments = await recorder.flushAndStop(5000);
    assert.equal(allSegments.length, 3);
    assert.match(calls[calls.length - 1].recentContext, /可視化與可識化|請大家/);

    // Verify local backup file exists
    const backupPath = path.join(tmpDir, 'last-transcript.json');
    assert.ok(fs.existsSync(backupPath));
    const recovered = new TranscriptRecorder(() => {}, { dataDir: tmpDir });
    recovered.resetForSession('different-room', 'QA');
    recovered.restoreBackup();
    assert.deepEqual(recovered.getSegments(), []);
    recovered.resetForSession('room-001', 'QA');
    recovered.restoreBackup();
    assert.deepEqual(recovered.getSegments(), allSegments);

    // 3. Export with transcripts -> .xlsx (7 sheets), .html (timeline), .md (interleaved)
    const exportDir = path.join(tmpDir, 'exports');
    const qStartTime = allSegments[0].endedAt;
    const exported = await exportSessionToFiles(
      {
        session: {
          id: 'room-001',
          title: 'SOIL 教學心法',
          code: '7516',
          roster: ['王小明'],
          createdAt: allSegments[0].startedAt,
          endedAt: new Date().toISOString(),
        },
        participants: [
          { id: 's1', name: '王小明', connected: true, joinedAt: allSegments[0].startedAt },
        ],
        questions: [
          {
            id: 'q1',
            order: 1,
            question: { id: 'q1', type: 'short_answer', title: '請寫出一個可視化重點' },
            startedAt: qStartTime,
            rounds: [{ roundNumber: 1, responses: [] }],
          },
        ],
        messages: [],
        teacherPoints: [],
        standings: [],
        transcripts: allSegments,
      },
      exportDir
    );

    assert.ok(exported.transcriptPath && fs.existsSync(exported.transcriptPath));
    assert.equal(exported.transcriptCount, 3);

    const md = fs.readFileSync(exported.transcriptPath, 'utf-8');
    assert.match(md, /今天我們介紹可視化與可識化的差別/);
    assert.match(md, /派發第 1 題【簡答】/);
    assert.match(md, /Please answer this question on your phone\./);
    assert.match(md, /下課前記得把重點整理成一張心智圖/);

    const html = fs.readFileSync(exported.htmlPath, 'utf-8');
    assert.match(html, /課堂教學歷程/);
    assert.match(html, /今天我們介紹可視化與可識化的差別/);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(exported.xlsxPath);
    assert.equal(wb.worksheets.length, 7);
    assert.equal(wb.worksheets[6].name, '課堂逐字稿');

    console.log('TRANSCRIPT_RECORDER_TEST_PASS', {
      segments: allSegments.length,
      sheets: wb.worksheets.length,
      mdBytes: Buffer.byteLength(md),
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
