import http from 'http';
import path from 'path';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer, Socket } from 'socket.io';
import {
  ActiveQuestionState,
  ConnectionInfo,
  PreviousRoundSummary,
  Question,
  SessionSnapshot,
  StudentParticipant,
  StudentViewState,
} from '../src/shared/types';
import { getLocalLanIp, TunnelManager } from './tunnel';

function generateRoomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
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
  private activeQuestion: ActiveQuestionState | null = null;
  private historyCount = 0;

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

    this.app.use(express.static(this.staticDir));

    this.app.get('*', (_req, res) => {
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

  private buildStudentState(studentId?: string): StudentViewState {
    let mySubmitted = false;
    if (this.activeQuestion && studentId) {
      const aq = this.activeQuestion;
      if (aq.question.type === 'mcq') {
        mySubmitted = aq.mcqResponses.some((r) => r.studentId === studentId);
      } else if (aq.question.type === 'drawing') {
        mySubmitted = aq.drawingResponses.some((r) => r.studentId === studentId);
      } else if (aq.question.type === 'pin') {
        mySubmitted = aq.pinResponses.some((r) => r.studentId === studentId);
      } else {
        mySubmitted = aq.textResponses.some((r) => r.studentId === studentId);
      }
    }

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
            screenshotDataUrl: this.activeQuestion.screenshotDataUrl,
            showCorrectAnswer: this.activeQuestion.showCorrectAnswer,
          }
        : null,
      mySubmitted,
    };
  }

  private broadcastAll(): void {
    this.onSnapshot(this.getSnapshot());
    if (!this.io) return;

    for (const [socketId, studentId] of this.socketToStudent.entries()) {
      const sock = this.io.sockets.sockets.get(socketId);
      if (sock) {
        sock.emit('session:state', this.buildStudentState(studentId));
      }
    }
  }

  private listenOnAvailablePort(preferredPort: number): Promise<number> {
    return new Promise((resolve, reject) => {
      const server = http.createServer(this.app);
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
      this.broadcastAll();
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

    this.io = new SocketIOServer(this.httpServer!, {
      cors: { origin: '*' },
      maxHttpBufferSize: 10e6,
      pingInterval: 8000,
      pingTimeout: 6000,
    });

    this.io.on('connection', (socket) => this.handleSocketConnection(socket));

    this.isRunning = true;
    if (!canReusePrewarm) {
      this.startTunnel();
    }
    this.broadcastAll();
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
        this.broadcastAll();
      },
    });
  }

  setUrlMode(mode: 'public' | 'lan'): SessionSnapshot {
    this.connection.activeUrlMode = mode;
    this.broadcastAll();
    return this.getSnapshot();
  }

  async stopSession(): Promise<SessionSnapshot> {
    // 1) 先在通道仍開啟時廣播下課訊號，並短暫等候讓 4G/5G 手機收到 WebSocket 封包
    if (this.io) {
      this.io.emit('session:ended');
      await new Promise((r) => setTimeout(r, 320));
      await new Promise<void>((resolve) => {
        this.io!.close(() => resolve());
      });
      this.io = null;
    }

    // 2) 再關閉公網通道與本機 HTTP 伺服器
    this.tunnel.stop();

    if (this.httpServer) {
      await new Promise<void>((resolve) => {
        this.httpServer!.close(() => resolve());
      });
      this.httpServer = null;
    }

    this.isRunning = false;
    this.activeQuestion = null;
    this.participants.clear();
    this.socketToStudent.clear();
    this.connection.tunnelStatus = 'idle';
    this.connection.publicUrl = null;
    this.connection.tunnelError = undefined;
    this.broadcastAll();
    return this.getSnapshot();
  }

  launchQuestion(question: Question, screenshotDataUrl?: string): SessionSnapshot {
    if (!this.isRunning) return this.getSnapshot();
    this.historyCount++;
    this.activeQuestion = {
      question: { ...question },
      status: 'collecting',
      screenshotDataUrl,
      startedAt: new Date().toISOString(),
      roundNumber: 1,
      showCorrectAnswer: false,
      mcqResponses: [],
      textResponses: [],
      pinResponses: [],
      drawingResponses: [],
    };
    this.broadcastAll();
    return this.getSnapshot();
  }

  /** 同題再做一次（Peer Instruction 二輪作答，保留上輪統計供對照） */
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
          : cur.textResponses.length,
    };

    if (cur.question.type === 'mcq') {
      const optLen = cur.question.options?.length || 4;
      prevSummary.mcqOptionCounts = Array.from({ length: optLen }, (_, idx) =>
        cur.mcqResponses.filter((r) => r.selectedIndices.includes(idx)).length
      );
    }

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
    this.broadcastAll();
    return this.getSnapshot();
  }

  closeQuestion(): SessionSnapshot {
    if (this.activeQuestion) {
      this.activeQuestion.status = 'closed';
      this.broadcastAll();
    }
    return this.getSnapshot();
  }

  reopenQuestion(): SessionSnapshot {
    if (this.activeQuestion) {
      this.activeQuestion.status = 'collecting';
      this.broadcastAll();
    }
    return this.getSnapshot();
  }

  clearActiveQuestion(): SessionSnapshot {
    this.activeQuestion = null;
    this.broadcastAll();
    return this.getSnapshot();
  }

  toggleShowCorrectAnswer(): SessionSnapshot {
    if (this.activeQuestion) {
      this.activeQuestion.showCorrectAnswer = !this.activeQuestion.showCorrectAnswer;
      this.broadcastAll();
    }
    return this.getSnapshot();
  }

  private handleSocketConnection(socket: Socket): void {
    socket.on(
      'student:join',
      (
        payload: { name?: string; roomCode?: string; studentId?: string },
        ack?: (res: { ok: boolean; error?: string; studentId?: string; state?: StudentViewState }) => void
      ) => {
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

        let studentId = payload?.studentId;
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

        this.socketToStudent.set(socket.id, studentId);
        const state = this.buildStudentState(studentId);
        ack?.({ ok: true, studentId, state });
        this.broadcastAll();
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
        this.broadcastAll();
      }
    );

    socket.on(
      'student:submit_text',
      (
        payload: { text?: string },
        ack?: (res: { ok: boolean; error?: string }) => void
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

        const maxLen = this.activeQuestion.question.type === 'wordcloud' ? 40 : 300;
        const text = (payload?.text || '').trim().slice(0, maxLen);
        if (!text) {
          ack?.({ ok: false, error: '請輸入內容後再送出' });
          return;
        }

        this.activeQuestion.textResponses.unshift({
          id: makeId('txt'),
          studentId: student.id,
          studentName: student.name,
          text,
          submittedAt: new Date().toISOString(),
        });

        ack?.({ ok: true });
        this.broadcastAll();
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
        this.broadcastAll();
      }
    );

    socket.on(
      'student:submit_drawing',
      (
        payload: { imageDataUrl?: string },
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

        const dataUrl = payload?.imageDataUrl || '';
        if (!dataUrl.startsWith('data:image/') || dataUrl.length > 5_000_000) {
          ack?.({ ok: false, error: '圖片格式不正確或檔案過大' });
          return;
        }

        const existingIdx = this.activeQuestion.drawingResponses.findIndex(
          (r) => r.studentId === student.id
        );
        const entry = {
          studentId: student.id,
          studentName: student.name,
          imageDataUrl: dataUrl,
          submittedAt: new Date().toISOString(),
        };

        if (existingIdx >= 0) {
          this.activeQuestion.drawingResponses[existingIdx] = entry;
        } else {
          this.activeQuestion.drawingResponses.unshift(entry);
        }

        ack?.({ ok: true });
        this.broadcastAll();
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
          this.broadcastAll();
        }
      }
    });
  }
}
