import React, { useState } from 'react';
import type { SetupProject } from '../shared/types';

interface Props {
  project: string;
  teacherKey: string;
  busy: boolean;
  setBusy: (value: boolean) => void;
  selectProject: (url: string) => void;
  installed: (key: string, verified: boolean) => Promise<void>;
}

const field = 'block w-full p-2 mt-1 rounded-lg bg-surface border border-outline-variant';
const button = 'rounded-full px-4 py-2 bg-primary text-white disabled:opacity-50';

export function ClassSetup({project, teacherKey, busy, setBusy, selectProject, installed}: Props) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState('');
  const [projects, setProjects] = useState<SetupProject[]>([]);
  const [message, setMessage] = useState('');
  const [complete, setComplete] = useState(false);
  const ref = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/.exec(project.trim())?.[1];
  const selected = projects.find(p => p.ref === ref);
  const report = (e: unknown) => setMessage(e instanceof Error
    ? e.message.replace(/^Error invoking remote method .*?: Error: /,'') : '操作失敗，請重試。');

  const load = async () => {
    if (!window.soilAPI || busy) return;
    setBusy(true);
    setMessage('正在讀取專案…');
    try {
      const list = await window.soilAPI.listProjects(token.trim());
      setProjects(list);
      setMessage(list.length ? '請核對專案名稱和代碼。' : '未找到專案，請先建立專用空白專案。');
    } catch (e) { setToken(''); report(e); }
    finally { setBusy(false); }
  };

  const deploy = async () => {
    if (!window.soilAPI || !ref || busy) return;
    setBusy(true);
    setComplete(false);
    setMessage('正在檢查專案、安裝資料庫、部署服務並測試師生連線，請勿關閉程式。');
    try {
      const result = await window.soilAPI.deployClass(token.trim(), ref, teacherKey);
      if (result.error) {
        await installed(result.key, false);
        setMessage(result.error + ' 請先備份下方授權碼，再重新貼入短效權杖重試。');
        return;
      }
      await installed(result.key, true);
      const action = {new:'部署完成',upgrade:'升級完成',ready:'已確認既有設定'}[result.mode];
      setMessage(action + '，師生連線正常。請備份下方教師授權碼，撤銷短效權杖後即可開始上課。');
      setComplete(true);
    } catch (e) { report(e); }
    finally { setToken(''); setProjects([]); setBusy(false); }
  };

  return <div className="mt-3 space-y-3">
    <button type="button" className="font-semibold text-primary underline" disabled={busy}
      onClick={() => { setOpen(!open); setToken(''); setProjects([]); setComplete(false); setMessage(''); }}>
      {open ? '收合一鍵部署' : '首次安裝或舊版升級 · 一鍵部署'}
    </button>
    {open && <div className="space-y-3 p-3 rounded-xl bg-surface-low">
      <p>請先建立專用空白專案，或沿用原 SOIL Class 專案。已裝好只需換電腦時，直接填下方網址和授權碼。</p>
      <button type="button" className="text-primary font-semibold underline" disabled={busy}
        onClick={() => window.soilAPI?.openTokens().catch(report)}>登入 Supabase，建立或撤銷短效權杖 ↗</button>
      {!complete && <>
        <p className="text-xs leading-relaxed">請選最短期限，僅對指定專案開放 Database 和 Edge Functions 讀寫。需要清單時另開 Projects 唯讀，也可直接在下方貼 Project URL。權杖不會存檔。</p>
        <label className="block">短效存取權杖
          <input className={field} type="password" autoComplete="off" placeholder="sbp_…" value={token}
            onChange={e=>{setToken(e.target.value);setProjects([]);setMessage('');}} disabled={busy} />
        </label>
        <button type="button" className="text-primary font-semibold disabled:opacity-50" onClick={load}
          disabled={busy || !token.trim()}>讀取專案清單</button>
        {projects.length>0 && <select aria-label="選擇專案" className={field} value={selected?.ref || ''} disabled={busy}
          onChange={e=>selectProject(e.target.value ? 'https://'+e.target.value+'.supabase.co' : '')}>
          <option value="">請選擇專案</option>
          {projects.map(p=><option key={p.ref} value={p.ref} disabled={p.status!=='ACTIVE_HEALTHY'}>
            {p.name} · {p.ref}{p.status!=='ACTIVE_HEALTHY'?'（尚未就緒）':''}
          </option>)}
        </select>}
        <p className="break-all">{ref ? '部署目標　'+(selected?.name || '')+' '+ref : '請選擇專案或在下方填入 Project URL。'}</p>
        <p className="text-xs">新專案會產生教師授權碼。舊專案請先在下方填原授權碼。連線測試會建立並結束測試課堂。</p>
        <button type="button" className={button} onClick={deploy}
          disabled={busy || !ref || !token.trim() || (!!projects.length && selected?.status!=='ACTIVE_HEALTHY')}>
          {busy ? '處理中…' : '一鍵部署'}
        </button>
      </>}
      {message && <p role="status" className="font-medium">{message}</p>}
    </div>}
  </div>;
}
