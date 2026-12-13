import {CloudClass} from '../dist-electron/electron/cloudClass.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
const n=Number(process.argv[2]);
assert([2,200,250,300].includes(n));
const api='https://hinfmupesrivsjecbtln.supabase.co';
const key=readFileSync('outputs/SOIL-Class-大班測試-教師授權碼.txt','utf8').trim();
const slide=readFileSync('outputs/pilot-load/slide.jpg');
const list=Array.from({length:n},(_,i)=>({i,token:crypto.randomUUID(),ink:readFileSync('outputs/pilot-load/'+i+'.png')}));
const teacher=new CloudClass(()=>{});
let room,code,retries=0;
const online=process.argv.includes('--online');
let running=true;
const checks=[],workers=[];
async function watch(s){
 await wait(Math.random()*3500);
 while(running){
  const start=Date.now();
  const state=await call(s,'view');
  assert(!state.ended);
  checks.push(Date.now()-start);
  await wait(2800+Math.random()*1400);
 }
}
async function call(s,op,p={}){
 const view=op==='view';
 const headers=view?{apikey:s.key}:{'x-soil-student':s.token};
 let body=JSON.stringify(view?{r:room,token:s.token}:{room,...p});
 if(p.ink){
  const form=new FormData();
  form.set('payload',body);
  form.set('image',new Blob([s.ink]),'ink.png');
  body=form;
 }else headers['content-type']='application/json';
 for(let i=0;;i++){
  try{
   const res=await fetch(api+(view?'/rest/v1/rpc/soil_view':'/functions/v1/soil-class/'+op),{method:'POST',headers,body,signal:AbortSignal.timeout(20000)});
   if(!res.ok) throw Error(op+' HTTP '+res.status+' '+(await res.text()).slice(0,150));
   return await res.json();
  }catch(e){if(i>=2 || e.message.includes('HTTP 40')) throw e; retries++;await wait(900*(i+1));}
 }
}
async function phase(label,fn){
 const times=[],start=Date.now();
 for(let i=0;i<n;i+=24){
  const tick=Date.now();
  await Promise.all(list.slice(i,i+24).map(async s=>{await fn(s); times.push(Date.now()-tick);}));
  if(i+24<n) await wait(Math.max(0,830-Date.now()+tick));
 }
 console.log(n,label,'p95',times.sort((a,b)=>a-b)[Math.ceil(.95*n)-1],'ms, total',Date.now()-start,'ms, retries',retries);
}
try{
 const snap=await teacher.startSession('QA full '+n,['test'],api+'\n'+key);
 room=new URL(snap.connection.publicUrl).searchParams.get('session');
 code=snap.connection.roomCode;
 await phase('join',async s=>{
  const j=await call(s,'join',{roomCode:code,name:'QA'+s.i});
  s.key=j.publishable;
  assert(j.studentId && s.key);
 });
 if(online){
  for(const s of list) workers.push(watch(s).catch(e=>e));
  await wait(5000);
 }
 for(const mode of online?['single','drawing']:['single','multiple','true_false','wordcloud','short_answer','pin','drawing']){
  const type=['single','multiple','true_false'].includes(mode)?'mcq':mode;
  const q={type,title:mode,options:['A','B'],allowMultiple:mode==='multiple',isTrueFalse:mode==='true_false',correctIndices:[1],explanation:'HIDDEN'};
  const launched=await teacher.launchQuestion(q,'data:image/jpeg;base64,'+slide.toString('base64'));
  assert.equal(launched.participants.length,n);
  assert.equal(launched.connection.publicUrl,snap.connection.publicUrl);
  const a=launched.activeQuestion;
  assert(Buffer.from(await (await fetch(a.screenshotDataUrl)).arrayBuffer()).equals(slide));
  await phase(mode,async s=>{
   const v=await call(s,'view');
   assert.equal(v.activeQuestion.question.id,a.question.id);
   assert(!v.activeQuestion.question.correctIndices && !v.activeQuestion.question.explanation);
   const p={request:crypto.randomUUID(),questionId:a.question.id,roundNumber:1};
   if(type==='mcq') p.selectedIndices=q.allowMultiple?[0,1]:[1];
   if(type==='pin') Object.assign(p,{x:0.5,y:1});
   if(type==='drawing') p.ink=true;
   if(type==='wordcloud'||type==='short_answer') p.text='回覆'+s.i;
   assert(!(await call(s,'submit',p)).ended);
  });
  const closed=(await teacher.closeQuestion()).activeQuestion;
  const rows=closed[type==='wordcloud'||type==='short_answer'?'textResponses':type+'Responses'];
  assert.equal(new Set(rows.map(row=>row.studentId)).size,n);
  if(type==='drawing'){
   const byName=new Map(rows.map(row=>[row.studentName,row.imageDataUrl]));
   await phase('ink',async s=>assert(Buffer.from(await (await fetch(byName.get('QA'+s.i))).arrayBuffer()).equals(s.ink)));
  }
  if(type==='mcq'){
   await teacher.toggleShowCorrectAnswer();
   assert.deepEqual((await call(list[0],'view')).activeQuestion.question.correctIndices,[1]);
  }
  await teacher.reopenQuestion();
  assert((await call(list[0],'view')).mySubmitted);
  const next=(await teacher.rerunActiveQuestion()).activeQuestion;
  assert.equal(next.previousRound.totalResponses,n);
  assert(!(await call(list[0],'view')).mySubmitted);
  await teacher.clearActiveQuestion();
 }
} finally {
 running=false;
 const results=await Promise.all(workers);
 await teacher.stopSession();
 if(online){
  console.log('polls',checks.length,'p95',checks.sort((a,b)=>a-b)[Math.ceil(checks.length*.95)-1],'ms, failures',results.filter(Boolean).length);
  assert(results.every(v=>!v));
 }
}
assert((await call(list[0],'view')).ended);
console.log(n,'OK');
