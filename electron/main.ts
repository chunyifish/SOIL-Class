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
import { ClassroomServer } from './server';
import { SettingsStore } from './settings';
import { registerDrawingKey } from './drawingKey';
import {
  analyzeSlideForAutoQuestion,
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
let classroomServer: ClassroomServer;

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
  ipcMain.handle('displays:get', () => getDisplaysList());
  ipcMain.handle('session:get', () => classroomServer.getSnapshot());

  ipcMain.handle(
    'session:start',
    async (
      _event,
      { className, roster, displayId }: { className: string; roster: string[]; displayId: number }
    ) => {
      settingsStore.update({
        defaultClassName: className,
        defaultRoster: roster,
      });
      const snapshot = await classroomServer.startSession(className, roster);
      createOverlayWindow(displayId);

      // 單螢幕時自動將主視窗縮小讓出簡報畫面
      if (dashboardWin && !dashboardWin.isDestroyed()) {
        dashboardWin.minimize();
      }
      return snapshot;
    }
  );

  ipcMain.handle('session:stop', async () => {
    closeOverlayWindow();
    const keepWarm = Boolean(dashboardWin && !dashboardWin.isDestroyed());
    const snapshot = await classroomServer.stopSession(keepWarm);
    if (keepWarm && dashboardWin && !dashboardWin.isDestroyed()) {
      dashboardWin.restore();
      dashboardWin.focus();
      // 若先前通道未啟動或異常，補行背景預熱；若通道原已就緒則直接沿用達成 0 秒秒開
      if (!classroomServer.hasActiveResources()) {
        void classroomServer.prewarm();
      }
    }
    return snapshot;
  });

  ipcMain.handle('screen:capture', async (_event, displayId?: number) =>
    captureTargetDisplay(displayId, displayId !== undefined)
  );

  ipcMain.handle(
    'session:launchDirect',
    (_event, { question, screenshotDataUrl }: { question: Question; screenshotDataUrl?: string }) =>
      classroomServer.launchQuestion(question, screenshotDataUrl)
  );

  ipcMain.handle('session:rerunQuestion', () => classroomServer.rerunActiveQuestion());
  ipcMain.handle('session:closeQuestion', () => classroomServer.closeQuestion());
  ipcMain.handle('session:reopenQuestion', () => classroomServer.reopenQuestion());
  ipcMain.handle('session:clearActiveQuestion', () => classroomServer.clearActiveQuestion());
  ipcMain.handle('session:toggleCorrectAnswer', () => classroomServer.toggleShowCorrectAnswer());
  ipcMain.handle('session:setUrlMode', (_event, mode: 'public' | 'lan') =>
    classroomServer.setUrlMode(mode)
  );
  ipcMain.handle('session:restartTunnel', () => {
    classroomServer.startTunnel();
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
  classroomServer = new ClassroomServer(getDistDir(), broadcastSnapshotToWindows);

  setupIpcHandlers();
  createDashboardWindow();
  // 視窗開啟後立即於背景預熱公網通道，讓 Cloudflare DNS 提早完成同步
  void classroomServer.prewarm();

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
    const hardExit = setTimeout(() => app.exit(0), 1200);
    classroomServer
      .stopSession(false)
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
