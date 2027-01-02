import fs from 'fs';
import path from 'path';
import {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  globalShortcut,
  ipcMain,
  nativeImage,
  safeStorage,
  screen,
  session as electronSession,
  shell,
} from 'electron';
import QRCode from 'qrcode';
import {
  AppSettings,
  CaptionLanguageCode,
  CaptionStartOptions,
  CaptionUpdateEvent,
  DisplayInfo,
  GeminiModelId,
  OverlaySafeInsets,
  Question,
  QuestionType,
  SessionSnapshot,
  TranscriptStartOptions,
  TranscriptStatusSnapshot,
} from '../src/shared/types';
import { pathToFileURL } from 'node:url';
import { deployClass, listProjects } from './deploy';
import { CloudClass } from './cloudClass';
import { exportSessionToFiles } from './reportExporter';
import { SettingsStore } from './settings';
import { registerDrawingKey } from './drawingKey';
import { LiveCaptionService } from './liveCaption';
import { TranscriptRecorder } from './transcriptRecorder';
import {
  analyzeSlideForAutoQuestion,
  evaluateTextResponsesQuality,
  generateQuestionFromSlideImage,
  summarizeShortAnswers,
  testGeminiConnection,
} from './gemini';

function logError(msg: string): void {
  try {
    const logDir = app.isReady() ? app.getPath('userData') : process.cwd();
    fs.mkdirSync(logDir, { recursive: true });
    fs.appendFileSync(
      path.join(logDir, 'soil-class.log'),
      `[${new Date().toISOString()}] ${msg}\n`,
      'utf-8'
    );
  } catch {
    // ignore
  }
}

process.on('uncaughtException', (err) => {
  recordEvent('uncaught-exception');
  logError(`UNCAUGHT EXCEPTION: ${err.stack || err.message}`);
  try {
    dialog.showErrorBox('SOIL Class 發生錯誤', String(err.stack || err.message));
  } catch {
    // ignore
  }
});

process.on('unhandledRejection', (reason) => {
  recordEvent('unhandled-rejection');
  logError(`UNHANDLED REJECTION: ${String(reason)}`);
});

let dashboardWin: BrowserWindow | null = null;
let overlayWin: BrowserWindow | null = null;
let activeDisplayId: number | null = null;
let settingsStore: SettingsStore;
let classroomServer: CloudClass;
let liveCaptionService: LiveCaptionService;
let transcriptRecorder: TranscriptRecorder;
let transcriptSessionId = '';
let recoveryFile = '';
let opening = false;
let leaving = false;

function recordEvent(event: string) {
  try {
    const file = path.join(app.getPath('userData'), 'lifecycle.log');
    if (fs.existsSync(file) && fs.statSync(file).size > 1024 * 1024) fs.renameSync(file, file + '.old');
    const rss = Math.round(process.memoryUsage().rss / 1048576);
    const working = Math.round(app.getAppMetrics().reduce((n, p) => n + p.memory.workingSetSize, 0) / 1024);
    fs.appendFileSync(file, JSON.stringify({ time: new Date().toISOString(), pid: process.pid,
      version: app.getVersion(), event, rssMB: rss, totalWorkingSetMB: working }) + '\n');
  } catch { /* 診斷失敗不影響授課 */ }
}

function readRecovery(): {room: string; code: string; api: string} | undefined {
  if (!fs.existsSync(recoveryFile)) return;
  return JSON.parse(safeStorage.decryptString(fs.readFileSync(recoveryFile)));
}

function protectClass(event: Electron.Event) {
  if (leaving || !classroomServer?.hasActiveResources()) return;
  event.preventDefault();
  if (opening) return;
  const choice = dialog.showMessageBoxSync({
    type: 'warning', title: 'SOIL Class', message: '課堂仍在進行中，要離開嗎？',
    detail: '離開會停止錄音，保留雲端課堂供下次接續。如要下課，請使用工具列的「下課」。',
    buttons: ['繼續上課', '保留課堂並退出'], defaultId: 0, cancelId: 0,
  });
  recordEvent(choice === 1 ? 'leave-confirmed' : 'close-cancelled');
  if (choice === 1) {
    leaving = true;
    setImmediate(() => app.quit());
  }
}

function getDistDir(): string {
  return path.resolve(__dirname, '../../dist');
}

function getPreloadPath(): string {
  return path.join(__dirname, 'preload.js');
}

function getIndexHtmlPath(): string {
  return path.join(getDistDir(), 'index.html');
}

function getAppIconPath(): string | undefined {
  const candidates = [
    path.resolve(__dirname, '../../assets/icon.png'),
    path.resolve(__dirname, '../../assets/icon.ico'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function broadcastSnapshotToWindows(snapshot: SessionSnapshot): void {
  if (dashboardWin && !dashboardWin.isDestroyed()) {
    dashboardWin.webContents.send('session:updated', snapshot);
  }
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.send('session:updated', snapshot);
  }
}

function broadcastCaptionUpdate(update: CaptionUpdateEvent): void {
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.send('caption:update', update);
  }
}

function broadcastTranscriptStatus(status: TranscriptStatusSnapshot): void {
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.send('transcript:status', status);
  }
  if (dashboardWin && !dashboardWin.isDestroyed()) {
    dashboardWin.webContents.send('transcript:status', status);
  }
}

function getOverlaySafeInsets(displayId = activeDisplayId): OverlaySafeInsets {
  const displays = screen.getAllDisplays();
  const target = displays.find((d) => d.id === displayId) || screen.getPrimaryDisplay();
  const b = target.bounds;
  const w = target.workArea;
  return {
    top: Math.max(0, w.y - b.y),
    bottom: Math.max(0, b.y + b.height - (w.y + w.height)),
    left: Math.max(0, w.x - b.x),
    right: Math.max(0, b.x + b.width - (w.x + w.width)),
  };
}

function broadcastOverlaySafeInsets(): void {
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.send('overlay:safeInsets', getOverlaySafeInsets());
  }
}

function getDisplaysList(): DisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, idx) => ({
    id: d.id,
    label:
      d.id === primaryId
        ? `螢幕 ${idx + 1}（主螢幕 ${d.bounds.width}×${d.bounds.height}）`
        : `螢幕 ${idx + 1}（延伸／投影幕 ${d.bounds.width}×${d.bounds.height}）`,
    width: d.bounds.width,
    height: d.bounds.height,
    isPrimary: d.id === primaryId,
  }));
}

function createDashboardWindow(): void {
  if (dashboardWin && !dashboardWin.isDestroyed()) {
    dashboardWin.show();
    dashboardWin.focus();
    return;
  }

  dashboardWin = new BrowserWindow({
    width: 780,
    height: 700,
    minWidth: 640,
    minHeight: 560,
    title: 'SOIL Class',
    icon: getAppIconPath(),
    backgroundColor: '#faf9f5',
    autoHideMenuBar: true,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  dashboardWin.loadFile(getIndexHtmlPath(), { hash: '/dashboard' }).catch((err) => {
    logError(`dashboardWin.loadFile FAILED: ${String(err)}`);
  });

  dashboardWin.once('ready-to-show', () => {
    dashboardWin?.show();
    dashboardWin?.focus();
  });

  dashboardWin.on('close', protectClass);
  dashboardWin.on('closed', () => {
    dashboardWin = null;
    if (overlayWin && !overlayWin.isDestroyed()) {
      overlayWin.close();
    }
  });
}

function createOverlayWindow(displayId: number): void {
  const displays = screen.getAllDisplays();
  const target = displays.find((d) => d.id === displayId) || screen.getPrimaryDisplay();
  activeDisplayId = target.id;

  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.setBounds(target.bounds);
    overlayWin.show();
    broadcastOverlaySafeInsets();
    return;
  }

  overlayWin = new BrowserWindow({
    x: target.bounds.x,
    y: target.bounds.y,
    width: target.bounds.width,
    height: target.bounds.height,
    title: '',
    transparent: true,
    frame: false,
    thickFrame: false,
    roundedCorners: false,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: true,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  overlayWin.setBounds(target.bounds);
  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWin.setIgnoreMouseEvents(true, { forward: true });
  overlayWin.on('page-title-updated', (e) => {
    e.preventDefault();
  });

  overlayWin.loadFile(getIndexHtmlPath(), { hash: '/overlay' });

  overlayWin.on('close', protectClass);
  overlayWin.on('closed', () => {
    overlayWin = null;
    liveCaptionService?.stop(true);
    transcriptRecorder?.setMode('off');
    unregisterHotkeys();
  });

  registerHotkeys();
}

function closeOverlayWindow(): void {
  liveCaptionService?.stop(true);
  transcriptRecorder?.setMode('off');
  unregisterHotkeys();
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.close();
    overlayWin = null;
  }
}

function sendOverlayCommand(cmd: string): void {
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.send('overlay:command', cmd);
  }
}

function registerHotkeys(): void {
  unregisterHotkeys();
  const bindings: Array<[string, string]> = [
    ['Alt+A', 'snip-question'],
    ['Alt+D', 'toggle-draw'],
    ['Alt+S', 'stop-question'],
    ['Alt+T', 'toggle-timer'],
    ['Alt+R', 'toggle-picker'],
    ['Alt+Q', 'toggle-qr'],
    ['Alt+B', 'toggle-danmaku'],
    ['Alt+L', 'toggle-leaderboard'],
    ['Alt+C', 'toggle-caption'],
    ['Alt+N', 'toggle-transcript'],
  ];
  for (const [accel, cmd] of bindings) {
    try {
      globalShortcut.register(accel, () => sendOverlayCommand(cmd));
    } catch (err) {
      console.warn(`[Hotkey] 無法註冊快捷鍵 ${accel}:`, err);
    }
  }
}

function unregisterHotkeys(): void {
  globalShortcut.unregisterAll();
}

async function captureTargetDisplay(displayId = activeDisplayId, hideDashboard = false): Promise<string | null> {
  const wasOverlayVisible = overlayWin && !overlayWin.isDestroyed() && overlayWin.isVisible();
  const wasDashboardVisible = hideDashboard && dashboardWin && !dashboardWin.isDestroyed() && dashboardWin.isVisible();
  try {
    if (wasOverlayVisible) {
      // 改用 hide()/show() 取代 setOpacity(0)，避免 Windows 11 對透明無框視窗繪出左上角系統標題字樣
      overlayWin!.hide();
    }
    if (wasDashboardVisible) dashboardWin!.hide();
    if (wasOverlayVisible || wasDashboardVisible) await new Promise((r) => setTimeout(r, 120));

    const displays = screen.getAllDisplays();
    const target = displays.find((d) => d.id === displayId) || screen.getPrimaryDisplay();
    const scale = Math.min(target.scaleFactor || 1, 1.5);
    const thumbW = Math.min(1920, Math.round(target.bounds.width * scale));
    const thumbH = Math.min(1080, Math.round(target.bounds.height * scale));

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: thumbW, height: thumbH },
    });

    const matched = sources.find((s) => s.display_id === String(target.id)) || sources[0];

    if (!matched) return null;
    const jpegBuffer = matched.thumbnail.toJPEG(84);
    return `data:image/jpeg;base64,${jpegBuffer.toString('base64')}`;
  } catch (err) {
    console.error('[Capture] 螢幕截圖失敗:', err);
    return null;
  } finally {
    if (wasOverlayVisible && overlayWin && !overlayWin.isDestroyed()) {
      overlayWin.show();
      overlayWin.setAlwaysOnTop(true, 'screen-saver');
    }
    if (wasDashboardVisible && dashboardWin && !dashboardWin.isDestroyed()) dashboardWin.show();
  }
}

/** 產生送給 Gemini 專用的輕量縮圖（最大寬度 960px、JPEG 72），大幅降低上傳與視覺辨識延遲；學生端仍保留原截圖 */
function shrinkImageForAi(dataUrl: string, maxWidth = 960): string {
  try {
    const img = nativeImage.createFromDataURL(dataUrl);
    if (img.isEmpty()) return dataUrl;
    const size = img.getSize();
    const resized =
      size.width > maxWidth ? img.resize({ width: maxWidth, quality: 'good' }) : img;
    const jpeg = resized.toJPEG(72);
    return `data:image/jpeg;base64,${jpeg.toString('base64')}`;
  } catch {
    return dataUrl;
  }
}

function setupIpcHandlers(): void {
  let deploying = false;
  const autoScoredRounds = new Set<string>();
  const pendingAutoScoreTasks = new Set<Promise<void>>();

  /**
   * 簡答／文字雲收題或換題時，在背景靜默以 Gemini 依答案品質給予參考加分（免老師手動操作）。
   * 同一題同一輪僅執行一次，任何錯誤靜默記錄，絕不干擾上課。
   */
  const scheduleSilentQualityScoring = (snap: SessionSnapshot | null | undefined): void => {
    if (!snap || !snap.isRunning || snap.needsBackendUpgrade) return;
    const settings = settingsStore.get();
    if (!settings.autoAiQualityScoring || !settings.geminiApiKey) return;
    const aq = snap.activeQuestion;
    if (!aq) return;
    if (aq.question.type !== 'short_answer' && aq.question.type !== 'wordcloud') return;
    if (!aq.textResponses || aq.textResponses.length === 0) return;

    const roundKey = `${snap.sessionId || ''}:${aq.question.id}#${aq.roundNumber}`;
    if (autoScoredRounds.has(roundKey)) return;
    autoScoredRounds.add(roundKey);

    const sessionIdAtStart = snap.sessionId;
    const title = aq.question.title;
    const qType = aq.question.type;
    const responsesCopy = aq.textResponses.map((r) => ({ ...r }));

    const task = (async () => {
      try {
        const items = await evaluateTextResponsesQuality({
          apiKey: settings.geminiApiKey,
          questionTitle: title,
          questionType: qType,
          responses: responsesCopy,
        });
        if (items.length === 0) return;
        const current = classroomServer.getSnapshot();
        if (!current.isRunning || (sessionIdAtStart && current.sessionId !== sessionIdAtStart)) {
          return;
        }
        const { confirmed, unsent } = await classroomServer.awardPointsBatch(items);
        if (confirmed !== items.length) {
          logError(`[AutoQualityScoring] 已確認 ${confirmed}/${items.length}，未送出 ${unsent}`);
        }
      } catch (err) {
        logError(`[AutoQualityScoring] 背景品質評分略過: ${String(err)}`);
      }
    })();

    pendingAutoScoreTasks.add(task);
    void task.finally(() => pendingAutoScoreTasks.delete(task));
  };

  const waitPendingAutoScores = async (timeoutMs = 8000): Promise<void> => {
    if (pendingAutoScoreTasks.size === 0) return;
    await Promise.race([
      Promise.allSettled(Array.from(pendingAutoScoreTasks)),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  };

  const requireDashboard = (event: Electron.IpcMainInvokeEvent) => {
    const view = dashboardWin?.webContents;
    if (!view || event.sender !== view || event.senderFrame !== view.mainFrame ||
        event.senderFrame.url !== pathToFileURL(getIndexHtmlPath()).href + '#/dashboard') {
      throw Error('僅限教師主畫面操作。');
    }
  };
  ipcMain.handle('setup:tokens', event => {
    requireDashboard(event);
    return shell.openExternal('https://supabase.com/dashboard/account/tokens');
  });
  ipcMain.handle('setup:projects', (event, token: string) => {
    requireDashboard(event);
    return listProjects(token);
  });
  ipcMain.handle('setup:deploy', async (event, token: string, ref: string, key: string) => {
    requireDashboard(event);
    if (deploying || classroomServer.hasActiveResources()) throw Error('部署中或課堂尚未結束。');
    deploying = true;
    try { return await deployClass(app.getAppPath(), token, ref, key); }
    finally { deploying = false; }
  });
  ipcMain.handle('displays:get', () => getDisplaysList());
  ipcMain.handle('session:recoverable', (event) => {
    requireDashboard(event);
    return !classroomServer.hasActiveResources() && fs.existsSync(recoveryFile);
  });
  ipcMain.handle('session:get', () => classroomServer.getSnapshot());

  ipcMain.handle(
    'session:start',
    async (
      event,
      { className, roster, displayId, profile, resume }: { profile: string; className: string; roster: string[]; displayId: number; resume?: boolean }
    ) => {
      requireDashboard(event);
      if (deploying || opening || classroomServer.hasActiveResources()) throw Error('課堂或部署進行中，請稍候。');
      const saved = resume ? readRecovery() : undefined;
      if (resume && !saved) throw Error('沒有可接續的課堂。');
      opening = true;
      let snapshot: SessionSnapshot;
      try {
        snapshot = await classroomServer.startSession(className, roster, profile, saved);
      } finally {
        opening = false;
      }
      if (!snapshot.isRunning) {
        if (resume) fs.rmSync(recoveryFile, { force: true });
        throw Error('原課堂已結束或到期。');
      }
      recordEvent(resume ? 'resumed' : 'started');
      if (!resume) {
        try {
          const data = { room: snapshot.sessionId, code: snapshot.connection.roomCode, api: profile.trim().split('\n')[0] };
          fs.writeFileSync(recoveryFile + '.tmp', safeStorage.encryptString(JSON.stringify(data)));
          fs.renameSync(recoveryFile + '.tmp', recoveryFile);
        } catch {
          recordEvent('recovery-write-error');
          dialog.showErrorBox('SOIL Class', '無法儲存接續資料。本次仍可上課，但退出後可能無法接續。');
        }
      }
      if (!resume) {
        try { settingsStore.update({ defaultClassName: className, defaultRoster: roster }); }
        catch { recordEvent('settings-write-error'); }
      }
      autoScoredRounds.clear();
      transcriptSessionId = snapshot.sessionId || classroomServer.getActiveContext()?.roomId || '';
      transcriptRecorder.resetForSession(transcriptSessionId, snapshot.courseName);
      if (resume) {
        try { transcriptRecorder.restoreBackup(); }
        catch { recordEvent('transcript-read-error'); dialog.showErrorBox('SOIL Class', '原逐字稿備份讀取失敗。'); }
      }
      createOverlayWindow(displayId);

      // 單螢幕時自動將主視窗縮小讓出簡報畫面
      if (dashboardWin && !dashboardWin.isDestroyed()) {
        dashboardWin.minimize();
      }
      return snapshot;
    }
  );

  ipcMain.handle('session:stop', async () => {
    const keepWarm = Boolean(dashboardWin && !dashboardWin.isDestroyed());
    liveCaptionService?.stop(true);
    await transcriptRecorder?.flushAndStop(6000);
    const snapshot = await classroomServer.stopSession();
    closeOverlayWindow();
    if (keepWarm && dashboardWin && !dashboardWin.isDestroyed()) {
      dashboardWin.restore();
      dashboardWin.focus();
    }
    return snapshot;
  });

  ipcMain.handle('screen:capture', async (_event, displayId?: number) =>
    captureTargetDisplay(displayId, displayId !== undefined)
  );

  ipcMain.handle(
    'session:launchDirect',
    async (_event, { question, screenshotDataUrl }: { question: Question; screenshotDataUrl?: string }) => {
      scheduleSilentQualityScoring(classroomServer.getSnapshot());
      return classroomServer.launchQuestion(question, screenshotDataUrl);
    }
  );

  ipcMain.handle('session:rerunQuestion', async () => {
    scheduleSilentQualityScoring(classroomServer.getSnapshot());
    return classroomServer.rerunActiveQuestion();
  });
  ipcMain.handle('session:closeQuestion', async () => {
    const snap = await classroomServer.closeQuestion();
    scheduleSilentQualityScoring(snap);
    return snap;
  });
  ipcMain.handle('session:reopenQuestion', () => classroomServer.reopenQuestion());
  ipcMain.handle('session:clearActiveQuestion', async () => {
    scheduleSilentQualityScoring(classroomServer.getSnapshot());
    return classroomServer.clearActiveQuestion();
  });
  ipcMain.handle('session:toggleCorrectAnswer', () => classroomServer.toggleShowCorrectAnswer());
  ipcMain.handle(
    'session:setCorrectAnswer',
    (_e, correctIndices: number[], show?: boolean) =>
      classroomServer.setCorrectAnswer(correctIndices, show)
  );
  ipcMain.handle(
    'session:toggleDanmaku',
    (_event, opts: { enabled?: boolean; anonymous?: boolean }) => classroomServer.toggleDanmaku(opts)
  );
  ipcMain.handle(
    'session:awardPoints',
    (_event, { studentId, points, reason }: { studentId: string; points: number; reason?: string }) =>
      classroomServer.awardPoints(studentId, points, reason || '')
  );
  ipcMain.handle(
    'session:awardPointsBatch',
    (
      _event,
      { items }: { items: Array<{ studentId: string; points: number; reason: string }> }
    ) => classroomServer.awardPointsBatch(Array.isArray(items) ? items : [])
  );
  ipcMain.handle(
    'session:muteStudent',
    (_event, { studentId, muted }: { studentId: string; muted: boolean }) =>
      classroomServer.muteStudent(studentId, muted)
  );
  ipcMain.handle('session:listPending', async (event, profile: string) => {
    requireDashboard(event);
    return classroomServer.listPendingSessions(profile);
  });
  ipcMain.handle(
    'session:purgeCloud',
    async (event, { profile, sessionId }: { profile: string; sessionId: string }) => {
      requireDashboard(event);
      return classroomServer.purgeSession(profile, sessionId);
    }
  );
  ipcMain.handle(
    'session:exportAndCleanup',
    async (
      _event,
      opts: {
        profile?: string;
        sessionId?: string;
        stopActive?: boolean;
        purgeAfterExport?: boolean;
        chooseFolder?: boolean;
      }
    ) => {
      try {
        const ctx = classroomServer.getActiveContext();
        const targetProfile = opts.profile?.trim() || ctx?.profile || '';
        const targetRoomId = opts.sessionId?.trim() || ctx?.roomId || '';
        if (!targetProfile || !targetRoomId) {
          return { ok: false, error: '找不到可匯出的課堂資料，請確認專案連線設定。' };
        }

        let baseDir = path.join(app.getPath('documents'), 'SOIL-Class-紀錄');
        if (opts.chooseFolder) {
          const picked = await dialog.showOpenDialog(dashboardWin || undefined!, {
            title: '選擇課堂紀錄儲存資料夾',
            defaultPath: fs.existsSync(baseDir) ? baseDir : app.getPath('documents'),
            properties: ['openDirectory', 'createDirectory'],
          });
          if (picked.canceled || !picked.filePaths[0]) {
            return { ok: false, error: '已取消選擇儲存位置。' };
          }
          baseDir = picked.filePaths[0];
        }

        // 若正在上課並要求下課，先結算背景逐字稿尾段＋觸發最後一題的自動背景評分並等候入帳，再結束課堂
        if (opts.stopActive && classroomServer.hasActiveResources()) {
          liveCaptionService?.stop(true);
          scheduleSilentQualityScoring(classroomServer.getSnapshot());
          await Promise.all([
            waitPendingAutoScores(8000),
            transcriptRecorder ? transcriptRecorder.flushAndStop(15000) : Promise.resolve([]),
          ]);
          await classroomServer.stopSession();
          closeOverlayWindow();
          if (dashboardWin && !dashboardWin.isDestroyed()) {
            dashboardWin.restore();
            dashboardWin.focus();
          }
        } else if (transcriptSessionId && targetRoomId === transcriptSessionId) {
          await transcriptRecorder?.flushAndStop(10000);
        }

        const payload = await classroomServer.fetchExportPayload(targetProfile, targetRoomId);
        if (transcriptSessionId && targetRoomId === transcriptSessionId && transcriptRecorder) {
          const transcripts = transcriptRecorder.getSegments();
          if (transcripts.length > 0) {
            payload.transcripts = transcripts;
          }
        }
        const exported = await exportSessionToFiles(payload, baseDir);

        let purgedCloud = false;
        let warning: string | undefined;
        if (exported.imageFailures > 0) {
          warning = `有 ${exported.imageFailures} 張圖片下載失敗，其餘文字與統計已完整儲存。`;
        }

        if (opts.purgeAfterExport !== false) {
          try {
            const res = await classroomServer.purgeSession(targetProfile, targetRoomId);
            purgedCloud = res.purged;
          } catch (purgeErr) {
            const msg = purgeErr instanceof Error ? purgeErr.message : '雲端清理逾時';
            warning = `${warning ? warning + ' ' : ''}本機紀錄已安全存檔，但雲端暫存未能立即清除（${msg}），可於主畫面補清。`;
          }
        }

        const resultPayload = {
          ok: true,
          folderPath: exported.folderPath,
          xlsxPath: exported.xlsxPath,
          htmlPath: exported.htmlPath,
          transcriptPath: exported.transcriptPath,
          transcriptCount: exported.transcriptCount,
          purgedCloud,
          warning,
        };
        if (dashboardWin && !dashboardWin.isDestroyed()) {
          dashboardWin.webContents.send('export:completed', resultPayload);
        }
        return resultPayload;
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : '匯出課堂紀錄時發生錯誤。',
        };
      }
    }
  );
  ipcMain.handle('shell:openPath', async (_event, targetPath: string) => {
    if (!targetPath || !fs.existsSync(targetPath)) return;
    await shell.openPath(targetPath);
  });
  ipcMain.on('overlay:setInteractive', (_event, interactive: boolean) => {
    if (!overlayWin || overlayWin.isDestroyed()) return;
    if (interactive) {
      overlayWin.setIgnoreMouseEvents(false);
    } else {
      overlayWin.setIgnoreMouseEvents(true, { forward: true });
    }
  });

  ipcMain.handle('overlay:getSafeInsets', () => getOverlaySafeInsets());

  ipcMain.on('dashboard:show', () => {
    createDashboardWindow();
  });

  ipcMain.handle('qr:generate', async (_event, text: string) => {
    return QRCode.toDataURL(text, {
      width: 480,
      margin: 1,
      color: { dark: '#0e6135', light: '#ffffff' },
    });
  });

  ipcMain.handle('settings:get', () => settingsStore.get());
  ipcMain.handle('settings:save', (_event, patch: Partial<AppSettings>) =>
    settingsStore.update(patch)
  );
  ipcMain.handle(
    'settings:testGemini',
    async (_event, { apiKey, model }: { apiKey: string; model: GeminiModelId }) =>
      testGeminiConnection(apiKey, model)
  );

  ipcMain.handle(
    'ai:autoDetectFromImage',
    async (
      _event,
      {
        imageDataUrl,
        customHint,
      }: {
        imageDataUrl: string;
        customHint?: string;
      }
    ) => {
      const settings = settingsStore.get();
      if (!settings.geminiApiKey) {
        throw new Error('尚未設定 Gemini API Key，請先點「設定」填入 API Key，或改用「免 AI 直接發送」。');
      }
      const detectModel: GeminiModelId =
        settings.fastAutoDetectModel !== false ? 'gemini-3.5-flash-lite' : settings.geminiModel;
      return analyzeSlideForAutoQuestion({
        apiKey: settings.geminiApiKey,
        model: detectModel,
        screenshotDataUrl: imageDataUrl,
        aiImageDataUrl: shrinkImageForAi(imageDataUrl, 960),
        customHint,
      });
    }
  );

  ipcMain.handle(
    'ai:generateFromImage',
    async (
      _event,
      {
        imageDataUrl,
        targetType,
        allowMultiple,
        isTrueFalse,
        customHint,
      }: {
        imageDataUrl: string;
        targetType: QuestionType;
        allowMultiple?: boolean;
        isTrueFalse?: boolean;
        customHint?: string;
      }
    ) => {
      const settings = settingsStore.get();
      if (!settings.geminiApiKey) {
        throw new Error('尚未設定 Gemini API Key，請先點「設定」填入 API Key，或改用「免 AI 直接發送」。');
      }
      return generateQuestionFromSlideImage({
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel,
        screenshotDataUrl: imageDataUrl,
        aiImageDataUrl: shrinkImageForAi(imageDataUrl, 960),
        targetType,
        allowMultiple,
        isTrueFalse,
        customHint,
      });
    }
  );

  ipcMain.handle('ai:summarizeActive', async () => {
    const settings = settingsStore.get();
    if (!settings.geminiApiKey) {
      throw new Error('尚未設定 Gemini API Key，請先到主視窗「AI 設定」填入 API Key。');
    }
    const snap = classroomServer.getSnapshot();
    const aq = snap.activeQuestion;
    if (!aq || (aq.question.type !== 'short_answer' && aq.question.type !== 'wordcloud')) {
      throw new Error('目前沒有可歸納的簡答或文字雲作答資料。');
    }
    return summarizeShortAnswers({
      apiKey: settings.geminiApiKey,
      model: settings.geminiModel,
      questionTitle: aq.question.title,
      responses: aq.textResponses,
    });
  });

  ipcMain.handle('caption:start', (_event, opts: CaptionStartOptions) => {
    const settings = settingsStore.get();
    transcriptRecorder.setMode('caption');
    const res = liveCaptionService.start({
      apiKey: settings.geminiApiKey,
      language: opts.language,
      terms: opts.terms ?? settings.captionTerms,
      fast: opts.fast ?? settings.captionFastMode,
      polish: opts.polish ?? settings.captionPolishZh,
    });
    if (!res.ok) {
      transcriptRecorder.setMode('off');
    }
    return res;
  });

  ipcMain.handle('transcript:start', (_event, opts: TranscriptStartOptions) => {
    const settings = settingsStore.get();
    liveCaptionService.stop(true);
    return transcriptRecorder.startSilent({
      apiKey: settings.geminiApiKey,
      terms: opts?.terms ?? settings.captionTerms,
    });
  });

  ipcMain.handle('transcript:status', () => transcriptRecorder.getStatus());

  ipcMain.handle('caption:changeLanguage', (_event, language: CaptionLanguageCode) => {
    const res = liveCaptionService.changeLanguage(language);
    if (res.ok) {
      settingsStore.update({ captionLanguage: language });
    }
    return res;
  });

  const handleVoiceAudio = (_event: Electron.IpcMainEvent, chunk: Uint8Array | ArrayBuffer) => {
    if (!chunk) return;
    if (liveCaptionService.isRunning()) {
      liveCaptionService.sendAudio(chunk);
    } else {
      transcriptRecorder.pushPcm(chunk);
    }
  };
  ipcMain.on('voice:audio', handleVoiceAudio);
  ipcMain.on('caption:audio', handleVoiceAudio);

  const handleVoiceStop = () => {
    liveCaptionService.stop();
    transcriptRecorder.setMode('off');
  };
  ipcMain.on('voice:stop', handleVoiceStop);
  ipcMain.on('caption:stop', handleVoiceStop);
}

app.setName('SOIL Class');
if (!app.requestSingleInstanceLock()) app.exit(0);
app.on('second-instance', () => {
  if (dashboardWin && !dashboardWin.isDestroyed()) {
    dashboardWin.restore();
    dashboardWin.focus();
  }
});

app.whenReady().then(() => {
  const dataDir = path.join(app.getPath('userData'), 'data');
  settingsStore = new SettingsStore(dataDir);
  registerDrawingKey(() => dashboardWin, getIndexHtmlPath(), dataDir);
  recoveryFile = path.join(dataDir, 'active-class.enc');
  recordEvent('launch');
  setInterval(() => { if (classroomServer.hasActiveResources()) recordEvent('active'); }, 60000).unref();
  app.on('render-process-gone', (_event, view, details) =>
    recordEvent('renderer-' + (view === dashboardWin?.webContents ? 'dashboard' : 'other') + '-' + details.reason + '-' + details.exitCode));
  app.on('child-process-gone', (_event, details) => recordEvent(details.type + '-' + details.reason + '-' + details.exitCode));
  classroomServer = new CloudClass((snapshot) => {
    if (!snapshot.isRunning && !opening) {
      recordEvent('session-ended');
      try { fs.rmSync(recoveryFile, { force: true }); } catch { recordEvent('recovery-clear-error'); }
      if (overlayWin && !overlayWin.isDestroyed()) {
        closeOverlayWindow();
        dashboardWin?.restore();
      }
    }
    broadcastSnapshotToWindows(snapshot);
  }, logError);
  transcriptRecorder = new TranscriptRecorder(broadcastTranscriptStatus, { dataDir });
  liveCaptionService = new LiveCaptionService(broadcastCaptionUpdate, {
    onCompletedSegment: (seg) => transcriptRecorder.appendLiveSegment(seg),
  });

  const isLocalAudioPermission = (
    contents: Electron.WebContents | null,
    permission: string,
    mediaTypes?: string[]
  ): boolean => {
    if (!contents || permission !== 'media') return false;
    const isAppWindow =
      contents === overlayWin?.webContents || contents === dashboardWin?.webContents;
    if (!isAppWindow) return false;
    if (!mediaTypes || mediaTypes.length === 0) return true;
    return mediaTypes.every((t) => t === 'audio');
  };

  electronSession.defaultSession.setPermissionRequestHandler(
    (contents, permission, callback, details) => {
      const mediaTypes = (details as { mediaTypes?: string[] })?.mediaTypes;
      if (permission === 'media') {
        callback(isLocalAudioPermission(contents, permission, mediaTypes));
        return;
      }
      callback(
        permission === 'clipboard-sanitized-write' || permission === 'clipboard-read'
      );
    }
  );
  electronSession.defaultSession.setPermissionCheckHandler(
    (contents, permission, _origin, details) => {
      if (permission === 'media') {
        const mediaType = (details as { mediaType?: string })?.mediaType;
        return isLocalAudioPermission(contents, permission, mediaType ? [mediaType] : undefined);
      }
      return permission === 'clipboard-sanitized-write' || permission === 'clipboard-read';
    }
  );

  setupIpcHandlers();
  createDashboardWindow();
  const syncOverlayDisplayMetrics = () => {
    if (overlayWin && !overlayWin.isDestroyed()) {
      const displays = screen.getAllDisplays();
      const target = displays.find((d) => d.id === activeDisplayId) || screen.getPrimaryDisplay();
      overlayWin.setBounds(target.bounds);
      broadcastOverlaySafeInsets();
    }
  };
  screen.on('display-metrics-changed', syncOverlayDisplayMetrics);
  screen.on('display-removed', syncOverlayDisplayMetrics);
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createDashboardWindow();
    }
  });
}).catch((err) => {
  logError(`app.whenReady ERROR: ${err?.stack || err}`);
});

let isQuitting = false;

app.on('before-quit', (event) => {
  if (isQuitting) return;
  if (!leaving && classroomServer?.hasActiveResources()) return protectClass(event);
  recordEvent('quitting');
  isQuitting = true;
  liveCaptionService?.stop(true);
  transcriptRecorder?.setMode('off');
  unregisterHotkeys();

  if (classroomServer && classroomServer.hasActiveResources()) {
    event.preventDefault();
    const hardExit = setTimeout(() => { recordEvent('exit-timeout'); app.exit(0); }, 8000);
    transcriptRecorder.flushAndStop(6000)
      .catch(() => {})
      .finally(() => {
        clearTimeout(hardExit);
        recordEvent('exit-preserving-room');
        app.exit(0);
      });
  }
});

app.on('will-quit', () => recordEvent('will-quit'));
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
