import { DrawingResponse } from './types';

export interface CloudDrawingRoom {
  roomId: string;
  title: string;
  prompt: string;
  openedAt: string;
  closed: boolean;
}

export interface CloudDrawingStatus extends CloudDrawingRoom {
  joined: number;
  submitted: number;
}

export interface CloudDrawingGallery extends CloudDrawingStatus {
  backgroundUrl: string;
  drawings: DrawingResponse[];
}

export function cloudDrawingProjectUrl(value: string): string {
  const url = new URL(value.trim());
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  const supabase = url.protocol === 'https:' && /^[a-z0-9]{20}\.supabase\.co$/.test(url.hostname) && !url.port;
  if ((!local && !supabase) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('請填寫 Supabase Project URL，例如 https://你的專案.supabase.co。');
  }
  return url.origin;
}

export async function cloudDrawingRequest<T>(
  projectUrl: string,
  action: string,
  payload: object | FormData,
  credential: { teacher: string } | { student: string },
  signal?: AbortSignal,
): Promise<T> {
  const headers = new Headers('teacher' in credential
    ? { 'x-soil-teacher': credential.teacher }
    : { 'x-soil-student': credential.student });
  const multipart = payload instanceof FormData;
  if (!multipart) headers.set('Content-Type', 'application/json');
  const retryable = ['join', 'prepare', 'commit'].includes(action) && !signal;
  let response: Response;
  for (let attempt = 0; ; attempt++) {
    try {
      response = await fetch(`${projectUrl}/functions/v1/soil-drawing/${action}`, {
        method: 'POST',
        redirect: 'error',
        headers,
        body: multipart ? payload : JSON.stringify(payload),
        signal: signal ?? AbortSignal.timeout(12000),
      });
      if (!retryable || attempt >= 2 || (response.status !== 429 && response.status < 500)) break;
      await response.body?.cancel();
    } catch (error) {
      if (!retryable || attempt >= 2) throw error;
    }
    await new Promise(resolve => setTimeout(resolve, (400 + Math.random() * 600) * 2 ** attempt));
  }
  const result = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok) throw new Error(result?.error || '暫時無法連上大班手繪服務。');
  if (!result) throw new Error('雲端服務沒有傳回作答資料。');
  return result;
}

export function makeCloudDrawingLink(studentPage: string, api: string, room: string): string {
  const url = new URL(studentPage.trim());
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  if ((!local && url.protocol !== 'https:') || url.username || url.password) {
    throw new Error('學生頁必須使用 HTTPS 公開網址。');
  }
  url.hash = '';
  url.search = new URLSearchParams({ drawing: room, api }).toString();
  return url.href;
}
