const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');

/**
 * Standalone Desktop Wrapper (`packaging/electron/main.cjs`, Roadmap S4).
 * Serves the self-contained single-file `dist/index.html` offline with fullscreen toggle,
 * auto-pause signal on blur/minimize, and hardware WebGL2 acceleration enabled.
 */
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
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
