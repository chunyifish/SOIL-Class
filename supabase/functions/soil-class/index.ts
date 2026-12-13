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
Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers});
  if(req.method!=='POST') return reply({},405);
  try {
    if(Number(req.headers.get('content-length'))>2300000) throw Error('size');
    const form=req.headers.get('content-type')?.startsWith('multipart/') ? await req.formData() : null;
    const p=form ? JSON.parse(String(form.get('payload'))) : await req.json();
    const file=form?.get('image');
    const r=p.room;
    if(!uuid.test(r)) throw Error('invalid');
    const op=new URL(req.url).pathname.split('/').pop()!;
    const token=req.headers.get('x-soil-student');
    if(op==='join' || op==='submit'){
      if(!token || !uuid.test(token)) throw Error('denied');
      delete p.signed;
      if(file instanceof File){
        if(op!=='submit' || !uuid.test(p.request)) throw Error('invalid');
        const info=await rpc('soil_guest',{r,token,op:'prepare',p});
        if(info.ended) return reply(info);
        p.signed=await save('classes/'+r+'/'+info.student+'/'+p.request+'.png',file,true);
      }
      const data=await rpc('soil_guest',{r,token,op,p});
      if(op==='join') data.publishable=publishable;
      return reply(data);
    }
    const key=req.headers.get('x-soil-teacher');
    if(!key || !/^[a-f0-9]{64}$/.test(key)) throw Error('denied');
    const teacher=await hash(key);
    if(op==='launch'){
      delete p.screenshotDataUrl;
      if(!['mcq','pin','drawing','wordcloud','short_answer'].includes(p.question?.type)) throw Error('invalid');
      if(file instanceof File){
        const state=await rpc('soil_control',{r,teacher,op:'read',p:{}});
        if(state.ended) return reply(state);
        p.screenshotDataUrl=await save('classes/'+r+'/'+crypto.randomUUID()+'.jpg',file,false);
      } else if(['drawing','pin'].includes(p.question.type)) throw Error('invalid');
    }
    return reply(await rpc('soil_control',{r,teacher,op,p}));
  } catch(e){
    const errors:Record<string,string>={
      denied:'授權失敗，請檢查專案與授權碼。',stale:'題目或輪次已變更，請確認收題狀態。',
      invalid:'請確認課堂代碼、姓名或作答內容。',words:'關鍵字不可重複，最多三個。',size:'圖片超出大小限制。'
    };
    const message=errors[e instanceof Error ? e.message : ''];
    return message ? reply({error:message},400) : reply({error:'雲端課堂暫時無法連線，請稍後重試。'},503);
  }
});
