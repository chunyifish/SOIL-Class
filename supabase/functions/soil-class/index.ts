import { createClient } from 'npm:@supabase/supabase-js@2.95.3';

const url = Deno.env.get('SUPABASE_URL')!;
const secret = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const publishable = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}').default ?? Deno.env.get('SUPABASE_ANON_KEY');
const db = createClient(url, secret, {auth:{persistSession:false,autoRefreshToken:false}});
const bucket = db.storage.from('soil-drawing-pilot');
const headers = {
  'Access-Control-Allow-Origin':'*',
  'Access-Control-Allow-Headers':'content-type,x-soil-student,x-soil-teacher',
  'Access-Control-Allow-Methods':'POST,OPTIONS',
  'Cache-Control':'no-store'
};
const reply = (body:object,status=200) => Response.json(body,{status,headers});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

async function hash(key:string) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
}

async function save(path:string, file:File, ink:boolean) {
  if (file.size > (ink ? 524288 : 2097152)) throw Error('size');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = [137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x);
  if (!png && (ink || bytes[0]!==255 || bytes[1]!==216)) throw Error('invalid');
  if (ink && (bytes.length<24 || new DataView(bytes.buffer).getUint32(16)!==960 || new DataView(bytes.buffer).getUint32(20)!==540)) throw Error('invalid');
  const uploaded = await bucket.upload(path,bytes,{contentType:png?'image/png':'image/jpeg'});
  if (uploaded.error && uploaded.error.message!=='The resource already exists') throw Error('storage');
  const result = await bucket.createSignedUrl(path,8*3600);
  if (result.error) throw Error('storage');
  return result.data.signedUrl;
}

async function rpc(fn:string, args:Record<string,unknown>) {
  const {data,error}=await db.rpc(fn,args);
  if (error) throw Error(error.message);
  return data;
}

/** 遞迴列出並移除某堂課在 Storage 下的所有截圖與手繪檔 */
async function removeRoomStorage(room:string) {
  const prefix = 'classes/' + room;
  const toDelete: string[] = [];
  const queue: string[] = [prefix];
  while (queue.length > 0) {
    const dir = queue.shift()!;
    let offset = 0;
    while (true) {
      const { data, error } = await bucket.list(dir, { limit: 100, offset });
      if (error || !data || data.length === 0) break;
      for (const item of data) {
        const full = dir + '/' + item.name;
        if (item.id === null) {
          queue.push(full);
        } else {
          toDelete.push(full);
        }
      }
      if (data.length < 100) break;
      offset += 100;
    }
  }
  for (let i = 0; i < toDelete.length; i += 100) {
    await bucket.remove(toDelete.slice(i, i + 100));
  }
  return toDelete.length;
}

/** 為匯出資料包內所有具 Storage 路徑的截圖與手繪補發有效簽名網址（15 分鐘） */
async function refreshExportSignedUrls(payload: Record<string, unknown>) {
  const questions = Array.isArray(payload.questions) ? payload.questions as Array<Record<string, unknown>> : [];
  const paths = new Set<string>();
  for (const q of questions) {
    if (typeof q.screenshotPath === 'string' && q.screenshotPath) paths.add(q.screenshotPath);
    const answers = Array.isArray(q.answers) ? q.answers as Array<Record<string, unknown>> : [];
    for (const a of answers) {
      const val = (a.value && typeof a.value === 'object') ? a.value as Record<string, unknown> : null;
      if (val && typeof val.storagePath === 'string' && val.storagePath) {
        paths.add(val.storagePath);
      }
    }
  }
  if (paths.size === 0) return payload;
  const pathList = Array.from(paths);
  const urlMap = new Map<string, string>();
  for (let i = 0; i < pathList.length; i += 100) {
    const batch = pathList.slice(i, i + 100);
    const { data } = await bucket.createSignedUrls(batch, 900);
    if (Array.isArray(data)) {
      for (const row of data) {
        if (row.path && row.signedUrl) urlMap.set(row.path, row.signedUrl);
      }
    }
  }
  for (const q of questions) {
    if (typeof q.screenshotPath === 'string' && urlMap.has(q.screenshotPath)) {
      q.screenshotUrl = urlMap.get(q.screenshotPath);
    }
    const answers = Array.isArray(q.answers) ? q.answers as Array<Record<string, unknown>> : [];
    for (const a of answers) {
      const val = (a.value && typeof a.value === 'object') ? a.value as Record<string, unknown> : null;
      if (val && typeof val.storagePath === 'string' && urlMap.has(val.storagePath)) {
        val.imageDataUrl = urlMap.get(val.storagePath);
      }
    }
  }
  return payload;
}

Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers});
  if(req.method!=='POST') return reply({},405);
  try {
    if(Number(req.headers.get('content-length'))>2300000) throw Error('size');
    const form=req.headers.get('content-type')?.startsWith('multipart/') ? await req.formData() : null;
    const p=form ? JSON.parse(String(form.get('payload'))) : await req.json();
    const file=form?.get('image');
    const op=new URL(req.url).pathname.split('/').pop()!;
    const token=req.headers.get('x-soil-student');

    if(op==='join' || op==='submit' || op==='danmaku'){
      const r=p.room;
      if(!uuid.test(r)) throw Error('invalid');
      if(!token || !uuid.test(token)) throw Error('denied');
      delete p.signed;
      delete p.storagePath;
      if(file instanceof File){
        if(op!=='submit' || !uuid.test(p.request)) throw Error('invalid');
        const info=await rpc('soil_guest',{r,token,op:'prepare',p});
        if(info.ended) return reply(info);
        const storagePath='classes/'+r+'/'+info.student+'/'+p.request+'.png';
        p.signed=await save(storagePath,file,true);
        p.storagePath=storagePath;
      }
      const data=await rpc('soil_guest',{r,token,op,p});
      if(op==='join') data.publishable=publishable;
      return reply(data);
    }

    const key=req.headers.get('x-soil-teacher');
    if(!key || !/^[a-f0-9]{64}$/.test(key)) throw Error('denied');
    const teacher=await hash(key);

    if(op==='list_classes'){
      const list=await rpc('soil_list_classes',{teacher});
      return reply({classes:list});
    }

    const r=p.room;
    if(!uuid.test(r)) throw Error('invalid');

    if(op==='export'){
      const data=await rpc('soil_export',{r,teacher});
      await refreshExportSignedUrls(data);
      return reply(data);
    }

    if(op==='purge'){
      const removedFiles=await removeRoomStorage(r);
      const res=await rpc('soil_purge',{r,teacher});
      return reply({...res,removedFiles});
    }

    if(op==='launch'){
      delete p.screenshotDataUrl;
      delete p.screenshotPath;
      if(!['mcq','pin','drawing','wordcloud','short_answer'].includes(p.question?.type)) throw Error('invalid');
      if(file instanceof File){
        const state=await rpc('soil_control',{r,teacher,op:'read',p:{}});
        if(state.ended) return reply(state);
        const screenshotPath='classes/'+r+'/'+crypto.randomUUID()+'.jpg';
        p.screenshotDataUrl=await save(screenshotPath,file,false);
        p.screenshotPath=screenshotPath;
      } else if(['drawing','pin'].includes(p.question.type)) throw Error('invalid');
    }
    return reply(await rpc('soil_control',{r,teacher,op,p}));
  } catch(e){
    const errors:Record<string,string>={
      denied:'授權失敗，請檢查專案與授權碼。',
      stale:'題目或輪次已變更，請確認收題狀態。',
      invalid:'請確認課堂代碼、姓名或作答內容。',
      words:'關鍵字不可重複，最多三個。',
      size:'圖片超出大小限制。',
      danmaku_closed:'目前老師尚未開啟彈幕。',
      muted:'您已被老師暫時停用彈幕發言。',
      cooldown:'發言太快囉，請等待 4 秒後再送出。'
    };
    const message=errors[e instanceof Error ? e.message : ''];
    return message ? reply({error:message},400) : reply({error:'雲端課堂暫時無法連線，請稍後重試。'},503);
  }
});
