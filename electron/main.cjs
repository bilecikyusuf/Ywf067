const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const GAME_TITLES = {
  'sayi-arenasi': 'Sayı Arenası',
  'oyun-2': 'Sayı Krallığı',
  'oyun-3': 'Serbest Dünya',
  'oyun-4': 'Kilitli Oda',
};

function getLaunchGameId() {
  const flag = process.argv.find((arg) => arg.startsWith('--game='));
  if (!flag) return null;
  const id = flag.slice('--game='.length).trim();
  return GAME_TITLES[id] ? id : null;
}

function safeFileName(title) {
  return String(title || 'Oyun').replace(/[<>:"/\\|?*]+/g, '').trim() || 'Oyun';
}

function getShortcutPath(title) {
  const desktop = app.getPath('desktop');
  const base = safeFileName(title);
  if (process.platform === 'win32') return path.join(desktop, `${base}.lnk`);
  if (process.platform === 'darwin') return path.join(desktop, `${base}.command`);
  return path.join(desktop, `${base}.desktop`);
}

function writeGameShortcut(gameId, rawTitle) {
  if (!GAME_TITLES[gameId]) {
    return { ok: false, error: 'Geçersiz oyun.' };
  }
  const title = rawTitle || GAME_TITLES[gameId];
  const targetPath = getShortcutPath(title);
  const args = app.isPackaged
    ? `--game=${gameId}`
    : `${path.join(__dirname, 'main.cjs')} --game=${gameId}`;
  const iconPath = path.join(__dirname, '..', 'public', 'novaplay-icon.png');
  const fallbackIcon = path.join(__dirname, '..', 'public', 'pwa-512x512.png');
  const resolvedIcon = fs.existsSync(iconPath) ? iconPath : fallbackIcon;

  try {
    if (process.platform === 'win32') {
      const ok = shell.writeShortcutLink(targetPath, 'create', {
        target: process.execPath,
        args,
        cwd: path.dirname(process.execPath),
        description: `${title} — Doğrudan Başlat`,
        icon: app.isPackaged ? process.execPath : resolvedIcon,
        iconIndex: 0,
      });
      return { ok, path: targetPath };
    }

    if (process.platform === 'darwin') {
      const script = `#!/bin/bash\n"${process.execPath}" ${args} &\n`;
      fs.writeFileSync(targetPath, script, { mode: 0o755 });
      return { ok: true, path: targetPath };
    }

    const desktopEntry = [
      '[Desktop Entry]',
      'Type=Application',
      `Name=${title}`,
      `Comment=${title} — Başlatıcı olmadan doğrudan aç`,
      `Exec="${process.execPath}" ${args}`,
      `Icon=${resolvedIcon}`,
      'Terminal=false',
      'Categories=Game;Education;',
      '',
    ].join('\n');
    fs.writeFileSync(targetPath, desktopEntry, { mode: 0o755 });
    return { ok: true, path: targetPath };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

function removeGameShortcut(gameId, rawTitle) {
  const title = rawTitle || GAME_TITLES[gameId];
  if (!title) return { ok: false };
  const targetPath = getShortcutPath(title);
  try {
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

function createWindow() {
  const launchGame = getLaunchGameId();
  const iconPng = path.join(__dirname, '..', 'public', 'novaplay-icon.png');
  const iconFallback = path.join(__dirname, '..', 'public', 'pwa-512x512.png');

  const win = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: launchGame ? GAME_TITLES[launchGame] : 'NovaPlay Launcher',
    backgroundColor: '#0b1020',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPng) ? iconPng : iconFallback,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
  if (launchGame) {
    win.loadFile(indexPath, { query: { game: launchGame, standalone: '1' } });
  } else {
    win.loadFile(indexPath);
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

ipcMain.handle('novaplay:create-shortcut', (_e, payload) =>
  writeGameShortcut(payload?.gameId, payload?.gameTitle)
);
ipcMain.handle('novaplay:remove-shortcut', (_e, payload) =>
  removeGameShortcut(payload?.gameId, payload?.gameTitle)
);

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
