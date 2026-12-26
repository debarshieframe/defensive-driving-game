// Desktop wrapper used for the Windows .exe
const { app, BrowserWindow, Menu } = require('electron');
const path = require('node:path');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 960, minHeight: 600, backgroundColor: '#ffc814',
    title: 'Road Safety Game', webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
});
app.on('window-all-closed', () => app.quit());
