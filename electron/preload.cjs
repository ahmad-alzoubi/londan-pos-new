const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  backupStore: raw => ipcRenderer.sendSync('backup-v1',raw),
  platform: process.platform,
  version: process.versions.electron,
});
