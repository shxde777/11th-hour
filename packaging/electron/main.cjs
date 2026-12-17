const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

/**
 * Standalone Desktop Wrapper (`packaging/electron/main.cjs`, Roadmap S3/S4).
 * Serves the self-contained single-file `dist/index.html` offline with fullscreen toggle,
 * auto-pause signal on blur/minimize, hardware WebGL2 acceleration, and native userData save files.
 */
function saveFilePath() {
  return path.join(app.getPath('userData'), '11th-hour-save.json');
}

function registerSaveIpc() {
  ipcMain.on('11h:save-load-sync', (event) => {
    try {
      const p = saveFilePath();
      event.returnValue = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    } catch {
      event.returnValue = null;
    }
  });

  ipcMain.handle('11h:save-write', (_event, jsonText) => {
    try {
      if (typeof jsonText !== 'string' || jsonText.length > 4 * 1024 * 1024) return false;
      const p = saveFilePath();
      fs.mkdirSync(path.dirname(p), { recursive: true });
      const tmp = `${p}.tmp`;
      fs.writeFileSync(tmp, jsonText, 'utf8');
      fs.renameSync(tmp, p);
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('11h:save-clear', () => {
    try {
      const p = saveFilePath();
      if (fs.existsSync(p)) fs.unlinkSync(p);
      return true;
    } catch {
      return false;
    }
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 960,
    minHeight: 540,
    backgroundColor: '#04060a',
    autoHideMenuBar: true,
    title: '11th Hour — The Conqueror\'s Awakening',
    webPreferences: {
      preload: path.resolve(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  Menu.setApplicationMenu(null);
  win.loadFile(path.resolve(__dirname, '../../dist/index.html'));

  win.on('blur', () => {
    win.webContents.executeJavaScript("window.dispatchEvent(new Event('11h:pause-blur'))").catch(() => {});
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  registerSaveIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
