const { app, BrowserWindow } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const isDev = !app.isPackaged;
let djangoProcess = null;

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            preload: path.join(__dirname, '../preload/preload.js'),
            nodeIntegration: true,
            contextIsolation: false,
        },
        title: "PC Store Management"
    });

    if (isDev) {
        win.loadURL('http://localhost:5173');
        // win.webContents.openDevTools();
    } else {
        win.loadFile(path.join(__dirname, '../../dist/index.html'));
    }
}

const fs = require('fs');

function startDjangoServer() {
    if (isDev) {
        // In dev, we assume django is running already or we start it here
        // For simplicity, we just use the existing one
        console.log("Dev mode: assume django is running on port 8000");
    } else {
        const serverPath = path.join(process.resourcesPath, 'server', 'dist', 'manage');
        const userDataPath = app.getPath('userData');
        const dbPath = path.join(userDataPath, 'db.sqlite3');
        const resourceDbPath = path.join(process.resourcesPath, 'db.sqlite3');

        // Ensure DB exists in userData
        if (!fs.existsSync(dbPath)) {
            try {
                if (fs.existsSync(resourceDbPath)) {
                    fs.copyFileSync(resourceDbPath, dbPath);
                    console.log("Copied bundled database to userData.");
                } else {
                    console.log("No bundled database found, Django will create a new one if possible.");
                }
            } catch (e) {
                console.error("Failed to copy database:", e);
            }
        }

        console.log(`Starting Django server at ${serverPath} using DB at ${dbPath}`);

        djangoProcess = spawn(serverPath, ['runserver', '8000', '--noreload'], {
            env: { ...process.env, DATABASE_PATH: dbPath }
        });

        djangoProcess.stdout.on('data', (data) => console.log(`Django: ${data}`));
        djangoProcess.stderr.on('data', (data) => console.error(`Django Error: ${data}`));
    }
}

app.whenReady().then(() => {
    startDjangoServer();
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (djangoProcess) djangoProcess.kill();
    if (process.platform !== 'darwin') app.quit();
});

app.on('quit', () => {
    if (djangoProcess) djangoProcess.kill();
});
