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
  screen,
  shell,
} from 'electron';
import QRCode from 'qrcode';
import {
  AppSettings,
  DisplayInfo,
  GeminiModelId,
  Question,
  QuestionType,
  SessionSnapshot,
} from '../src/shared/types';
import { pathToFileURL } from 'node:url';
import { deployClass, listProjects } from './deploy';
import { CloudClass } from './cloudClass';
import { exportSessionToFiles } from './reportExporter';
import { SettingsStore } from './settings';
import { registerDrawingKey } from './drawingKey';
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
  logError(`UNCAUGHT EXCEPTION: ${err.stack || err.message}`);
  try {
    dialog.showErrorBox('SOIL Class 發生錯誤', String(err.stack || err.message));
  } catch {
    // ignore
  }
});

process.on('unhandledRejection', (reason) => {
  logError(`UNHANDLED REJECTION: ${String(reason)}`);
});

let dashboardWin: BrowserWindow | null = null;
let overlayWin: BrowserWindow | null = null;
let activeDisplayId: number | null = null;
let settingsStore: SettingsStore;
let classroomServer: CloudClass;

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

  overlayWin.on('closed', () => {
    overlayWin = null;
    unregisterHotkeys();
  });

  registerHotkeys();
}

function closeOverlayWindow(): void {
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
        await classroomServer.awardPointsBatch(items);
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
  ipcMain.handle('session:get', () => classroomServer.getSnapshot());

  ipcMain.handle(
    'session:start',
    async (
      _event,
      { className, roster, displayId, profile }: { profile: string; className: string; roster: string[]; displayId: number }
    ) => {
      if (deploying) throw Error('部署中，請稍候。');
      settingsStore.update({
        defaultClassName: className,
        defaultRoster: roster,
      });
      autoScoredRounds.clear();
      const snapshot = await classroomServer.startSession(className, roster, profile);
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
    'session:toggleDanmaku',
    (_event, opts: { enabled?: boolean; anonymous?: boolean }) => classroomServer.toggleDanmaku(opts)
  );
  ipcMain.handle(
    'session:awardPoints',
    (_event, { studentId, points, reason }: { studentId: string; points: number; reason?: string }) =>
      classroomServer.awardPoints(studentId, points, reason || '')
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

        // 若正在上課並要求下課，先觸發最後一題的自動背景評分並短暫等候入帳，再結束課堂
        if (opts.stopActive && classroomServer.hasActiveResources()) {
          scheduleSilentQualityScoring(classroomServer.getSnapshot());
          await waitPendingAutoScores(8000);
          await classroomServer.stopSession();
          closeOverlayWindow();
          if (dashboardWin && !dashboardWin.isDestroyed()) {
            dashboardWin.restore();
            dashboardWin.focus();
          }
        }

        const payload = await classroomServer.fetchExportPayload(targetProfile, targetRoomId);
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
}

app.setName('SOIL Class');

app.whenReady().then(() => {
  const dataDir = path.join(app.getPath('userData'), 'data');
  settingsStore = new SettingsStore(dataDir);
  registerDrawingKey(() => dashboardWin, getIndexHtmlPath(), dataDir);
  classroomServer = new CloudClass(broadcastSnapshotToWindows);

  setupIpcHandlers();
  createDashboardWindow();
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
  isQuitting = true;
  unregisterHotkeys();

  if (classroomServer && classroomServer.hasActiveResources()) {
    event.preventDefault();
    const hardExit = setTimeout(() => app.exit(0), 8000);
    classroomServer
      .stopSession()
      .catch(() => {})
      .finally(() => {
        clearTimeout(hardExit);
        app.exit(0);
      });
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
