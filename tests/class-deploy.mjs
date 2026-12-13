import {PGlite} from '../outputs/setup-test/node_modules/@electric-sql/pglite/dist/index.js';
import {deployClass,listProjects} from '../dist-electron/electron/deploy.js';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const hash=k=>createHash('sha256').update(k).digest('hex');
const ref='abcdefghijklmnopqrst', token='sbp_fc'+'z'.repeat(40);
const project={name:'QA',ref,status:'ACTIVE_HEALTHY'};
const setup="create role anon;create role authenticated;create role service_role;create schema storage;create table storage.objects(name text,bucket_id text,metadata jsonb);create table storage.buckets(id text primary key,name text,public bool,file_size_limit int,allowed_mime_types text[])";
let db,functions=[],installs=0,fail=false,problem;
const json=v=>Response.json(v);
const sql=async (q,p=[])=> (await db.query(q,p)).rows;
global.fetch=async (target,opts)=>{
 try{
  const url=new URL(target),path=url.pathname;
  assert.equal(opts.redirect,'error');
  if(url.origin==='https://api.supabase.com'){
   assert.equal(opts.headers.get('Authorization'),'Bearer '+token);
   if(path==='/v1/projects')return json([{...project,database:{host:'private'}}]);
   assert(path.startsWith('/v1/projects/'+ref+'/'));
   if(path.endsWith('/database/query')){
    const {query,read_only}=JSON.parse(opts.body);
    if(read_only)return json(await sql(query));
    await db.exec(query);
    installs++;
    return json([]);
   }
   if(path.endsWith('/functions'))return json(functions);
   assert.equal(path,'/v1/projects/'+ref+'/functions/deploy');
   assert.equal(url.searchParams.get('slug'),'soil-class');
   assert.equal(opts.body.get('file').name,'index.ts');
   assert.equal(await opts.body.get('file').text(),fs.readFileSync('supabase/functions/soil-class/index.ts','utf8'));
   assert.deepEqual(JSON.parse(opts.body.get('metadata')),{verify_jwt:false,name:'soil-class',entrypoint_path:'index.ts'});
   if(fail)return new Response('private details '+token,{status:403});
   const fn={slug:'soil-class',verify_jwt:false,status:'ACTIVE'};
   functions.push(fn);
   return json(fn);
  }
  assert.equal(url.origin,'https://'+ref+'.supabase.co');
  assert(!JSON.stringify(opts).includes(token));
  const p=JSON.parse(opts.body),op=path.split('/').pop();
  if(op==='soil_view'){
   assert.equal(opts.headers.apikey,'public');
   return json((await sql('select soil_view($1,$2) v',[p.r,p.token]))[0].v);
  }
  if(op==='join'){
   const result=(await sql("select soil_guest($1,$2,'join',$3) v",[p.room,opts.headers['x-soil-student'],p]))[0].v;
   return json({...result,publishable:'public'});
  }
  return json((await sql('select soil_control($1,$2,$3,$4) v',[p.room,hash(opts.headers['x-soil-teacher']),op,p]))[0].v);
 }catch(e){problem=e;throw e;}
};
const run=async (key='')=>{
 try{return await deployClass(process.cwd(),token,ref,key);}
 finally{if(problem)throw problem;}
};
assert.deepEqual(await listProjects(token),[project]);
await assert.rejects(listProjects('wrong'),/權杖/);
await assert.rejects(deployClass('.',token,'evil/path',''),/專案/);
db=new PGlite();
await db.exec(setup);
await db.exec('create table unrelated(id int)');
await assert.rejects(run(),/其他資料/);
await db.exec('drop table unrelated');
functions.push({slug:'soil-class'});
await assert.rejects(run(),/同名/);
functions=[];
fail=true;
const first=await run();
assert.match(first.error,/權限不足/);
assert(!first.error.includes(token));
assert.equal(first.mode,'new');
assert.equal(first.key.length,64);
assert.equal(installs,1);
await assert.rejects(run('a'.repeat(64)),/不符/);
fail=false;
assert.deepEqual(await run(first.key),{key:first.key,mode:'ready'});
assert.deepEqual(await run(first.key),{key:first.key,mode:'ready'});
assert.equal(functions.length,1);
assert.equal(installs,1);
assert.equal((await sql('select count(*) n from soil_classes where ended_at is null'))[0].n,0);
assert.equal((await sql('select count(*) n from soil_members'))[0].n,2);
await db.close();
db=new PGlite();
await db.exec(setup);
for(const file of fs.readdirSync('supabase/migrations').filter(f=>f.includes('drawing')))await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'));
functions=[{slug:'soil-drawing'}];
const old='d'.repeat(64);
await sql('insert into soil_drawing_teacher_keys values ($1)',[hash(old)]);
assert.deepEqual(await run(old),{key:old,mode:'upgrade'});
assert.equal(installs,2);
assert.equal(functions.length,2);
assert.equal((await sql('select count(*) n from soil_drawing_teacher_keys'))[0].n,1);
await db.close();
console.log('deployment OK');
