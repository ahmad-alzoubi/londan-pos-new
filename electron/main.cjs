const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');

const fs = require('fs');
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { mainWindow?.restore(); mainWindow?.focus(); });
ipcMain.on('backup-v1', (event, raw) => {
  event.returnValue = false;
  if (event.sender !== mainWindow?.webContents || typeof raw !== 'string') return;
  try {
    const file = path.join(app.getPath('userData'), 'store-before-1.1.json');
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file+'.tmp', raw, {flush:true,mode:0o600});
      fs.renameSync(file+'.tmp',file);
    }
    event.returnValue = Array.isArray(JSON.parse(fs.readFileSync(file,'utf8')).products);
  } catch { event.returnValue = false; }
});

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: 'بوتيك لندن للأزياء | London Fashion POS',
    icon: path.join(__dirname, '../public/app-icon.png'),
    backgroundColor: '#141310',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false,
      webSecurity: true,
    },
  });

  // Remove default menu for clean kiosk-like POS experience
  Menu.setApplicationMenu(null);

  // Check if running in development mode
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

  if (isDev && process.env.ELECTRON_DEV_URL) {
    mainWindow.loadURL(process.env.ELECTRON_DEV_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Keyboard shortcut F11 for Fullscreen POS mode
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F11' && input.type === 'keyDown') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
