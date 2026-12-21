// Run after build with node_modules\.bin\electron.cmd tests/plus-batch.cjs
const { app, BrowserWindow, dialog, globalShortcut } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const dir = path.resolve('outputs', 'batch-qa-' + Date.now());
fs.mkdirSync(dir, { recursive: true });
app.setPath('userData', dir);
app.disableHardwareAcceleration();
globalShortcut.register = () => true;
dialog.showMessageBoxSync = () => 1;
dialog.showErrorBox = (_, error) => fail(error);
app.on('browser-window-created', (_, win) => {
  for (const method of ['show', 'focus', 'restore', 'minimize']) win[method] = () => {};
});

const api = 'https://abcdefghijklmnopqrst.supabase.co';
const profile = api + '\n' + 'a'.repeat(64);
const people = Array.from({length: 41}, (_, i) => ({id: 's'+i, name: '同學'+i, connected: true}));
let mode = 'normal';
const records = [], calls = [];
global.fetch = async (url, opts) => {
  if (!url.startsWith(api + '/')) return new Response('', {status: 503});
  const op = url.split('/').pop();
  if (op === 'stop') return Response.json({ended: true});
  const p = JSON.parse(opts.body);
  if (op.startsWith('award')) {
    calls.push(op);
    if (p.items && ['partial', 'limit', 'failed', 'legacy'].includes(mode)) {
      return Response.json({error: '請確認課堂代碼、姓名或作答內容。'}, {status: 400});
    }
    if (mode === 'failed' || (mode === 'partial' && p.studentId === 's1')) {
      return Response.json({error: 'offline'}, {status: 503});
    }
    for (const {studentId, points, reason} of p.items || [p]) {
      if (mode === 'skipped' && studentId === 's1') continue;
      records.push({id: String(records.length), studentId, points, reason});
    }
    if (mode === 'lost') throw Error('response lost after commit');
  }
  const mcq = mode === 'normal';
  const participants = people.slice(0, mode === 'limit' ? 41 : 2);
  return Response.json({
    sessionId: p.room, courseName: 'QA', participants, roster: [], revision: 7,
    danmakuEnabled: false, danmakuAnonymous: true, leaderboard: [], teacherPoints: records,
    activeQuestion: {
      question: {id: mode, title: mode, type: mcq ? 'mcq' : 'wordcloud', options: ['甲','乙']},
      roundNumber: 1, status: 'closed'
    },
    answers: participants.map(s => ({
      studentId: s.id, studentName: s.name, ...(mcq ? {selectedIndices: [0]} : {text: 'SOIL'})
    }))
  });
};
require('../dist-electron/electron/main');
const log = text => fs.appendFileSync(path.join(dir, 'results.log'), text + '\n');
function fail(e) {
  log(e.stack || String(e));
  app.exit(1);
}
async function run() {
  await app.whenReady();
  const win = BrowserWindow.getAllWindows()[0];
  await new Promise(resolve => win.webContents.once('did-finish-load', resolve));
  const config = {profile, className: 'QA', roster: [], displayId: 0};
  await win.webContents.executeJavaScript('soilAPI.startSession('+JSON.stringify(config)+')');
  await delay(2600);
  const view = BrowserWindow.getAllWindows().find(w => w !== win).webContents;
  const body = () => view.executeJavaScript('document.body.innerText');
  async function click(label) {
    const clicked = await view.executeJavaScript(`((label) => {
      const b = [...document.querySelectorAll('button')].find(el =>
        el.getBoundingClientRect().width && !el.disabled &&
        (el.title.includes(label) || el.innerText.trim() === label));
      if (!b) return false;
      b.click();
      return true;
    })(${JSON.stringify(label)})`);
    assert.ok(clicked, mode + ' ' + label + ' ' + await body());
    await delay(350);
  }
  // Each case uses a new question. Existing identical awards must not count again.
  for (const [name, expected, writes, singles] of [
    ['normal', '已確認 2/2 人各 +1 分', 2, 0],
    ['partial', '已確認 1/2 人各 +1 分，1 人未確認', 1, 2],
    ['failed', '已確認 0/2 人各 +1 分，2 人未確認', 0, 2],
    ['legacy', '已確認 2/2 人各 +1 分', 2, 2],
    ['skipped', '已確認 1/2 人各 +1 分，1 人未確認', 1, 0],
    ['lost', '已確認 0/2 人各 +1 分，2 人未確認', 2, 0],
    ['limit', '已確認 40/41 人各 +1 分，1 人未送出', 40, 40],
  ]) {
    mode = name;
    calls.length = 0;
    const before = records.length;
    await delay(2100);
    await click('點擊展開');
    await click(mode === 'normal' ? '查看選擇' : '查看輸入');
    await click('+1');
    for (let i = 0; i < 50 && !(await body()).includes('已確認'); i++) await delay(100);
    await delay(300);
    const text = await body();
    fs.writeFileSync(path.join(dir, mode + '.png'), (await view.capturePage()).toPNG());
    log(mode + ' ' + text.split('\n').find(s => s.includes('已確認')) + ' writes=' +
      (records.length-before) + ' requests=' + calls.length);
    assert.ok(text.includes(expected), text);
    assert.doesNotMatch(text, /已全員/);
    assert.equal(await view.executeJavaScript(
      '[...document.querySelectorAll("button")].some(b => b.innerText.trim() === "+1")'
    ), false);
    assert.deepEqual(calls, ['award_points_batch', ...Array(singles).fill('award_points')]);
    assert.deepEqual(records.slice(before).map(r => [r.studentId, r.points]),
      people.slice(0, writes).map(s => [s.id, 1]));
  }
  await win.webContents.executeJavaScript('soilAPI.stopSession()');
  assert.equal(await win.webContents.executeJavaScript('soilAPI.canResume()'), false);
  log('PASS');
  app.exit(0);
}
setTimeout(() => fail(Error('timeout')), 65000);
run().catch(fail);
