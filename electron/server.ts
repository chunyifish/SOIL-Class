import http from 'http';
import path from 'path';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer, Socket } from 'socket.io';
import {
  ActiveQuestionState,
  ConnectionInfo,
  DRAWING_CANVAS_HEIGHT,
  DRAWING_CANVAS_WIDTH,
  DRAWING_MAX_BYTES,
  PreviousRoundSummary,
  Question,
  SessionSnapshot,
  StudentParticipant,
  StudentViewState,
  WORDCLOUD_MAX_SUBMISSIONS,
} from '../src/shared/types';
import { getLocalLanIp, TunnelManager } from './tunnel';

function generateRoomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function parseImageDataUrl(
  dataUrl: string
): { buffer: Buffer; mime: string; ext: string } | null {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  const mime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return {
    buffer: Buffer.from(match[2], 'base64'),
    mime,
    ext,
  };
}

export class ClassroomServer {
  private app = express();
  private httpServer: http.Server | null = null;
  private io: SocketIOServer | null = null;
  private tunnel = new TunnelManager();
  private staticDir: string;
  private onSnapshot: (snapshot: SessionSnapshot) => void;

  private isRunning = false;
  private courseName = 'SOIL 互動課堂';
  private roster: string[] = [];
  private participants = new Map<string, StudentParticipant>();
  private socketToStudent = new Map<string, string>();
  private joinTokens = new Map<string, string>();
  private activeQuestion: ActiveQuestionState | null = null;
  private historyCount = 0;

  /** 記憶體二進位圖片快取：截圖與手繪改走 HTTP 端點快取傳輸，避免 Socket/IPC 重複序列化 Base64 */
  private mediaStore = new Map<string, { buffer: Buffer; mime: string }>();
  private activeScreenshotMediaFile: string | null = null;
  private studentDrawingMediaFiles = new Map<string, string>();

  /** 高併發節流計時器：合併老師端畫面更新與學生端線上人數推送 */
  private teacherSnapshotTimer: NodeJS.Timeout | null = null;
  private participantCountTimer: NodeJS.Timeout | null = null;
  private lastBroadcastedCount = -1;

  private connection: ConnectionInfo = {
    port: 4567,
    roomCode: generateRoomCode(),
    lanUrl: '',
    publicUrl: null,
    tunnelStatus: 'idle',
    activeUrlMode: 'public',
  };

  constructor(staticDir: string, onSnapshot: (snapshot: SessionSnapshot) => void) {
    this.staticDir = staticDir;
    this.onSnapshot = onSnapshot;
    this.setupExpress();
  }

  private setupExpress(): void {
    this.app.use(cors());
    this.app.use(express.json({ limit: '10mb' }));

    this.app.get('/api/health', (_req, res) => {
      res.json({
        ok: true,
        isRunning: this.isRunning,
        courseName: this.courseName,
        roomCode: this.connection.roomCode,
        participantCount: this.getConnectedCount(),
      });
    });

    this.app.get('/api/media/:filename', (req, res) => {
      const item = this.mediaStore.get(req.params.filename);
      if (!item) {
        res.status(404).end();
        return;
      }
      res.setHeader('Content-Type', item.mime);
      res.setHeader('Cache-Control', 'public, max-age=3600, immutable');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.send(item.buffer);
    });

    this.app.use(
      express.static(this.staticDir, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
          }
        },
      })
    );

    this.app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(this.staticDir, 'index.html'));
    });
  }

  private getConnectedCount(): number {
    let count = 0;
    for (const p of this.participants.values()) {
      if (p.connected) count++;
    }
    return count;
  }

  getSnapshot(): SessionSnapshot {
    return {
      isRunning: this.isRunning,
      courseName: this.courseName,
      roster: [...this.roster],
      participants: Array.from(this.participants.values()),
      activeQuestion: this.activeQuestion,
      historyCount: this.historyCount,
      connection: { ...this.connection },
    };
  }

  private storeMediaDataUrl(dataUrl: string, prefix: string): string | null {
    const parsed = parseImageDataUrl(dataUrl);
    if (!parsed) return null;
    const filename = `${prefix}-${makeId('m')}.${parsed.ext}`;
    this.mediaStore.set(filename, { buffer: parsed.buffer, mime: parsed.mime });
    return filename;
  }

  private getLocalMediaUrl(filename: string): string {
    return `http://127.0.0.1:${this.connection.port}/api/media/${filename}`;
  }

  private getPublicMediaUrl(filename: string): string {
    return `/api/media/${filename}`;
  }

  private clearDrawingMedia(): void {
    for (const filename of this.studentDrawingMediaFiles.values()) {
      this.mediaStore.delete(filename);
    }
    this.studentDrawingMediaFiles.clear();
  }

  private clearActiveQuestionMedia(): void {
    if (this.activeScreenshotMediaFile) {
      this.mediaStore.delete(this.activeScreenshotMediaFile);
      this.activeScreenshotMediaFile = null;
    }
    this.clearDrawingMedia();
  }

  private clearPendingTimers(): void {
    if (this.teacherSnapshotTimer) {
      clearTimeout(this.teacherSnapshotTimer);
      this.teacherSnapshotTimer = null;
    }
    if (this.participantCountTimer) {
      clearTimeout(this.participantCountTimer);
      this.participantCountTimer = null;
    }
  }

  private notifyTeacher(immediate = false): void {
    if (immediate) {
      if (this.teacherSnapshotTimer) {
        clearTimeout(this.teacherSnapshotTimer);
        this.teacherSnapshotTimer = null;
      }
      this.onSnapshot(this.getSnapshot());
      return;
    }
    if (this.teacherSnapshotTimer) return;
    this.teacherSnapshotTimer = setTimeout(() => {
      this.teacherSnapshotTimer = null;
      this.onSnapshot(this.getSnapshot());
    }, 150);
  }

  private scheduleParticipantCountBroadcast(): void {
    if (!this.io) return;
    if (this.participantCountTimer) return;
    this.participantCountTimer = setTimeout(() => {
      this.participantCountTimer = null;
      if (!this.io) return;
      const count = this.getConnectedCount();
      if (count !== this.lastBroadcastedCount) {
        this.lastBroadcastedCount = count;
        this.io.emit('session:count', { participantCount: count });
      }
    }, 800);
  }

  private buildStudentState(studentId?: string, overrideSubmitted?: boolean): StudentViewState {
    let mySubmitted: boolean | undefined = overrideSubmitted;
    let mySubmittedTexts: string[] | undefined;
    if (studentId && this.activeQuestion) {
      const aq = this.activeQuestion;
      if (aq.question.type === 'wordcloud' || aq.question.type === 'short_answer') {
        mySubmittedTexts = aq.textResponses
          .filter((r) => r.studentId === studentId)
          .map((r) => r.text);
      }
      if (mySubmitted === undefined) {
        if (aq.question.type === 'mcq') {
          mySubmitted = aq.mcqResponses.some((r) => r.studentId === studentId);
        } else if (aq.question.type === 'drawing') {
          mySubmitted = aq.drawingResponses.some((r) => r.studentId === studentId);
        } else if (aq.question.type === 'pin') {
          mySubmitted = aq.pinResponses.some((r) => r.studentId === studentId);
        } else {
          mySubmitted = (mySubmittedTexts?.length || 0) > 0;
        }
      }
    } else if (mySubmitted === undefined && studentId) {
      mySubmitted = false;
    }

    const studentScreenshotUrl = this.activeScreenshotMediaFile
      ? this.getPublicMediaUrl(this.activeScreenshotMediaFile)
      : this.activeQuestion?.screenshotDataUrl;

    return {
      connected: true,
      courseName: this.courseName,
      roomCode: this.connection.roomCode,
      participantCount: this.getConnectedCount(),
      activeQuestion: this.activeQuestion
        ? {
            question: this.activeQuestion.question,
            status: this.activeQuestion.status,
            roundNumber: this.activeQuestion.roundNumber,
            screenshotDataUrl: studentScreenshotUrl,
            showCorrectAnswer: this.activeQuestion.showCorrectAnswer,
          }
        : null,
      mySubmitted,
      mySubmittedTexts,
    };
  }

  /** 僅於題目生命週期異動（出題、停答、重開、切正解、結束本題）單次廣播輕量狀態給全班 */
  private broadcastQuestionStateToAll(resetSubmitted: boolean): void {
    this.notifyTeacher(true);
    if (!this.io) return;
    const sharedState = this.buildStudentState(undefined, resetSubmitted ? false : undefined);
    this.lastBroadcastedCount = sharedState.participantCount;
    this.io.emit('session:state', sharedState);
  }

  private listenOnAvailablePort(preferredPort: number): Promise<number> {
    return new Promise((resolve, reject) => {
      const server = http.createServer(this.app);
      server.keepAliveTimeout = 65000;
      server.headersTimeout = 66000;
      server.once('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE' && preferredPort !== 0) {
          this.listenOnAvailablePort(0).then(resolve).catch(reject);
        } else {
          reject(err);
        }
      });
      server.listen(preferredPort, '0.0.0.0', () => {
        this.httpServer = server;
        const addr = server.address();
        const actualPort = typeof addr === 'object' && addr ? addr.port : preferredPort;
        resolve(actualPort);
      });
    });
  }

  /** 程式啟動時於背景預熱本機 HTTP 伺服器與 Cloudflare 公網通道，大幅縮短按「開始上課」後等待 DNS 生效的時間 */
  async prewarm(preferredPort = 4567): Promise<void> {
    if (this.isRunning || this.httpServer) return;
    try {
      const port = await this.listenOnAvailablePort(preferredPort);
      const lanIp = getLocalLanIp();
      this.connection = {
        port,
        roomCode: generateRoomCode(),
        lanUrl: `http://${lanIp}:${port}`,
        publicUrl: null,
        tunnelStatus: 'starting',
        tunnelError: undefined,
        activeUrlMode: 'public',
      };
      this.startTunnel();
      this.notifyTeacher(true);
    } catch (err) {
      console.warn('[Prewarm] 背景預熱失敗，將於開始上課時重試:', err);
    }
  }

  hasActiveResources(): boolean {
    return Boolean(this.isRunning || this.httpServer || this.tunnel.getStatus() !== 'idle');
  }

  async startSession(
    className: string,
    roster: string[] = [],
    preferredPort = 4567
  ): Promise<SessionSnapshot> {
    if (this.isRunning) {
      await this.stopSession();
    }

    this.courseName = className.trim() || 'SOIL 互動課堂';
    this.roster = roster.map((s) => s.trim()).filter(Boolean);
    this.participants.clear();
    this.socketToStudent.clear();
    this.joinTokens.clear();
    this.clearPendingTimers();
    this.clearActiveQuestionMedia();
    this.mediaStore.clear();
    this.lastBroadcastedCount = -1;
    this.activeQuestion = null;
    this.historyCount = 0;

    const canReusePrewarm =
      Boolean(this.httpServer) &&
      (this.connection.tunnelStatus === 'ready' || this.connection.tunnelStatus === 'starting');

    const roomCode = generateRoomCode();
    if (canReusePrewarm) {
      this.connection.roomCode = roomCode;
      if (this.connection.tunnelStatus === 'ready' && this.connection.publicUrl) {
        this.connection.activeUrlMode = 'public';
      }
    } else {
      // 若先前預熱失敗或尚未啟動，重新建立本機伺服器與公網通道
      await this.stopSession();
      const port = await this.listenOnAvailablePort(preferredPort);
      const lanIp = getLocalLanIp();
      this.connection = {
        port,
        roomCode,
        lanUrl: `http://${lanIp}:${port}`,
        publicUrl: null,
        tunnelStatus: 'starting',
        tunnelError: undefined,
        activeUrlMode: 'public',
      };
    }

    if (!this.io) {
      this.io = new SocketIOServer(this.httpServer!, {
        cors: { origin: '*' },
        maxHttpBufferSize: 10e6,
        pingInterval: 10000,
        pingTimeout: 12000,
        perMessageDeflate: false,
      });

      this.io.on('connection', (socket) => this.handleSocketConnection(socket));
    }

    this.isRunning = true;
    if (!canReusePrewarm) {
      this.startTunnel();
    }
    this.notifyTeacher(true);
    return this.getSnapshot();
  }

  startTunnel(): void {
    if (!this.httpServer) return;
    this.tunnel.start(this.connection.port, {
      onStatus: (status, url, error) => {
        this.connection.tunnelStatus = status;
        this.connection.publicUrl = url;
        this.connection.tunnelError = error;
        if (status === 'ready' && url) {
          this.connection.activeUrlMode = 'public';
        } else if (status === 'error') {
          this.connection.activeUrlMode = 'lan';
        }
        this.notifyTeacher(true);
      },
    });
  }

  setUrlMode(mode: 'public' | 'lan'): SessionSnapshot {
    this.connection.activeUrlMode = mode;
    this.notifyTeacher(true);
    return this.getSnapshot();
  }

  async stopSession(keepTunnelAlive = false): Promise<SessionSnapshot> {
    this.clearPendingTimers();

    // 若只是結束本堂課且主視窗仍開著，保留已打通的公網通道與本機 HTTP（僅踢出舊學生並輪換課堂代碼），讓下一節課 0 秒秒開！
    const canKeepWarm =
      keepTunnelAlive &&
      Boolean(this.httpServer) &&
      (this.connection.tunnelStatus === 'ready' || this.connection.tunnelStatus === 'starting');

    // 1) 先在通道仍開啟時廣播下課訊號，並短暫等候讓 4G/5G 手機收到 WebSocket 封包
    if (this.io) {
      this.io.emit('session:ended');
      await new Promise((r) => setTimeout(r, 320));
      if (canKeepWarm) {
        // 僅中斷所有學生連線，不可呼叫 io.close()（io.close 會連帶關閉底層 httpServer）
        this.io.disconnectSockets(true);
      } else {
        await new Promise<void>((resolve) => {
          this.io!.close(() => resolve());
        });
        this.io = null;
      }
    }

    this.isRunning = false;
    this.activeQuestion = null;
    this.clearActiveQuestionMedia();
    this.mediaStore.clear();
    this.lastBroadcastedCount = -1;
    this.participants.clear();
    this.socketToStudent.clear();
    this.joinTokens.clear();

    if (canKeepWarm) {
      this.connection.roomCode = generateRoomCode();
      this.notifyTeacher(true);
      return this.getSnapshot();
    }

    // 2) 完整關閉公網通道與本機 HTTP 伺服器
    this.tunnel.stop();

    if (this.httpServer) {
      await new Promise<void>((resolve) => {
        this.httpServer!.close(() => resolve());
      });
      this.httpServer = null;
    }

    this.connection.tunnelStatus = 'idle';
    this.connection.publicUrl = null;
    this.connection.tunnelError = undefined;
    this.notifyTeacher(true);
    return this.getSnapshot();
  }

  launchQuestion(question: Question, screenshotDataUrl?: string): SessionSnapshot {
    if (!this.isRunning) return this.getSnapshot();
    this.historyCount++;
    this.clearActiveQuestionMedia();

    let resolvedTeacherScreenshot = screenshotDataUrl;
    if (screenshotDataUrl) {
      const storedFile = this.storeMediaDataUrl(screenshotDataUrl, 'q');
      if (storedFile) {
        this.activeScreenshotMediaFile = storedFile;
        resolvedTeacherScreenshot = this.getLocalMediaUrl(storedFile);
      }
    }

    this.activeQuestion = {
      question: { ...question },
      status: 'collecting',
      screenshotDataUrl: resolvedTeacherScreenshot,
      startedAt: new Date().toISOString(),
      roundNumber: 1,
      showCorrectAnswer: false,
      mcqResponses: [],
      textResponses: [],
      pinResponses: [],
      drawingResponses: [],
    };
    this.broadcastQuestionStateToAll(true);
    return this.getSnapshot();
  }

  /** 同題再做一次（Peer Instruction 二輪作答，保留上輪統計供對照，並沿用既有截圖快取） */
  rerunActiveQuestion(): SessionSnapshot {
    if (!this.isRunning || !this.activeQuestion) return this.getSnapshot();
    const cur = this.activeQuestion;
    const prevSummary: PreviousRoundSummary = {
      roundNumber: cur.roundNumber,
      totalResponses:
        cur.question.type === 'mcq'
          ? cur.mcqResponses.length
          : cur.question.type === 'pin'
          ? cur.pinResponses.length
          : cur.question.type === 'drawing'
          ? cur.drawingResponses.length
          : new Set(cur.textResponses.map((r) => r.studentId)).size,
    };

    if (cur.question.type === 'mcq') {
      const optLen = cur.question.options?.length || 4;
      prevSummary.mcqOptionCounts = Array.from({ length: optLen }, (_, idx) =>
        cur.mcqResponses.filter((r) => r.selectedIndices.includes(idx)).length
      );
    }

    this.clearDrawingMedia();

    this.activeQuestion = {
      ...cur,
      status: 'collecting',
      startedAt: new Date().toISOString(),
      roundNumber: cur.roundNumber + 1,
      previousRound: prevSummary,
      showCorrectAnswer: false,
      mcqResponses: [],
      textResponses: [],
      pinResponses: [],
      drawingResponses: [],
    };
    this.broadcastQuestionStateToAll(true);
    return this.getSnapshot();
  }

  closeQuestion(): SessionSnapshot {
    if (this.activeQuestion) {
      this.activeQuestion.status = 'closed';
      this.broadcastQuestionStateToAll(false);
    }
    return this.getSnapshot();
  }

  reopenQuestion(): SessionSnapshot {
    if (this.activeQuestion) {
      this.activeQuestion.status = 'collecting';
      this.broadcastQuestionStateToAll(false);
    }
    return this.getSnapshot();
  }

  clearActiveQuestion(): SessionSnapshot {
    this.activeQuestion = null;
    this.clearActiveQuestionMedia();
    this.broadcastQuestionStateToAll(true);
    return this.getSnapshot();
  }

  toggleShowCorrectAnswer(): SessionSnapshot {
    if (this.activeQuestion) {
      this.activeQuestion.showCorrectAnswer = !this.activeQuestion.showCorrectAnswer;
      this.broadcastQuestionStateToAll(false);
    }
    return this.getSnapshot();
  }

  setCorrectAnswer(correctIndices: number[], show?: boolean): SessionSnapshot {
    if (this.activeQuestion && this.activeQuestion.question.type === 'mcq') {
      const max = this.activeQuestion.question.options?.length || 0;
      const valid = Array.from(
        new Set(correctIndices.filter((n) => Number.isInteger(n) && n >= 0 && n < max))
      ).sort((a, b) => a - b);
      this.activeQuestion.question.correctIndices = valid;
      if (typeof show === 'boolean') {
        this.activeQuestion.showCorrectAnswer = show && valid.length > 0;
      } else if (valid.length === 0) {
        this.activeQuestion.showCorrectAnswer = false;
      }
      this.broadcastQuestionStateToAll(false);
    }
    return this.getSnapshot();
  }

  private handleSocketConnection(socket: Socket): void {
    socket.on(
      'student:join',
      (
        payload: { name?: string; roomCode?: string; studentId?: string; joinToken?: string },
        ack?: (res: { ok: boolean; error?: string; studentId?: string; state?: StudentViewState }) => void
      ) => {
        if (!this.isRunning) {
          ack?.({ ok: false, error: '目前尚未開始上課，請等老師開啟課堂後再加入' });
          return;
        }
        const code = (payload?.roomCode || '').trim();
        const name = (payload?.name || '').trim().slice(0, 24);

        if (code !== this.connection.roomCode) {
          ack?.({ ok: false, error: '課堂代碼不正確，請確認投影幕上的 4 位數代碼' });
          return;
        }
        if (!name) {
          ack?.({ ok: false, error: '請輸入你的姓名或暱稱' });
          return;
        }

        const joinToken = typeof payload?.joinToken === 'string' && /^[a-f0-9]{32}$/.test(payload.joinToken)
          ? payload.joinToken
          : undefined;
        let studentId = (joinToken && this.joinTokens.get(joinToken)) || payload?.studentId;
        if (studentId && this.participants.has(studentId)) {
          const existing = this.participants.get(studentId)!;
          existing.name = name;
          existing.connected = true;
        } else {
          studentId = makeId('stu');
          this.participants.set(studentId, {
            id: studentId,
            name,
            connected: true,
            joinedAt: new Date().toISOString(),
          });
        }

        if (joinToken) this.joinTokens.set(joinToken, studentId);
        this.socketToStudent.set(socket.id, studentId);
        const state = this.buildStudentState(studentId);
        ack?.({ ok: true, studentId, state });
        this.notifyTeacher(false);
        this.scheduleParticipantCountBroadcast();
      }
    );

    socket.on(
      'student:submit_mcq',
      (
        payload: { selectedIndices?: number[] },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const studentId = this.socketToStudent.get(socket.id);
        const student = studentId ? this.participants.get(studentId) : undefined;
        if (!student || !this.activeQuestion || this.activeQuestion.question.type !== 'mcq') {
          ack?.({ ok: false, error: '目前沒有進行中的選擇題' });
          return;
        }
        if (this.activeQuestion.status !== 'collecting') {
          ack?.({ ok: false, error: '本題已停止作答' });
          return;
        }

        const optionsCount = this.activeQuestion.question.options?.length || 4;
        const cleanIndices = Array.from(
          new Set(
            (payload?.selectedIndices || []).filter(
              (n) => Number.isInteger(n) && n >= 0 && n < optionsCount
            )
          )
        ).sort((a, b) => a - b);

        if (cleanIndices.length === 0) {
          ack?.({ ok: false, error: '請至少選擇一個選項' });
          return;
        }

        const finalIndices = this.activeQuestion.question.allowMultiple
          ? cleanIndices
          : [cleanIndices[0]];

        const existingIdx = this.activeQuestion.mcqResponses.findIndex(
          (r) => r.studentId === student.id
        );
        const entry = {
          studentId: student.id,
          studentName: student.name,
          selectedIndices: finalIndices,
          submittedAt: new Date().toISOString(),
        };

        if (existingIdx >= 0) {
          this.activeQuestion.mcqResponses[existingIdx] = entry;
        } else {
          this.activeQuestion.mcqResponses.push(entry);
        }

        ack?.({ ok: true });
        this.notifyTeacher(false);
      }
    );

    socket.on(
      'student:submit_text',
      (
        payload: { text?: string },
        ack?: (res: { ok: boolean; error?: string; submittedTexts?: string[] }) => void
      ) => {
        const studentId = this.socketToStudent.get(socket.id);
        const student = studentId ? this.participants.get(studentId) : undefined;
        if (
          !student ||
          !this.activeQuestion ||
          (this.activeQuestion.question.type !== 'wordcloud' &&
            this.activeQuestion.question.type !== 'short_answer')
        ) {
          ack?.({ ok: false, error: '目前沒有進行中的文字互動題' });
          return;
        }
        if (this.activeQuestion.status !== 'collecting') {
          ack?.({ ok: false, error: '本題已停止作答' });
          return;
        }

        const isWordCloud = this.activeQuestion.question.type === 'wordcloud';
        const maxLen = isWordCloud ? 40 : 300;
        const text = (payload?.text || '').trim().slice(0, maxLen);
        if (!text) {
          ack?.({ ok: false, error: '請輸入內容後再送出' });
          return;
        }

        const myExistingTexts = this.activeQuestion.textResponses
          .filter((r) => r.studentId === student.id)
          .map((r) => r.text);

        if (isWordCloud) {
          const normalized = text.toLowerCase();
          if (myExistingTexts.some((prev) => prev.trim().toLowerCase() === normalized)) {
            ack?.({
              ok: false,
              error: '你已送過這個關鍵字，請輸入其他詞彙',
              submittedTexts: myExistingTexts,
            });
            return;
          }
          if (myExistingTexts.length >= WORDCLOUD_MAX_SUBMISSIONS) {
            ack?.({
              ok: false,
              error: `本題文字雲最多可送出 ${WORDCLOUD_MAX_SUBMISSIONS} 個關鍵字`,
              submittedTexts: myExistingTexts,
            });
            return;
          }
        }

        this.activeQuestion.textResponses.unshift({
          id: makeId('txt'),
          studentId: student.id,
          studentName: student.name,
          text,
          submittedAt: new Date().toISOString(),
        });

        ack?.({ ok: true, submittedTexts: [text, ...myExistingTexts] });
        this.notifyTeacher(false);
      }
    );

    socket.on(
      'student:submit_pin',
      (
        payload: { x?: number; y?: number },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const studentId = this.socketToStudent.get(socket.id);
        const student = studentId ? this.participants.get(studentId) : undefined;
        if (!student || !this.activeQuestion || this.activeQuestion.question.type !== 'pin') {
          ack?.({ ok: false, error: '目前沒有進行中的圖上點選題' });
          return;
        }
        if (this.activeQuestion.status !== 'collecting') {
          ack?.({ ok: false, error: '本題已停止作答' });
          return;
        }

        const x = Number(payload?.x);
        const y = Number(payload?.y);
        if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) {
          ack?.({ ok: false, error: '座標格式不正確' });
          return;
        }

        const existingIdx = this.activeQuestion.pinResponses.findIndex(
          (r) => r.studentId === student.id
        );
        const entry = {
          studentId: student.id,
          studentName: student.name,
          x,
          y,
          submittedAt: new Date().toISOString(),
        };

        if (existingIdx >= 0) {
          this.activeQuestion.pinResponses[existingIdx] = entry;
        } else {
          this.activeQuestion.pinResponses.push(entry);
        }

        ack?.({ ok: true });
        this.notifyTeacher(false);
      }
    );

    socket.on(
      'student:submit_drawing',
      (
        payload: { imageDataUrl?: string; ink?: Buffer; questionId?: string; roundNumber?: number },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const studentId = this.socketToStudent.get(socket.id);
        const student = studentId ? this.participants.get(studentId) : undefined;
        if (!student || !this.activeQuestion || this.activeQuestion.question.type !== 'drawing') {
          ack?.({ ok: false, error: '目前沒有進行中的手繪題' });
          return;
        }
        if (this.activeQuestion.status !== 'collecting') {
          ack?.({ ok: false, error: '本題已停止作答' });
          return;
        }

        const inkOnly = payload?.ink !== undefined;
        let storedFile: string | null = null;
        if (inkOnly) {
          if (
            payload.questionId !== this.activeQuestion.question.id ||
            payload.roundNumber !== this.activeQuestion.roundNumber
          ) {
            ack?.({ ok: false, error: '題目或作答輪次已更換，請確認目前題目。' });
            return;
          }
          if (!this.activeScreenshotMediaFile) {
            ack?.({ ok: false, error: '本題底圖無法使用，請老師重新派題。' });
            return;
          }
          const ink = payload.ink;
          if (
            !Buffer.isBuffer(ink) ||
            ink.length < 33 ||
            ink.length > DRAWING_MAX_BYTES ||
            ink.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
            ink.toString('ascii', 12, 16) !== 'IHDR' ||
            ink.readUInt32BE(16) !== DRAWING_CANVAS_WIDTH ||
            ink.readUInt32BE(20) !== DRAWING_CANVAS_HEIGHT
          ) {
            ack?.({ ok: false, error: '筆跡格式不正確或檔案過大。' });
            return;
          }
          storedFile = `draw-${makeId('m')}.png`;
          this.mediaStore.set(storedFile, { buffer: ink, mime: 'image/png' });
        } else if (typeof payload?.imageDataUrl === 'string' && payload.imageDataUrl.length <= 5_000_000) {
          storedFile = this.storeMediaDataUrl(payload.imageDataUrl, 'draw');
        }
        if (!storedFile) {
          ack?.({ ok: false, error: '圖片格式不正確或檔案過大。' });
          return;
        }
        const prevFile = this.studentDrawingMediaFiles.get(student.id);
        if (prevFile) {
          this.mediaStore.delete(prevFile);
        }
        this.studentDrawingMediaFiles.set(student.id, storedFile);

        const existingIdx = this.activeQuestion.drawingResponses.findIndex(
          (r) => r.studentId === student.id
        );
        const entry = {
          studentId: student.id,
          studentName: student.name,
          imageDataUrl: this.getLocalMediaUrl(storedFile),
          inkOnly,
          submittedAt: new Date().toISOString(),
        };

        if (existingIdx >= 0) {
          this.activeQuestion.drawingResponses[existingIdx] = entry;
        } else {
          this.activeQuestion.drawingResponses.unshift(entry);
        }

        ack?.({ ok: true });
        this.notifyTeacher(false);
      }
    );

    socket.on('disconnect', () => {
      const studentId = this.socketToStudent.get(socket.id);
      this.socketToStudent.delete(socket.id);
      if (studentId) {
        const stillConnected = Array.from(this.socketToStudent.values()).includes(studentId);
        const student = this.participants.get(studentId);
        if (student && !stillConnected) {
          student.connected = false;
          this.notifyTeacher(false);
          this.scheduleParticipantCountBroadcast();
        }
      }
    });
  }
}
