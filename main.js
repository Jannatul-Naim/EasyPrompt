'use strict';

const {
  app,
  BrowserWindow,
  ipcMain,
  shell,
  safeStorage,
  globalShortcut,
  clipboard,
  dialog,
  Menu
} = require('electron');
const path = require('path');
const fs = require('fs');
const providers = require('./src/providers');

let win = null;
const activeRequests = new Map();

/* ------------------------------------------------------------------ */
/* Settings (stored in %APPDATA%/Easy Prompt/settings.json)            */
/* API keys are encrypted with Windows DPAPI via Electron safeStorage. */
/* ------------------------------------------------------------------ */

const DEFAULT_SETTINGS = {
  provider: 'ollama',
  models: {},
  baseUrls: {},
  keys: {},
  temperature: 0.7,
  theme: 'system',
  hotkey: 'CommandOrControl+Shift+Space',
  bounds: null
};

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let settingsCache = null;

function loadSettings() {
  if (settingsCache) return settingsCache;
  let data = {};
  try {
    data = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
  } catch { /* first run */ }
  settingsCache = {
    ...DEFAULT_SETTINGS,
    ...data,
    models: { ...(data.models || {}) },
    baseUrls: { ...(data.baseUrls || {}) },
    keys: { ...(data.keys || {}) }
  };
  return settingsCache;
}

function saveSettings(s) {
  settingsCache = s;
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2), 'utf8');
  } catch (e) {
    console.error('Failed to save settings', e);
  }
}

function encryptKey(k) {
  if (!k) return '';
  if (safeStorage.isEncryptionAvailable()) {
    return 'enc:' + safeStorage.encryptString(k).toString('base64');
  }
  return 'b64:' + Buffer.from(k, 'utf8').toString('base64');
}

function decryptKey(v) {
  if (!v) return '';
  try {
    if (v.startsWith('enc:')) return safeStorage.decryptString(Buffer.from(v.slice(4), 'base64'));
    if (v.startsWith('b64:')) return Buffer.from(v.slice(4), 'base64').toString('utf8');
  } catch { /* corrupted or from another user */ }
  return '';
}

/** Settings as the UI sees them: keys are never sent to the page. */
function publicSettings(s) {
  const hasKey = {};
  const keyHint = {};
  for (const id of Object.keys(providers.PROVIDERS)) {
    const k = decryptKey(s.keys[id]);
    hasKey[id] = !!k;
    keyHint[id] = k ? `${k.slice(0, 4)}••••${k.slice(-4)}` : '';
  }
  const { keys, bounds, ...rest } = s;
  return { ...rest, hasKey, keyHint };
}

/* ------------------------------------------------------------------ */
/* Window                                                              */
/* ------------------------------------------------------------------ */

function createWindow() {
  const s = loadSettings();
  const b = s.bounds || {};
  win = new BrowserWindow({
    width: b.width || 1280,
    height: b.height || 820,
    x: b.x,
    y: b.y,
    minWidth: 860,
    minHeight: 580,
    show: false,
    title: 'Easy Prompt',
    backgroundColor: '#f6f7fb',
    icon: path.join(__dirname, 'build', 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#f6f7fb', symbolColor: '#3b4050', height: 44 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });

  if (b.maximized) win.maximize();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());

  // Never open new windows inside the app; send links to the real browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());

  win.on('close', () => {
    const st = loadSettings();
    st.bounds = { ...win.getNormalBounds(), maximized: win.isMaximized() };
    saveSettings(st);
  });
  win.on('closed', () => { win = null; });
}

function showAndFocus() {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  win.webContents.send('app:focus-input');
}

function registerHotkey() {
  globalShortcut.unregisterAll();
  const key = loadSettings().hotkey;
  if (!key) return;
  try {
    globalShortcut.register(key, () => {
      if (win && win.isFocused()) win.minimize();
      else showAndFocus();
    });
  } catch (e) {
    console.warn('Could not register hotkey', key, e.message);
  }
}

/* ------------------------------------------------------------------ */
/* IPC                                                                 */
/* ------------------------------------------------------------------ */

ipcMain.handle('settings:get', () => ({
  settings: publicSettings(loadSettings()),
  providers: providers.publicList(),
  version: app.getVersion()
}));

ipcMain.handle('settings:set', (_e, patch = {}) => {
  const s = loadSettings();
  if (typeof patch.provider === 'string' && providers.PROVIDERS[patch.provider]) s.provider = patch.provider;
  if (typeof patch.temperature === 'number') s.temperature = Math.min(2, Math.max(0, patch.temperature));
  if (['system', 'light', 'dark'].includes(patch.theme)) s.theme = patch.theme;
  if (patch.models) Object.assign(s.models, patch.models);
  if (patch.baseUrls) Object.assign(s.baseUrls, patch.baseUrls);
  if (patch.keys) {
    for (const [id, val] of Object.entries(patch.keys)) {
      if (!providers.PROVIDERS[id]) continue;
      const v = String(val || '').trim();
      if (v) s.keys[id] = encryptKey(v);
      else delete s.keys[id];
    }
  }
  saveSettings(s);
  return publicSettings(s);
});

ipcMain.handle('models:list', async (_e, id) => {
  const s = loadSettings();
  try {
    const models = await providers.listModels(id, { apiKey: decryptKey(s.keys[id]), baseUrl: s.baseUrls[id] });
    return { ok: true, models };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  }
});

ipcMain.handle('chat:start', async (e, reqId, payload = {}) => {
  const s = loadSettings();
  const ctrl = new AbortController();
  activeRequests.set(reqId, ctrl);
  const send = (type, data) => {
    if (!e.sender.isDestroyed()) e.sender.send('chat:event', { reqId, type, data });
  };
  try {
    await providers.streamChat({
      provider: payload.provider,
      model: payload.model,
      messages: payload.messages,
      temperature: payload.temperature,
      apiKey: decryptKey(s.keys[payload.provider]),
      baseUrl: s.baseUrls[payload.provider],
      signal: ctrl.signal,
      onDelta: (t) => send('delta', t),
      onThinking: () => send('thinking')
    });
    return { ok: true };
  } catch (err) {
    if (ctrl.signal.aborted) return { ok: true, aborted: true };
    return { ok: false, error: err.message || String(err) };
  } finally {
    activeRequests.delete(reqId);
  }
});

ipcMain.handle('chat:abort', (_e, reqId) => {
  const c = activeRequests.get(reqId);
  if (c) c.abort();
  return true;
});

ipcMain.handle('clipboard:write', (_e, text) => {
  clipboard.writeText(String(text || ''));
  return true;
});

ipcMain.handle('open:external', (_e, url) => {
  if (typeof url === 'string' && /^https:\/\//i.test(url)) shell.openExternal(url);
  return true;
});

ipcMain.handle('file:save', async (_e, name, content) => {
  if (!win) return { ok: false };
  const r = await dialog.showSaveDialog(win, {
    defaultPath: name || 'prompt.md',
    filters: [
      { name: 'Markdown', extensions: ['md'] },
      { name: 'Text', extensions: ['txt'] }
    ]
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  fs.writeFileSync(r.filePath, String(content || ''), 'utf8');
  return { ok: true, path: r.filePath };
});

ipcMain.handle('window:overlay', (_e, o = {}) => {
  try {
    if (win && o.color && o.symbolColor) {
      win.setTitleBarOverlay({ color: o.color, symbolColor: o.symbolColor, height: 44 });
      win.setBackgroundColor(o.color);
    }
  } catch { /* not supported on this platform */ }
  return true;
});

/* ------------------------------------------------------------------ */
/* App lifecycle                                                       */
/* ------------------------------------------------------------------ */

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showAndFocus);
  app.setAppUserModelId('com.easyprompt.app');
  Menu.setApplicationMenu(null);

  app.whenReady().then(() => {
    createWindow();
    registerHotkey();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
