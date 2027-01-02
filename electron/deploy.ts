import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SetupProject, SetupResult } from '../src/shared/types';

const refPattern = /^[a-z0-9]{20}$/;
const legacy = ['soil_drawing_rooms','soil_drawing_students','soil_drawing_submissions'];
const baseTables = ['soil_classes','soil_members','soil_questions','soil_answers'];
const plusTables = ['soil_messages','soil_points'];
const allKnownTables = [...legacy, ...baseTables, ...plusTables];
const keys = 'soil_drawing_teacher_keys';
const requiredRoutines = [
  'soil_guest',
  'soil_control',
  'soil_view',
  'soil_compute_standings',
  'soil_export',
  'soil_list_classes',
  'soil_purge',
];

const inspection = `
select
  to_json(array(select relname from pg_class where relnamespace='public'::regnamespace
    and relkind in ('r','p','v','m','f'))) as tables,
  to_json(array(select relname from pg_class where relnamespace='public'::regnamespace
    and relkind in ('r','p') and not relrowsecurity)) as unprotected,
  to_json(array(select proname from pg_proc where pronamespace='public'::regnamespace
    and proname in ('soil_guest','soil_control','soil_view','soil_compute_standings','soil_export','soil_list_classes','soil_purge'))) as routines,
  (select public from storage.buckets where id='soil-drawing-pilot') as shared,
  exists(select 1 from storage.buckets where id<>'soil-drawing-pilot') as other_buckets`;

// Only fixed Management API endpoints can receive the temporary account token.
async function manage<T=unknown>(token:string, route:string, step:string, body?:FormData|string) {
  if (!/^sbp_[A-Za-z0-9._~-]{20,512}$/.test(token)) throw Error('請使用 Supabase 個人存取權杖（sbp_ 開頭）。');
  const headers = new Headers({Authorization:'Bearer '+token});
  if (typeof body==='string') headers.set('Content-Type','application/json');
  const response = await fetch('https://api.supabase.com/v1/projects'+route, {
    method:body?'POST':'GET', headers, body, redirect:'error', signal:AbortSignal.timeout(60000)
  }).catch(()=>{ throw Error(step+'連線失敗，請檢查網路後重試。'); });
  if (response.status===401) throw Error('權杖無效或已過期，請重新取得。');
  if (response.status===403) throw Error(step+'權限不足，請核對專案範圍及權限。');
  if (!response.ok) throw Error(step+'失敗（HTTP '+response.status+'），請核對專案後重試。');
  return (response.json() as Promise<T>).catch(()=>{ throw Error(step+'回應格式不正確。'); });
}

export async function listProjects(token:string):Promise<SetupProject[]> {
  const projects = await manage(token,'','取得專案清單');
  if (!Array.isArray(projects)) throw Error('無法取得專案清單。');
  return projects.filter(p=>refPattern.test(p.ref)).map(({ref,name,status})=>({ref,name,status}));
}

type Inspection = {tables:string[];unprotected:string[];routines:string[];shared:boolean|null;other_buckets:boolean};
type SchemaMode = 'new' | 'upgrade_legacy' | 'upgrade_v6' | 'ready';

function checkSchema(row:Inspection): SchemaMode {
  if (!row || !Array.isArray(row.tables) || !Array.isArray(row.routines) || !Array.isArray(row.unprotected)) {
    throw Error('無法確認專案結構，未變更專案。');
  }
  const tables = new Set(row.tables);
  const count = (list:string[])=>list.filter(name=>tables.has(name)).length;
  if (row.other_buckets || row.unprotected.length || row.tables.some(t=>![keys,...allKnownTables].includes(t))) {
    throw Error('包含其他資料或保護設定不符。請選用專屬的 SOIL Class 專案。');
  }
  if (!tables.size && row.shared===null && !row.routines.length) return 'new';
  if (tables.has(keys) && row.shared===false && [0,3].includes(count(legacy))) {
    if (count(legacy)===3 && count(baseTables)===0 && count(plusTables)===0) return 'upgrade_legacy';
    if (count(baseTables)===4) {
      const routineSet = new Set(row.routines);
      const hasAllPlusTables = count(plusTables)===2;
      const hasAllRoutines = requiredRoutines.every(r=>routineSet.has(r)) && row.routines.length===requiredRoutines.length;
      if (hasAllPlusTables && hasAllRoutines) return 'ready';
      return 'upgrade_v6';
    }
  }
  throw Error('專案結構不完整或儲存區非私有，已停止部署。');
}

export async function verifyClass(ref:string, key:string) {
  if(!refPattern.test(ref) || !/^[a-f0-9]{64}$/.test(key)) throw Error('專案或教師授權碼格式錯誤。');
  const origin='https://'+ref+'.supabase.co';
  const room=randomUUID();
  async function post(route:string, payload:object, auth:Record<string,string>) {
    const response=await fetch(origin+route,{
      method:'POST',headers:{...auth,'Content-Type':'application/json'},redirect:'error',
      signal:AbortSignal.timeout(12000),body:JSON.stringify(payload)
    });
    if(!response.ok) throw Error('connection');
    return response.json() as Promise<Record<string,unknown>>;
  }
  const teacher={'x-soil-teacher':key};
  const route='/functions/v1/soil-class/';
  const code=String(1000+randomBytes(2).readUInt16BE()%9000);
  let opened=false;
  try {
    const state=await post(route+'start',{room,title:'SOIL Class 加分版連線測試',roster:[],code},teacher);
    opened=true;
    if(!Array.isArray(state.participants)) throw Error('start');
    const token=randomUUID();
    const guest=await post(route+'join',{room,roomCode:code,name:'連線測試'},{'x-soil-student':token});
    if(!guest.studentId || !guest.publishable) throw Error('join');
    const view=await post('/rest/v1/rpc/soil_view',{r:room,token,focused:true},{apikey:String(guest.publishable)});
    if(!view.connected || view.roomCode!==code) throw Error('view');
    await post(route+'danmaku_toggle',{room,enabled:true,anonymous:false},teacher);
    const dm=await post(route+'danmaku',{room,content:'測試彈幕'},{'x-soil-student':token});
    if(!dm.ok) throw Error('danmaku');
    const awarded=await post(route+'award_points',{room,studentId:guest.studentId,points:5,reason:'連線驗證'},teacher);
    const launched=await post(route+'launch',{room,revision:Number(awarded.revision),question:{type:'mcq',title:'連線驗證',options:['A','B'],correctIndices:[]}},teacher);
    const marked=await post(route+'set_correct',{room,revision:Number(launched.revision),correctIndices:[0],show:true},teacher);
    if(!marked.activeQuestion) throw Error('set_correct');
    const exp=await post(route+'export',{room},teacher);
    if(!exp.session) throw Error('export');
  } finally {
    if(opened){
      await post(route+'stop',{room},teacher).catch(()=>{});
      // 測試完成立即清理，不殘留測試場次於老師專案
      await post(route+'purge',{room},teacher).catch(()=>{});
    }
  }
}

export async function deployClass(root:string,token:string,ref:string,previous:string):Promise<SetupResult> {
  if (!refPattern.test(ref)) throw Error('請先選擇專案。');
  const base='/'+ref;
  const query=async <T=Inspection>(sql:string,step:string,readOnly=true)=>manage<T[]>(token,base+'/database/query',step,
    JSON.stringify({query:sql,read_only:readOnly}));
  const [row]=await query(inspection,'檢查資料庫');
  const schemaMode=checkSchema(row);
  const functions=await manage(token,base+'/functions','檢查課堂服務');
  if(!Array.isArray(functions) || functions.some(f=>!['soil-class','soil-drawing'].includes(f.slug))){
    throw Error('此專案有其他服務，請改用專屬的 SOIL Class 專案。');
  }
  const existing=functions.find(f=>f.slug==='soil-class');
  if(existing && (schemaMode==='new' || existing.verify_jwt!==false || existing.status!=='ACTIVE')){
    throw Error('同名服務與目前設定不相容，未覆蓋既有服務。');
  }
  const key=schemaMode==='new'?randomBytes(32).toString('hex'):previous.trim();
  if(!/^[a-f0-9]{64}$/.test(key)) throw Error('已設定過的專案需要原教師授權碼，請在下方輸入後重試。');
  const digest=createHash('sha256').update(key).digest('hex');
  if(schemaMode!=='new'){
    const [record]=await query<{valid:boolean}>("select exists(select 1 from public.soil_drawing_teacher_keys where key_hash='"+digest+"') as valid",'核對授權碼');
    if(!record.valid) throw Error('原教師授權碼與此專案不符，未變更專案。');
  }
  const bundle=JSON.parse(readFileSync(join(root,'dist-electron','class-setup.json'),'utf8'));
  const resultMode: SetupResult['mode'] = schemaMode==='new' ? 'new' : schemaMode==='ready' ? 'ready' : 'upgrade';
  try {
    // 即使既有 v0.7.x 資料表與函式名稱皆存在（ready），仍重新套用冪等的 plusUpgrade SQL，確保新版函式（如 set_correct）同步更新
    const sql = schemaMode==='new'
      ? bundle.sql+"\ninsert into public.soil_drawing_teacher_keys(key_hash) values ('"+digest+"');"
      : schemaMode==='upgrade_legacy'
        ? bundle.upgrade
        : bundle.plusUpgrade;
    await query("do $soil_setup$\nbegin\n"+sql+"\nend;\n$soil_setup$;",'安裝／升級加分版資料庫',false);
    if(checkSchema((await query(inspection,'驗證資料庫'))[0])!=='ready') throw Error('資料庫驗證失敗。');
    // 升級或首次安裝時皆重新部署最新 soil-class Edge Function（相容 v0.6.x 專案無痛升級）
    const form=new FormData();
    form.set('metadata',JSON.stringify({entrypoint_path:'index.ts',verify_jwt:false,name:'soil-class'}));
    form.set('file',new Blob([bundle.source],{type:'application/typescript'}),'index.ts');
    const result=await manage<{slug:string;verify_jwt:boolean}>(token,base+'/functions/deploy?slug=soil-class','部署課堂服務',form);
    if(result.slug!=='soil-class' || result.verify_jwt!==false) throw Error('課堂服務設定未確認。');

    for(let attempt=0; ;attempt++){
      try { await verifyClass(ref,key); break; }
      catch {
        if(attempt===2) throw Error('師生連線測試未通過，請確認 Data API 已啟用，稍後再試。');
        await new Promise(resolve=>setTimeout(resolve,1500*(attempt+1)));
      }
    }
    return {key,mode:resultMode};
  } catch(e){
    return {key,mode:resultMode,error:e instanceof Error?e.message:'連線失敗，請重試。'};
  }
}
