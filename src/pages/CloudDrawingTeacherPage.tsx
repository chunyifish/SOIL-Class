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
  const [studentPage, setStudentPage] = useState('');
  const [teacher, setTeacher] = useState('');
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
          <form onSubmit={createRoom} className="space-y-3">
            <label className="block">Supabase Project URL
              <input required type="url" className={input} value={project} onChange={(e) => setProject(e.target.value)} />
            </label>
            <label className="block">學生頁公開網址
              <input required type="url" className={input} value={studentPage} onChange={(e) => setStudentPage(e.target.value)} />
            </label>
            <label className="block">大班教師授權碼
              <input required type="password" className={input} value={teacher} onChange={(e) => setTeacher(e.target.value)} />
            </label>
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
            {background && <img src={background} alt="已框選的投影片底圖" className="max-h-44 rounded-xl object-contain" />}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={capture} disabled={pending || displayId === undefined} className={secondary}>框選截圖</button>
              <button disabled={pending || !background} className={primary}>{pending ? '派題中…' : '建立課堂並派題'}</button>
            </div>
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
