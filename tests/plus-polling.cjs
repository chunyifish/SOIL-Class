const assert = require('node:assert/strict');
const { CloudClass } = require('../dist-electron/electron/cloudClass');
const room = '00000000-0000-4000-8000-000000000001';
const api = 'https://abcdefghijklmnopqrst.supabase.co';
const participants = Array.from({length:30}, (_, i) => ({id:String(i), connected:true}));
let elapsed = 0, reads = 0, timer;
const errors = [];
const realTimer = global.setTimeout;
global.setTimeout = (fn, ms, ...args) => {
  if (ms !== 1750) return realTimer(fn, ms, ...args);
  return timer = {fn,ms};
};
global.fetch = async (url, opts) => {
  assert.equal(url,api+'/functions/v1/soil-class/read');
  assert.equal(JSON.parse(opts.body).room,room);
  reads++;
  // 單次暫時失敗：不應顯示警告，但須寫入診斷紀錄並於下輪復原
  if (reads === 100) throw Error('transient offline');
  // 連續 2 次失敗：未達 3 次門檻，不應顯示警告
  if (reads === 200 || reads === 201) return new Response('<html>502 Bad Gateway</html>', {status: 502});
  // 連續 4 次失敗：第 3、4 次應顯示警告，第 5 次成功後清除
  if (reads >= 4500 && reads <= 4503) {
    if (reads === 4502) return new Response('not-json', {status: 200});
    throw Error('offline');
  }
  return Response.json({
    sessionId:reads===1 ? undefined : room, participants, historyCount:Math.floor(elapsed/60000), revision:reads,
    activeQuestion:{question:{type:'short_answer',title:'QA'},roundNumber:reads},
    answers:participants.map(p=>({studentId:p.id,text:'reply '+reads}))
  });
};
(async()=>{
  const cloud = new CloudClass(()=>{}, (msg) => errors.push(msg));
  await cloud.startSession('',[],api+'\n'+'a'.repeat(64),{room,api,code:'1234'});
  assert.equal(cloud.getSnapshot().sessionId,room); // 舊版服務未回傳 sessionId
  while(elapsed<14400000){
    assert.ok(timer);
    const current=timer;
    timer=undefined;
    elapsed+=current.ms;
    await current.fn();
    const snap=cloud.getSnapshot();
    assert.equal(snap.isRunning,true);
    assert.equal(snap.sessionId,room);
    assert.equal(snap.activeQuestion.textResponses.length,30);
    if(reads===4502 || reads===4503) {
      assert.equal(snap.connection.tunnelError,'雲端同步中斷，正在重試。');
    } else {
      assert.equal(snap.connection.tunnelError,undefined);
      if (reads !== 100 && reads !== 200 && reads !== 201 && reads !== 4500 && reads !== 4501) {
        assert.equal(snap.activeQuestion.textResponses[29].text,'reply '+reads);
      }
    }
  }
  // 驗證診斷 log 有記錄各類錯誤與恢復事件，且未外洩任何敏感資訊
  assert.ok(errors.some(m => m.includes('read 失敗 (1/3)') && m.includes('transient offline')));
  assert.ok(errors.some(m => m.includes('read 失敗 (2/3)') && m.includes('HTTP 502，非 JSON 回應')));
  assert.ok(errors.some(m => m.includes('read 失敗 (3/3)') && m.includes('HTTP 200，非 JSON')));
  assert.ok(errors.some(m => m.includes('已恢復正常')));
  assert.ok(errors.every(m => !m.includes('a'.repeat(64)) && !m.includes(api)));
  console.log('PASS simulated polling', {elapsed,reads,errors:errors.length});
})().catch(e=>{console.error(e);process.exitCode=1;});
