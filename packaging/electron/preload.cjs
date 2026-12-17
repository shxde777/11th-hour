const { contextBridge, ipcRenderer } = require('electron');

/**
 * Sandboxed preload bridge (`packaging/electron/preload.cjs`, Roadmap S3).
 * Exposes atomic native file persistence for all 11th Hour save/settings keys without
 * disabling Chromium contextIsolation or sandbox mode.
 */
contextBridge.exposeInMainWorld('__11hNativeSave', {
  available: true,
  loadSync() {
    try {
      return ipcRenderer.sendSync('11h:save-load-sync');
    } catch {
      return null;
    }
  },
  save(bundleJson) {
    try {
      return ipcRenderer.invoke('11h:save-write', String(bundleJson ?? ''));
    } catch {
      return Promise.resolve(false);
    }
  },
  clear() {
    try {
      return ipcRenderer.invoke('11h:save-clear');
    } catch {
      return Promise.resolve(false);
    }
  },
});
