const { app, BrowserWindow, dialog } = require('electron');
const path = require('node:path');

let serverInstance = null;

async function createWindow() {
  try {
    process.env.TASKAPP_DATA_DIR = path.join(app.getPath('userData'), 'taskapp-data');

    const { startServer } = require(path.join(__dirname, '..', 'server', 'index.js'));
    const { server, port } = await startServer(0);
    serverInstance = server;

    const win = new BrowserWindow({
      width: 1280,
      height: 860,
      minWidth: 960,
      minHeight: 640,
      title: 'Task Management Application',
      autoHideMenuBar: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    await win.loadURL(`http://127.0.0.1:${port}`);
  } catch (err) {
    dialog.showErrorBox('Startup Error', err instanceof Error ? err.stack || err.message : String(err));
    app.quit();
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (serverInstance) {
    serverInstance.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
