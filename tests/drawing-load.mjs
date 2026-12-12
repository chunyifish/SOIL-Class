import {readFileSync, appendFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';

const n = Number(process.argv[2]), soak = process.argv.includes('--soak');
const burst = process.argv.includes('--burst');
assert([2,30,200,250,300].includes(n));
const folder = 'outputs/pilot-load/';
const teacher = readFileSync('outputs/SOIL-Class-大班測試-教師授權碼.txt','utf8').trim();
assert(/^[0-9a-f]{64}$/.test(teacher));
const slide = readFileSync(folder+'slide.jpg');
const students = Array.from({length:n},(_,i)=>({name:'test-'+i,key:crypto.randomUUID(),uploadId:crypto.randomUUID(),ink:readFileSync(folder+i+'.png')}));
const log = data=>{
  const line=JSON.stringify({time:new Date(),n,burst,revision:5,...data});
  console.log(line);
  appendFileSync(folder+'results.jsonl',line+'\n');
};
let retries=0;
async function call(url,options={},retry=true){
  for(let i=0;;i++){
    try{
      const res=await fetch(url,{...options,signal:AbortSignal.timeout(12000)});
      if(res.ok)return res;
      await res.text();
      throw Object.assign(new Error('HTTP '+res.status),{status:res.status});
    }catch(e){
      if(!retry||i>=2||(e.status<500&&e.status!==429))throw e;
      retries++;
      await wait((400+Math.random()*600)*2**i);
    }
  }
}
async function api(action,payload,s){
  const headers=s?{'x-soil-student':s.key}:{'x-soil-teacher':teacher};
  const form=payload instanceof FormData;
  if(!form)headers['content-type']='application/json';
  const r=await call('https://hinfmupesrivsjecbtln.supabase.co/functions/v1/soil-drawing/'+action,{
    method:'POST',headers,body:form?payload:JSON.stringify(payload)
  },['join','prepare','commit'].includes(action));
  return r.json();
}
async function verify(url,expected){
  const bytes=Buffer.from(await (await call(url)).arrayBuffer());
  assert(bytes.equals(expected),'image mismatch');
}
async function phase(label,fn){
  const start=Date.now(), times=[],errors={};
  await Promise.all(students.map(async(s,i)=>{
    if(!burst)await wait(Math.floor(i/30)*850);
    const t=Date.now();
    try{await fn(s);times.push(Date.now()-t)}
    catch(e){const key=e.cause?.code||e.message.slice(0,50);errors[key]=(errors[key]||0)+1}
  }));
  times.sort((a,b)=>a-b);
  log({label,ok:times.length,p95:times[Math.ceil(n*.95)-1],max:times.at(-1),within3:times.filter(t=>t<=3000).length,errors,retries,elapsed:Date.now()-start});
  assert.equal(times.length,n);
}
const form=new FormData();
form.set('background',new Blob([slide],{type:'image/jpeg'}),'slide.jpg');
form.set('title','QA beta2 '+n);
form.set('prompt','Synthetic drawing');
const {roomId,joinToken:room}=await api('create',form);
log({roomId,soak,slide:slide.length,avgInk:Math.round(students.reduce((v,s)=>v+s.ink.length,0)/n)});
const commit=s=>api('commit',{room,uploadId:s.uploadId},s);
let stop=false,polls=0,failed=0;
async function poll(s){
  while(!stop && !s?.done){
    await wait(s?35000+Math.random()*20000:1750,{},{ref:false});
    if(stop||s?.done)return;
    try{
      const status=s?await api('student-state',{room},s):await api('teacher-state',{roomId});
      assert.equal(status.closed,false);
      polls++;
    }catch{failed++}
  }
}
try{
  void poll(null);
  await phase('join',async s=>{
    await wait(Math.random()*3500);
    const data=await api('join',{room,name:s.name},s);
    await verify(data.backgroundUrl,slide);
    void poll(s);
    s.ready=wait(3000+Math.random()*22000).then(async()=>{
      if(!stop)s.ticket=await api('prepare',{room,uploadId:s.uploadId},s);
    }).catch(()=>{failed++});
  });
  await Promise.all(students.map(s=>s.ready));
  log({prepared:students.filter(s=>s.ticket).length,polls,failed});
  if(soak){
    const start=Date.now();
    for(let m=5;m<=30;m+=5){
      await wait(start+m*60000-Date.now());
      log({minutes:m,polls,failed});
    }
  }
  await phase('submit',async s=>{
    const {uploadUrl}=s.ticket??await api('prepare',{room,uploadId:s.uploadId},s);
    const body=new FormData();
    body.set('cacheControl','600');
    body.set('',new Blob([s.ink],{type:'image/png'}),'drawing.png');
    await call(uploadUrl,{method:'PUT',body},false);
    assert((await commit(s)).submitted);
    s.done=true;
  });
  await commit(students[0]);
  await assert.rejects(api('commit',{room,uploadId:crypto.randomUUID()},students[0]),/HTTP 409/);
  const seen=new Set();
  for(let page=0;page<Math.ceil(n/12);page++){
    const gallery=await api('teacher-state',{roomId,page});
    assert.equal(gallery.joined,n);
    assert.equal(gallery.submitted,n);
    await verify(gallery.backgroundUrl,slide);
    await Promise.all(gallery.drawings.map(async d=>{
      const s=students.find(s=>s.name===d.studentName);
      await verify(d.imageDataUrl,s.ink);
      seen.add(s.name);
    }));
  }
  assert.equal(seen.size,n);
  log({verified:seen.size,polls,failed,retries});
}finally{
  stop=true;
  await api('close',{roomId});
  assert((await api('student-state',{room},students[0])).closed);
  await assert.rejects(api('prepare',{room,uploadId:crypto.randomUUID()},students[0]),/HTTP 409/);
  log({closed:true});
}
