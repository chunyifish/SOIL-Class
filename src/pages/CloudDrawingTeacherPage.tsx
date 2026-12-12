import React, { useCallback, useEffect, useState } from 'react';
import { BrandLogo } from '../components/BrandLogo';
import { ResultsPanel } from '../components/overlay/ResultsPanel';
import { ScreenSnipOverlay } from '../components/overlay/ScreenSnipOverlay';
import {
  CloudDrawingGallery, CloudDrawingRoom, CloudDrawingStatus,
  cloudDrawingProjectUrl, cloudDrawingRequest, makeCloudDrawingLink,
} from '../shared/cloudDrawing';
import { ActiveQuestionState, DisplayInfo } from '../shared/types';

const input = 'w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-on-surface';
const primary = 'rounded-full bg-primary px-5 py-2 font-semibold text-white disabled:opacity-45';
const secondary = 'rounded-full bg-surface-container px-5 py-2 font-semibold text-on-surface disabled:opacity-45';
const defaultProject = 'https://hinfmupesrivsjecbtln.supabase.co';
const defaultStudentPage = 'https://soil-class-drawing-pilot.chunyifish.chatgpt.site';

async function prepareSlide(source: string) {
  const original = await (await fetch(source)).blob();
  if (original.size <= 200 * 1024) return original;
  const image = await createImageBitmap(original);
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (context) context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  if (!context) return original;
  const reduced = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.76));
  return reduced && reduced.size < original.size ? reduced : original;
}

export function CloudDrawingTeacherPage() {
  const [project, setProject] = useState('');
  const [savedProject, setSavedProject] = useState('');
  const [studentPage, setStudentPage] = useState(defaultStudentPage);
  const [savedKey, setSavedKey] = useState('');
  const [enteredKey, setEnteredKey] = useState('');
  const [remember, setRemember] = useState(true);
  const [loadingKey, setLoadingKey] = useState(true);
  const [keyNotice, setKeyNotice] = useState('');
  const standardPage = studentPage === defaultStudentPage;
  const useSaved = standardPage && project === savedProject && Boolean(savedKey);
  const teacher = useSaved ? savedKey : enteredKey.trim();
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [displayId, setDisplayId] = useState<number>();
  const [raw, setRaw] = useState<string | null>(null);
  const [background, setBackground] = useState('');
  const [classroom, setClassroom] = useState<{ id: string; api: string; joinUrl: string } | null>(null);
  const [status, setStatus] = useState<CloudDrawingStatus | null>(null);
  const [stale, setStale] = useState(false);
  const [gallery, setGallery] = useState<CloudDrawingGallery | null>(null);
  const [page, setPage] = useState(0);
  const [qr, setQr] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    window.soilAPI?.drawingKey('load').then(profile => {
      if (!active || !profile) return;
      const [url, key] = profile.includes('\n') ? profile.split('\n') : [defaultProject, profile];
      setProject(url);
      setSavedProject(url);
      setSavedKey(key);
    }).catch(() => {
      if (active) setKeyNotice('無法讀取本機授權碼，請重新輸入。');
    }).finally(() => { if (active) setLoadingKey(false); });
    return () => { active = false; };
  }, []);

  async function forgetKey() {
    setPending(true);
    try {
      await window.soilAPI!.drawingKey('clear');
      setSavedKey('');
      setSavedProject('');
      setProject('');
      setEnteredKey('');
      setKeyNotice('已清除這台電腦上的授權碼。');
      setError('');
    } catch {
      setKeyNotice('清除失敗，請稍後再試。');
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    window.soilAPI?.getDisplays().then((list) => {
      setDisplays(list);
      setDisplayId(list[0]?.id);
    }).catch(() => setError('暫時無法列出螢幕。'));
  }, []);

  useEffect(() => {
    if (!classroom) return;
    let mounted = true;
    let timer: number;
    const refresh = async () => {
      try {
        const result = await cloudDrawingRequest<CloudDrawingStatus>(
          classroom.api, 'teacher-state', { roomId: classroom.id }, { teacher },
        );
        if (mounted) {
          setStatus(current => current?.closed && !result.closed ? current : result);
          setStale(false);
          if (result.closed) return;
        }
      } catch {
        if (mounted) setStale(true);
      }
      if (mounted) timer = window.setTimeout(refresh, 1750);
    };
    void refresh();
    window.soilAPI?.generateQrDataUrl(classroom.joinUrl)
      .then((value) => { if (mounted) setQr(value); })
      .catch(() => { if (mounted) setError('QR Code 暫時無法產生，可先使用加入連結。'); });
    return () => {
      mounted = false;
      window.clearTimeout(timer);
    };
  }, [classroom, teacher]);

  const cancelCrop = useCallback(() => setRaw(null), []);

  async function capture() {
    if (displayId === undefined) return;
    try {
      const image = await window.soilAPI?.captureScreen(displayId);
      if (!image) throw new Error('暫時無法截圖，請確認選擇的螢幕。');
      setRaw(image);
    } catch (err) {
      setError(err instanceof Error ? err.message : '螢幕截圖失敗。');
    }
  }

  async function createRoom(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const api = cloudDrawingProjectUrl(project);
      makeCloudDrawingLink(studentPage, api, 'preview');
      const form = new FormData();
      form.set('title', title);
      form.set('prompt', prompt);
      form.set('background', await prepareSlide(background), 'slide.jpg');
      const response = await cloudDrawingRequest<CloudDrawingRoom & { joinToken: string }>(
        api, 'create', form, { teacher },
      );
      setKeyNotice('');
      if (standardPage && api.startsWith('https://') && !useSaved && remember) {
        try {
          await window.soilAPI!.drawingKey('save', api === defaultProject ? teacher : api + '\n' + teacher);
          setKeyNotice('授權碼已加密儲存，下次可直接派題。');
        } catch {
          setKeyNotice('已派題，但本機無法保存授權碼，下次請重新輸入。');
        }
      }
      setClassroom({ id: response.roomId, api, joinUrl: makeCloudDrawingLink(studentPage, api, response.joinToken) });
      setStatus({ ...response, joined: 0, submitted: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : '派題失敗，請再試一次。');
    } finally {
      setPending(false);
    }
  }

  async function showGallery(targetPage = 0) {
    if (!classroom) return;
    setPending(true);
    setError('');
    try {
      const result = await cloudDrawingRequest<CloudDrawingGallery>(
        classroom.api, 'teacher-state', { roomId: classroom.id, page: targetPage }, { teacher },
      );
      setGallery(result);
      setPage(targetPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : '暫時無法取得作品。');
    } finally {
      setPending(false);
    }
  }

  async function stop() {
    if (!classroom) return;
    setPending(true);
    setError('');
    try {
      await cloudDrawingRequest(classroom.api, 'close', { roomId: classroom.id }, { teacher });
      setStatus((current) => current && { ...current, closed: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : '暫時無法停止作答。');
    } finally {
      setPending(false);
    }
  }

  const activeQuestion: ActiveQuestionState | null = gallery ? {
    question: { id: `${gallery.roomId}-${page}`, type: 'drawing', title: gallery.prompt },
    status: status?.closed ? 'closed' : 'collecting',
    screenshotDataUrl: gallery.backgroundUrl,
    startedAt: gallery.openedAt,
    roundNumber: 1,
    showCorrectAnswer: false,
    mcqResponses: [],
    textResponses: [],
    pinResponses: [],
    drawingResponses: gallery.drawings,
  } : null;

  return (
    <main className="min-h-screen bg-surface p-6 text-on-surface">
      <div className="mx-auto max-w-xl space-y-5 rounded-2xl bg-surface-lowest p-6 shadow-sm">
        <header className="flex items-center justify-between">
          <BrandLogo size="md" />
          <a href="#/dashboard" className="text-sm text-primary">回小班主畫面</a>
        </header>
        <h1 className="font-headline text-2xl font-bold text-primary">大班手繪測試</h1>
        {!classroom ? (
          <form onSubmit={createRoom}>
            <fieldset disabled={pending || loadingKey} className="space-y-3">
            {!useSaved && <label className="block">自己的 Supabase Project URL
              <input required type="url" placeholder="https://你的專案代碼.supabase.co" className={input} value={project}
                onChange={e => { setProject(e.target.value); setEnteredKey(''); }} />
            </label>}
            {loadingKey ? <p>讀取授權設定中…</p> : useSaved ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-surface p-3">
                <span>已記住教師授權碼<br /><small>{savedProject}</small></span>
                <button type="button" onClick={forgetKey} className={secondary}>清除並重新輸入</button>
              </div>
            ) : (
              <>
                <label className="block">大班教師授權碼
                  <input required type="password" autoComplete="off" className={input} value={enteredKey}
                    onChange={(e) => setEnteredKey(e.target.value)} />
                </label>
                {standardPage && !project.startsWith('http:') ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
                    記住專案與授權碼（共用電腦請取消勾選）
                  </label>
                ) : <p className="text-sm">自訂連線請另輸入授權碼，僅供本次使用。</p>}
              </>
            )}
            <label className="block">課堂名稱
              <input required maxLength={60} className={input} value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="block">手繪題目
              <input required maxLength={160} className={input} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            </label>
            <label className="block">截圖螢幕
              <select className={input} value={displayId ?? ''} onChange={(e) => setDisplayId(Number(e.target.value))}>
                {displays.map((display) => <option key={display.id} value={display.id}>{display.label}</option>)}
              </select>
            </label>
            <details className="text-sm">
              <summary className="cursor-pointer text-primary">進階設定（{standardPage ? '使用共用學生頁' : '自訂學生頁'}）</summary>
              <label className="block mt-2">學生頁公開網址
                <input required type="url" className={input} value={studentPage}
                  onChange={e => { setStudentPage(e.target.value); setEnteredKey(''); }} />
              </label>
              <button type="button" className={secondary} onClick={() => {
                if (savedProject) setProject(savedProject);
                setStudentPage(defaultStudentPage);
                setEnteredKey('');
              }}>還原預設網址</button>
            </details>
            {background && <img src={background} alt="已框選的投影片底圖" className="max-h-44 rounded-xl object-contain" />}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={capture} disabled={pending || displayId === undefined} className={secondary}>框選截圖</button>
              <button disabled={pending || !background} className={primary}>{pending ? '派題中…' : '建立課堂並派題'}</button>
            </div>
            </fieldset>
          </form>
        ) : (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold">{status?.title}</h2>
            <p>{status?.prompt}</p>
            {qr && !status?.closed && <img className="mx-auto w-full max-w-[300px]" src={qr} alt="學生加入課堂 QR Code" />}
            {!status?.closed && <a href={classroom.joinUrl} className="block break-all text-sm text-primary underline">{classroom.joinUrl}</a>}
            <p role="status">已加入 {status?.joined ?? 0} 人・已收到 {status?.submitted ?? 0} 份作品{status?.closed ? '・已停止作答' : ''}</p>
            {stale && <p role="alert">收件統計暫時無法更新，畫面保留上次人數，正在重新連線。</p>}
            {!status?.closed && <p className="text-sm">請等學生看到「作品已送達」再停止作答。集中交卷時，收件可能需要數秒。</p>}
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void showGallery()} disabled={pending} className={primary}>顯示作品</button>
              <button onClick={() => void stop()} disabled={pending || status?.closed} className={secondary}>停止作答</button>
            </div>
          </section>
        )}
        {keyNotice && <p role="status" className="text-sm">{keyNotice}</p>}
        {error && <p role="alert" className="text-[#93000a]">{error}</p>}
      </div>
      <ScreenSnipOverlay
        fullScreenshotUrl={raw}
        onConfirmCrop={(value) => { setBackground(value); setRaw(null); }}
        onCancel={cancelCrop}
      />
      <ResultsPanel
        visible={Boolean(gallery)}
        activeQuestion={activeQuestion}
        participantCount={status?.joined ?? 0}
        drawingResponseCount={gallery?.submitted}
        readOnly
        onMinimize={() => setGallery(null)}
        onHoverChange={() => {}}
        drawingNavigation={gallery && gallery.submitted > 12 && (
          <div className="flex items-center justify-center gap-3">
            <button disabled={pending || page === 0} onClick={() => void showGallery(page - 1)} className={secondary}>上一頁</button>
            <span>第 {page + 1} 頁</span>
            <button disabled={pending || (page + 1) * 12 >= gallery.submitted} onClick={() => void showGallery(page + 1)} className={secondary}>下一頁</button>
          </div>
        )}
      />
    </main>
  );
}
