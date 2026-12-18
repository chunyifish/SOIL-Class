const assert = require('node:assert/strict');
const { CloudClass } = require('../dist-electron/electron/cloudClass');
const room = '00000000-0000-4000-8000-000000000001';
const api = 'https://abcdefghijklmnopqrst.supabase.co';
const participants = Array.from({length:30}, (_, i) => ({id:String(i), connected:true}));
let elapsed = 0, reads = 0, timer;
const realTimer = global.setTimeout;
global.setTimeout = (fn, ms, ...args) => {
  if (ms !== 1750) return realTimer(fn, ms, ...args);
  return timer = {fn,ms};
};
global.fetch = async (url, opts) => {
  assert.equal(url,api+'/functions/v1/soil-class/read');
  assert.equal(JSON.parse(opts.body).room,room);
  reads++;
  if (reads === 4500) throw Error('offline');
  return Response.json({
    sessionId:reads===1 ? undefined : room, participants, historyCount:Math.floor(elapsed/60000), revision:reads,
    activeQuestion:{question:{type:'short_answer',title:'QA'},roundNumber:reads},
    answers:participants.map(p=>({studentId:p.id,text:'reply '+reads}))
  });
};
(async()=>{
  const cloud = new CloudClass(()=>{});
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
    if(reads===4500) assert.ok(snap.connection.tunnelError);
    else {
      assert.equal(snap.connection.tunnelError,undefined);
      assert.equal(snap.activeQuestion.textResponses[29].text,'reply '+reads);
    }
  }
  console.log('PASS simulated polling', {elapsed,reads});
})().catch(e=>{console.error(e);process.exitCode=1;});
