import React, { useEffect, useRef, useState } from 'react';
import { BrandLogo } from '../components/BrandLogo';
import { StudentDrawingPad } from '../components/student/StudentDrawingPad';
import { CloudDrawingRoom, cloudDrawingRequest } from '../shared/cloudDrawing';

interface CloudStudentRoom extends CloudDrawingRoom {
  backgroundUrl: string;
  submitted: boolean;
}

export function CloudDrawingStudentPage({ api, room }: { api: string; room: string }) {
  const storageKey = `soil-drawing-guest-${room}`;
  const [student] = useState(() => {
    try {
      const key = sessionStorage.getItem(storageKey) || crypto.randomUUID();
      sessionStorage.setItem(storageKey, key);
      return key;
    } catch {
      return crypto.randomUUID();
    }
  });
  const [name, setName] = useState('');
  const [joining, setJoining] = useState(false);
  const [status, setStatus] = useState<CloudStudentRoom | null>(null);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState('');
  const [closed, setClosed] = useState(false);
  const pendingUpload = useRef<{ uploadId: string; digest: string } | null>(null);
  const ticket = useRef<Promise<{ uploadId: string; uploadUrl: string; created: number }> | null>(null);

  async function prepareUpload() {
    const uploadId = crypto.randomUUID();
    const created = Date.now();
    const { uploadUrl } = await cloudDrawingRequest<{ uploadUrl: string }>(
      api, 'prepare', { room, uploadId }, { student },
    );
    return { uploadId, uploadUrl, created };
  }

  useEffect(() => {
    if (!status || status.submitted || closed) return;
    const controller = new AbortController();
    let timer: number;
    const checkStatus = async () => {
      if (document.hidden) {
        schedule();
        return;
      }
      try {
        const reply = await cloudDrawingRequest<{ closed: boolean }>(
          api, 'student-state', { room }, { student },
          AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        );
        if (reply.closed) {
          setClosed(true);
          return;
        }
      } catch {
        // 查詢暫時失敗時，保留畫板並在下一次查詢重新同步。
      }
      if (!controller.signal.aborted) schedule();
    };
    const schedule = () => {
      timer = window.setTimeout(checkStatus, 35000 + Math.random() * 20000);
    };
    // Spread signing work over the drawing period, before the class presses submit.
    const warmup = window.setTimeout(() => {
      if (document.hidden || pendingUpload.current || ticket.current) return;
      const request = prepareUpload();
      ticket.current = request;
      request.catch(() => { if (ticket.current === request) ticket.current = null; });
    }, 3000 + Math.random() * 22000);
    schedule();
    return () => {
      controller.abort();
      window.clearTimeout(warmup);
      window.clearTimeout(timer);
    };
  }, [api, room, student, status?.submitted, closed]);

  async function join(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setJoining(true);
    try {
      await new Promise(resolve => setTimeout(resolve, Math.random() * 3500));
      const reply = await cloudDrawingRequest<CloudStudentRoom>(api, 'join', { room, name }, { student });
      setStatus(reply);
      setClosed(reply.closed);
    } catch (err) {
      setError(err instanceof Error ? err.message : '暫時無法加入，請再試一次。');
    } finally {
      setJoining(false);
    }
  }

  async function submit(ink: ArrayBuffer): Promise<string | undefined> {
    setReceipt('');
    try {
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', ink)).toString();
      let uploadId = pendingUpload.current?.digest === digest ? pendingUpload.current.uploadId : '';
      if (!uploadId) {
        const cached = ticket.current;
        ticket.current = null;
        let prepared = await (cached ?? prepareUpload());
        if (Date.now() - prepared.created > 3600000) prepared = await prepareUpload();
        uploadId = prepared.uploadId;
        const form = new FormData();
        form.set('cacheControl', '600');
        form.set('', new Blob([ink], { type: 'image/png' }), 'drawing.png');
        const response = await fetch(prepared.uploadUrl, {
          method: 'PUT', body: form, signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) return '筆跡上傳失敗，筆跡已保留，請重試。';
        pendingUpload.current = { uploadId, digest };
      }
      await cloudDrawingRequest(api, 'commit', { room, uploadId }, { student });
      pendingUpload.current = null;
      setStatus((current) => current && { ...current, submitted: true });
      setReceipt('作品已送達。');
    } catch (err) {
      if (err instanceof Error && err.message.includes('已停止作答')) {
        setClosed(true);
        return err.message;
      }
      return '尚未收到交卷確認，筆跡已保留，請再送一次。';
    }
  }

  return (
    <main className="min-h-screen bg-surface p-5 text-on-surface">
      <div className="mx-auto max-w-xl space-y-5 rounded-2xl bg-surface-lowest p-5 shadow-sm">
        <BrandLogo size="md" />
        <h1 className="font-headline text-2xl font-bold text-primary">{status?.title || '加入大班手繪'}</h1>
        {status ? (
          <>
            <p>{status.prompt}</p>
            {closed && <p role="status">本題已停止作答。</p>}
            <StudentDrawingPad
              draftKey={`soil-ink-${room}-${student}`}
              backgroundDataUrl={status.backgroundUrl}
              disabled={closed}
              submitted={status.submitted}
              onSubmit={submit}
            />
            {receipt && <p role="status" className="font-medium text-primary">{receipt}</p>}
          </>
        ) : (
          <form onSubmit={join} className="space-y-3">
            <label className="block space-y-1">
              <span>姓名或暱稱</span>
              <input required maxLength={24} value={name} onChange={(event) => setName(event.target.value)}
                className="w-full rounded-xl border border-outline-variant bg-surface p-3" />
            </label>
            {error && <p role="alert" className="text-[#93000a]">{error}</p>}
            <button disabled={joining} className="w-full rounded-full bg-primary p-3 text-white disabled:opacity-50">
              {joining ? '正在連線，請稍候…' : '加入課堂'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
