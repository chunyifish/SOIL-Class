import type { StudentViewState } from './shared/types';

type Reply = {
  ok: boolean;
  error?: string;
  state?: StudentViewState;
  studentId?: string;
  submittedTexts?: string[];
  id?: string;
};
type Callback = (result: Reply) => void;
type JoinCallback = (error: Error | null, result?: Reply) => void;
type Payload = Record<string, unknown>;
type EventMap = {
  connect: void;
  disconnect: string;
  connect_error: void;
  reconnect_failed: void;
  'session:state': StudentViewState;
  'session:count': { participantCount?: number };
  'session:ended': void;
};

// The classroom page keeps the same events and acknowledgements as the local transport,
// plus live foreground/background presence reporting and danmaku submission.
export class CloudStudent {
  connected = false;
  io = this;
  private listeners = new Map<string, (value: never) => void>();
  private token: string;
  private publishable = '';
  private state?: StudentViewState;
  private generation = 0;
  private pending = false;
  private danmakuPending = false;
  private refreshing = false;
  private degraded = false;
  private wakeBound = false;
  private timer?: number;
  private failures = 0;
  private focused = typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';
  /** 若後端仍為 v0.6.x 舊版（soil_view 僅接受 r, token）或 PostgREST 尚未重載 schema，遇 404 自動降級相容 */
  private supportsFocusedParam = true;

  private reportPresenceNow = (isFocused: boolean) => {
    this.focused = isFocused;
    if (!this.connected || !this.publishable) return;
    if (!isFocused) {
      if (!this.supportsFocusedParam) return;
      // 離開畫面（切 App／鎖屏／關分頁）：使用 keepalive 立刻回報 focused=false，讓老師端線上人數即時下降（不影響分數）
      try {
        void fetch(this.api + '/rest/v1/rpc/soil_view', {
          method: 'POST',
          keepalive: true,
          headers: { apikey: this.publishable, 'Content-Type': 'application/json' },
          body: JSON.stringify({ r: this.room, token: this.token, focused: false }),
          redirect: 'error',
        }).catch(() => {});
      } catch {
        // ignore
      }
      return;
    }
    if (this.pending || this.refreshing) return;
    window.clearTimeout(this.timer);
    void this.refresh();
  };

  private onVisibilityChange = () => {
    const visible = typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';
    this.reportPresenceNow(visible);
  };

  private onPageHide = () => {
    this.reportPresenceNow(false);
  };

  private onOnline = () => {
    const visible = typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';
    if (visible) this.reportPresenceNow(true);
  };

  constructor(private api: string, private room: string) {
    const key = 'soil-guest:' + api + ':' + room;
    this.token = localStorage.getItem(key) || crypto.randomUUID();
    localStorage.setItem(key, this.token);
    this.connect();
  }

  on<K extends keyof EventMap>(event: K, fn: (value: EventMap[K]) => void) {
    this.listeners.set(event, fn);
  }

  private fire<K extends keyof EventMap>(event: K, value: EventMap[K]) {
    this.listeners.get(event)?.(value as never);
  }

  connect() {
    const current = ++this.generation;
    this.connected = true;
    this.degraded = false;
    this.focused = typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';
    if (!this.wakeBound && typeof document !== 'undefined') {
      this.wakeBound = true;
      document.addEventListener('visibilitychange', this.onVisibilityChange);
      window.addEventListener('pagehide', this.onPageHide);
      window.addEventListener('online', this.onOnline);
    }
    queueMicrotask(() => {
      if (current === this.generation) this.fire('connect', undefined);
    });
    return this;
  }

  disconnect() {
    this.generation++;
    this.connected = false;
    this.refreshing = false;
    this.degraded = false;
    if (this.wakeBound && typeof document !== 'undefined') {
      this.wakeBound = false;
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      window.removeEventListener('pagehide', this.onPageHide);
      window.removeEventListener('online', this.onOnline);
    }
    window.clearTimeout(this.timer);
    return this;
  }

  private ended() {
    this.disconnect();
    this.fire('session:ended', undefined);
  }

  private schedule(delayMs?: number) {
    window.clearTimeout(this.timer);
    if (this.connected && this.publishable) {
      // 停留背景時放慢輪詢頻率，節省電量與流量
      const baseDelay = this.focused ? 2800 + Math.random() * 1400 : 15000 + Math.random() * 3000;
      const waitMs = delayMs ?? baseDelay;
      this.timer = window.setTimeout(() => this.refresh(), waitMs);
    }
  }

  private async refresh() {
    if (this.pending || this.refreshing || !this.connected || !this.publishable) return;
    const current = this.generation;
    this.refreshing = true;
    let nextDelay: number | undefined;
    const isFocused = typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';
    this.focused = isFocused;
    try {
      const payload = this.supportsFocusedParam
        ? { r: this.room, token: this.token, focused: isFocused }
        : { r: this.room, token: this.token };
      let res = await fetch(this.api + '/rest/v1/rpc/soil_view', {
        method: 'POST',
        headers: { apikey: this.publishable, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      if (res.status === 404 && this.supportsFocusedParam) {
        // 自動相容尚未升級至 v0.7 加分版的 Supabase 專案（或 PostgREST 快取尚未刷新）
        this.supportsFocusedParam = false;
        res = await fetch(this.api + '/rest/v1/rpc/soil_view', {
          method: 'POST',
          headers: { apikey: this.publishable, 'Content-Type': 'application/json' },
          body: JSON.stringify({ r: this.room, token: this.token }),
          signal: AbortSignal.timeout(10000),
          redirect: 'error',
        });
      }
      if (res.status === 401 || res.status === 403) {
        if (current === this.generation) {
          this.publishable = '';
          this.disconnect();
          this.fire('disconnect', 'network');
          const retry = this.generation;
          this.timer = window.setTimeout(() => {
            if (retry === this.generation) this.connect();
          }, 2500);
        }
        return;
      }
      if (!res.ok) throw Error();
      const view = await res.json();
      if (current !== this.generation) return;
      if (view.ended) return this.ended();
      this.failures = 0;
      this.degraded = false;
      this.state = view;
      this.fire('session:state', view);
    } catch {
      if (current === this.generation) {
        this.failures++;
        if (this.failures >= 2 && !this.degraded) {
          this.degraded = true;
          this.fire('disconnect', 'network');
        }
        nextDelay = Math.min(7000, 1500 * this.failures) + Math.random() * 1000;
      }
    } finally {
      if (current === this.generation) {
        this.refreshing = false;
        this.schedule(nextDelay);
      }
    }
  }

  private async send(op: 'join' | 'submit', input: Payload): Promise<Reply> {
    if (this.pending || !this.connected) return { ok: false, error: '請稍候再送出。' };
    const active = this.state?.activeQuestion;
    const { ink, ...fields } = input;
    const payload = JSON.stringify({
      room: this.room,
      request: crypto.randomUUID(),
      questionId: active?.question.id,
      roundNumber: active?.roundNumber,
      ...fields,
    });
    let body: string | FormData = payload;
    const headers = new Headers({ 'x-soil-student': this.token });
    if (ink instanceof ArrayBuffer) {
      body = new FormData();
      body.set('payload', payload);
      body.set('image', new Blob([ink], { type: 'image/png' }), 'ink.png');
    } else {
      headers.set('content-type', 'application/json');
    }
    this.pending = true;
    const current = ++this.generation;
    try {
      for (let attempt = 0; ; attempt++) {
        try {
          const res = await fetch(this.api + '/functions/v1/soil-class/' + op, {
            method: 'POST',
            headers,
            body,
            signal: AbortSignal.timeout(12000),
            redirect: 'error',
          });
          if (res.status === 429 || res.status >= 500) throw Error();
          const data = await res.json();
          if (current !== this.generation) return { ok: false };
          if (data.ended) {
            this.ended();
            return { ok: false, error: '課堂已結束。' };
          }
          if (!res.ok) return { ok: false, error: data.error || '無法送出，請重試。' };
          if (op === 'join') {
            this.state = data.state;
            this.publishable = data.publishable;
            this.failures = 0;
          }
          return { ...data, ok: true };
        } catch (e) {
          if (current !== this.generation || attempt >= 2) throw e;
          await new Promise((resolve) =>
            setTimeout(resolve, (400 + Math.random() * 600) * 2 ** attempt)
          );
        }
      }
    } finally {
      this.pending = false;
      if (this.publishable && current === this.generation) this.schedule();
    }
  }

  /** 發送課堂彈幕（獨立於作答鎖定，避免與送出答案互相阻塞） */
  async sendDanmaku(content: string): Promise<Reply> {
    if (this.danmakuPending || !this.connected) return { ok: false, error: '請稍候再送出彈幕。' };
    this.danmakuPending = true;
    try {
      const res = await fetch(this.api + '/functions/v1/soil-class/danmaku', {
        method: 'POST',
        headers: {
          'x-soil-student': this.token,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ room: this.room, content }),
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      const data = await res.json();
      if (data.ended) {
        this.ended();
        return { ok: false, error: '課堂已結束。' };
      }
      if (!res.ok) return { ok: false, error: data.error || '彈幕送出失敗。' };
      return { ...data, ok: true };
    } catch {
      return { ok: false, error: '網路忙碌，彈幕未送出。' };
    } finally {
      this.danmakuPending = false;
    }
  }

  timeout(_ms: number) {
    return {
      emit: (_event: string, p: Payload, cb: JoinCallback) => {
        this.send('join', { roomCode: p.roomCode, name: p.name }).then(
          (v) => cb(null, v),
          () => cb(Error('timeout'))
        );
      },
      emitWithAck: (_event: string, p: Payload) => this.send('submit', p),
    };
  }

  emit(_event: string, p: Payload, cb: Callback) {
    this.send('submit', p).then(cb, () => cb({ ok: false, error: '連線中斷，請確認收件狀態。' }));
  }
}
