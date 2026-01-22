// Agent Arcade Desktop Widget - Electron Main Process
const { app, BrowserWindow, Tray, Menu, screen, ipcMain, nativeImage } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;
let isQuitting = false;

// Widget settings
const WIDGET_CONFIG = {
    width: 320,
    height: 400,
    position: 'bottom-right', // 'top-left', 'top-right', 'bottom-left', 'bottom-right'
    opacity: 0.95,
    alwaysOnTop: true,
    serverUrl: 'ws://localhost:8765/game'
};

function createWindow() {
    const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().workAreaSize;

    // Calculate position based on config
    let x, y;
    switch (WIDGET_CONFIG.position) {
        case 'top-left':
            x = 20;
            y = 20;
            break;
        case 'top-right':
            x = screenWidth - WIDGET_CONFIG.width - 20;
            y = 20;
            break;
        case 'bottom-left':
            x = 20;
            y = screenHeight - WIDGET_CONFIG.height - 20;
            break;
        case 'bottom-right':
        default:
            x = screenWidth - WIDGET_CONFIG.width - 20;
            y = screenHeight - WIDGET_CONFIG.height - 20;
            break;
    }

    mainWindow = new BrowserWindow({
        width: WIDGET_CONFIG.width,
        height: WIDGET_CONFIG.height,
        x: x,
        y: y,
        frame: false,
        transparent: true,
        alwaysOnTop: WIDGET_CONFIG.alwaysOnTop,
        skipTaskbar: true,
        resizable: false,
        hasShadow: true,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    mainWindow.setOpacity(WIDGET_CONFIG.opacity);
    mainWindow.loadFile('widget.html');

    mainWindow.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            mainWindow.hide();
        }
    });

    // Enable dragging
    mainWindow.webContents.on('did-finish-load', () => {
        mainWindow.webContents.send('init', WIDGET_CONFIG);
    });
}

function createTray() {
    // Create a simple icon
    const iconPath = path.join(__dirname, 'icon.png');
    let trayIcon;

    try {
        trayIcon = nativeImage.createFromPath(iconPath);
    } catch (e) {
        // Create a simple colored icon if file doesn't exist
        trayIcon = nativeImage.createEmpty();
    }

    if (trayIcon.isEmpty()) {
        // Create a 16x16 colored square as fallback
        const size = 16;
        const canvas = Buffer.alloc(size * size * 4);
        for (let i = 0; i < size * size; i++) {
            canvas[i * 4] = 0;      // R
            canvas[i * 4 + 1] = 255; // G
            canvas[i * 4 + 2] = 255; // B
            canvas[i * 4 + 3] = 255; // A
        }
        trayIcon = nativeImage.createFromBuffer(canvas, { width: size, height: size });
    }

    tray = new Tray(trayIcon);
    tray.setToolTip('Agent Arcade Widget');

    const contextMenu = Menu.buildFromTemplate([
        {
            label: 'Show Widget',
            click: () => mainWindow.show()
        },
        {
            label: 'Position',
            submenu: [
                {
                    label: 'Top Left',
                    click: () => setPosition('top-left')
                },
                {
                    label: 'Top Right',
                    click: () => setPosition('top-right')
                },
                {
                    label: 'Bottom Left',
                    click: () => setPosition('bottom-left')
                },
                {
                    label: 'Bottom Right',
                    click: () => setPosition('bottom-right')
                }
            ]
        },
        {
            label: 'Always on Top',
            type: 'checkbox',
            checked: WIDGET_CONFIG.alwaysOnTop,
            click: (menuItem) => {
                WIDGET_CONFIG.alwaysOnTop = menuItem.checked;
                mainWindow.setAlwaysOnTop(menuItem.checked);
            }
        },
        {
            label: 'Opacity',
            submenu: [
                { label: '100%', click: () => setOpacity(1.0) },
                { label: '90%', click: () => setOpacity(0.9) },
                { label: '80%', click: () => setOpacity(0.8) },
                { label: '70%', click: () => setOpacity(0.7) }
            ]
        },
        { type: 'separator' },
        {
            label: 'Open Arcade',
            click: () => {
                require('electron').shell.openExternal('file://' + path.join(__dirname, '..', 'index.html'));
            }
        },
        { type: 'separator' },
        {
            label: 'Quit',
            click: () => {
                isQuitting = true;
                app.quit();
            }
        }
    ]);

    tray.setContextMenu(contextMenu);

    tray.on('click', () => {
        mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    });
}

function setPosition(position) {
    WIDGET_CONFIG.position = position;
    const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().workAreaSize;

    let x, y;
    switch (position) {
        case 'top-left':
            x = 20;
            y = 20;
            break;
        case 'top-right':
            x = screenWidth - WIDGET_CONFIG.width - 20;
            y = 20;
            break;
        case 'bottom-left':
            x = 20;
            y = screenHeight - WIDGET_CONFIG.height - 20;
            break;
        case 'bottom-right':
        default:
            x = screenWidth - WIDGET_CONFIG.width - 20;
            y = screenHeight - WIDGET_CONFIG.height - 20;
            break;
    }

    mainWindow.setPosition(x, y);
}

function setOpacity(value) {
    WIDGET_CONFIG.opacity = value;
    mainWindow.setOpacity(value);
}

// IPC handlers
ipcMain.on('minimize', () => {
    mainWindow.hide();
});

ipcMain.on('drag-start', (event, { x, y }) => {
    // Store initial position for drag
});

app.whenReady().then(() => {
    createWindow();
    createTray();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

app.on('before-quit', () => {
    isQuitting = true;
});
