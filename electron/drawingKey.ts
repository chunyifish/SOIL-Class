import { BrowserWindow, ipcMain, safeStorage } from 'electron';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

export function registerDrawingKey(
  dashboard: () => BrowserWindow | null, indexPath: string, dataDir: string,
) {
  const file = path.join(dataDir, 'drawing-teacher.enc');
  const page = pathToFileURL(indexPath).href + '#/drawing-pilot';
  // beta.3 stored only the key for the original pilot. New profiles bind the key to a project.
  const profile = /^(?:https:\/\/[a-z0-9]{20}\.supabase\.co\n)?[a-f0-9]{64}$/;
  ipcMain.handle('drawing:key', (event, action: string, value?: string) => {
    const contents = dashboard()?.webContents;
    if (!contents || event.sender !== contents || event.senderFrame !== contents.mainFrame ||
        event.senderFrame.url !== page) {
      throw new Error('僅限本機大班教師頁使用。');
    }
    if (action === 'clear') {
      fs.rmSync(file, { force: true });
      return '';
    }
    if (process.platform !== 'win32' || !safeStorage.isEncryptionAvailable()) {
      throw new Error('無法使用 Windows 加密。');
    }
    if (action === 'load') {
      if (!fs.existsSync(file)) return '';
      const key = safeStorage.decryptString(fs.readFileSync(file));
      if (profile.test(key)) return key;
    }
    if (action === 'save' && typeof value === 'string' && profile.test(value)) {
      fs.writeFileSync(file + '.tmp', safeStorage.encryptString(value));
      fs.renameSync(file + '.tmp', file);
      return '';
    }
    throw new Error('授權碼格式錯誤。');
  });
}
