const { app, BrowserWindow, dialog, globalShortcut } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const phase = process.argv[2];
const dir = path.resolve('outputs', 'recovery-qa-' + process.argv[3]);
fs.mkdirSync(dir, { recursive: true });
app.setPath('userData', dir);
app.disableHardwareAcceleration();
globalShortcut.register = () => true;
let choice = 0, prompts = 0, reads = 0;
dialog.showMessageBoxSync = opts => {
  assert.equal(opts.cancelId, 0);
  prompts++;
  return choice;
};
dialog.showErrorBox = (_, error) => { console.error(error); app.exit(1); };
app.on('browser-window-created', (_, win) => {
  for (const method of ['show', 'focus', 'restore', 'minimize']) win[method] = () => {};
});
const profile = 'https://abcdefghijklmnopqrst.supabase.co\n' + 'a'.repeat(64);
const state = path.join(dir, 'fake-cloud.json');
const people = Array.from({length:30}, (_,i) => ({id:String(i), name:'QA'+i, connected:true}));
global.fetch = async (url, opts) => {
  if (!url.startsWith(profile.split('\n')[0])) return new Response('', {status:503});
  const op = url.split('/').pop(), p = JSON.parse(opts.body);
  if (op === 'start') {
    assert.equal(phase,'interrupt');
    fs.writeFileSync(state,JSON.stringify(p));
  }
  const original = JSON.parse(fs.readFileSync(state));
  assert.equal(p.room, original.room);
  if (op === 'stop') {
    assert.equal(phase,'finish');
    assert.equal(p.revision,7);
    return Response.json({ended:true});
  }
  if (op === 'read') reads++;
  if (phase === 'offline') throw Error('offline');
  if (phase === 'expired') return Response.json({ended:true});
  return Response.json({sessionId:p.room,courseName:'QA',participants:people,roster:[],revision:7,
    danmakuEnabled:false,danmakuAnonymous:true,historyCount:3,leaderboard:[],teacherPoints:[],
    activeQuestion:{question:{id:'q',type:'short_answer',title:'QA'},roundNumber:1,isOpen:true},
    answers:people.map(s=>({studentId:s.id,text:'answer '+reads}))});
};
require('../dist-electron/electron/main');
const report = data => {
  console.log(data);
  fs.appendFileSync(path.join(dir,'results.log'),new Date().toISOString()+' '+JSON.stringify(data)+'\n');
};
async function run(){
  await app.whenReady();
  const win = BrowserWindow.getAllWindows()[0];
  const js = code => win.webContents.executeJavaScript(code);
  await new Promise(resolve => win.webContents.once('did-finish-load',resolve));
  await delay(500);
  const resume = phase !== 'interrupt';
  assert.equal(await js('soilAPI.canResume()'),resume);
  if (resume) assert.ok(await js("document.body.innerText.includes('接續上次課堂')"));
  const start = () => js('soilAPI.startSession('+JSON.stringify({profile, resume, className:'QA',roster:[],displayId:0})+')');
  if (phase === 'offline' || phase === 'expired') {
    await assert.rejects(start);
    assert.equal(await js('soilAPI.canResume()'),phase === 'offline');
    report(phase+' PASS');
    return app.exit(0);
  }
  const snap = await start();
  const orig = JSON.parse(fs.readFileSync(state));
  assert.equal(snap.sessionId,orig.room);
  assert.equal(snap.connection.roomCode,orig.code);
  assert.equal(snap.activeQuestion.textResponses.length,30);
  await delay(900);
  assert.equal(BrowserWindow.getAllWindows().length,2);
  for (const w of BrowserWindow.getAllWindows()) w.close();
  await delay(300);
  assert.equal(prompts,2);
  assert.equal(BrowserWindow.getAllWindows().length,2);
  if (phase === 'interrupt') {
    report('interrupt PASS');
    return app.exit(0);
  }
  if (phase === 'leave') {
    choice=1;
    win.close();
    assert.equal(prompts,3);
    return report('leave PASS');
  }
  if (phase === 'soak') {
    const started = Date.now();
    let previous = reads;
    do {
      await delay(60000);
      const current = await js('soilAPI.getSession()');
      assert.equal(current.activeQuestion.textResponses.length,30);
      assert.equal(current.sessionId,orig.room);
      assert.ok(reads>previous);
      previous=reads;
      assert.equal(BrowserWindow.getAllWindows().length,2);
      report({elapsed:Date.now()-started,reads,workingMB:Math.round(app.getAppMetrics().reduce((a,v)=>a+v.memory.workingSetSize,0)/1024)});
    } while (Date.now()-started<14400000);
    report('soak PASS');
    return app.exit(0);
  }
  assert.equal(phase,'finish');
  await js('soilAPI.stopSession()');
  assert.equal(await js('soilAPI.canResume()'),false);
  report('finish PASS');
  app.exit(0);
}
setTimeout(()=>{report('timeout');app.exit(1);},phase==='soak'?14800000:30000);
run().catch(e=>{report(String(e.stack));app.exit(1);});
