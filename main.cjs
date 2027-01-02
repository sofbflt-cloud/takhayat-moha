/*! © 2027 نطيرو. All rights reserved. Third-party parts belong to their authors: see Crédits. */
// نطيرو for Windows: opens the game directly inside the app.
const { app, BrowserWindow, clipboard, ipcMain, Menu, powerSaveBlocker, protocol, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const TELEGRAM = 'https://t.me/' + 'tekhyat' + String.fromCharCode(78, 49, 49);
const HOME = 'app://game/'; const GAME = path.join(__dirname, 'game');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.flac': 'audio/flac', '.woff2': 'font/woff2', '.woff': 'font/woff', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'";

app.setName('نطيرو'); if (!app.commandLine.hasSwitch('user-data-dir')) { const appData = app.getPath('appData'); const userData = path.join(appData, 'نطيرو'); const legacyData = path.join(appData, String.fromCharCode(84, 69, 75, 72, 89, 65, 84) + ' ' + String.fromCharCode(78, 49, 49)); try { if (fs.existsSync(legacyData) && !fs.existsSync(userData)) fs.renameSync(legacyData, userData); } catch (error) { console.warn('Could not migrate previous save folder:', error.message); } app.setPath('userData', userData); }   // Migrate existing saves before selecting the Natiru data folder.
app.commandLine.appendSwitch('force_high_performance_gpu');            // laptops with two graphics cards
app.commandLine.appendSwitch('ignore-gpu-blocklist');                  // old drivers: slow is better than nothing
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// --- the log a buyer can send: no name, no code, no folder of theirs in it
const LOGS = path.join(app.getPath('userData'), 'logs'); const LOG = path.join(LOGS, 'natiru.log'); const LEGACY_LOG = path.join(LOGS, 'tekhyat.log');
const scrub = (s) => String(s).replace(/[A-Z]:\\Users\\[^\\/\r\n]+/gi, '~').replace(/NT-[0-9A-Z_-]{24,}/gi, 'NT-(code)');
function log(...a) { try { fs.appendFileSync(LOG, `${new Date().toISOString()} ${scrub(a.join(' '))}\n`); } catch { /* disk full or locked: the game goes on */ } }
try { fs.mkdirSync(LOGS, { recursive: true }); if (fs.existsSync(LEGACY_LOG) && !fs.existsSync(LOG)) fs.renameSync(LEGACY_LOG, LOG); if (fs.existsSync(LOG) && fs.statSync(LOG).size > 1e6) fs.renameSync(LOG, path.join(LOGS, 'natiru-old.log')); } catch { /* same */ }

let win = null; let open = true; let reason = ''; let crashes = 0;

const serve = async (req) => {
  const url = new URL(req.url); let name = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const own = url.host === 'shell'; if (own ? !['error.html', 'cairo-arabic.woff2', 'cairo-latin.woff2'].includes(name) : url.host !== 'game' || !open) return new Response('No', { status: 403 });
  if (!own && !name) name = 'index.html'; const root = own ? path.join(__dirname, 'shell') : GAME; const file = path.normalize(path.join(root, name)); if (!file.startsWith(root + path.sep)) return new Response('No', { status: 403 });
  try { return new Response(await fs.promises.readFile(file), { headers: { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': CSP } }); } catch { log('missing', name); return new Response('Not found', { status: 404 }); }
};
const show = (page) => { if (win && !win.isDestroyed()) void win.loadURL(page).catch((e) => log('load', page, e.message)); };
const fail = (why) => { log('ERROR SCREEN', why); reason = why; show('app://shell/error.html'); };

function create() {
  win = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 480, fullscreen: true, autoHideMenuBar: true, backgroundColor: '#07140d', title: 'نطيرو', icon: path.join(__dirname, 'icon.ico'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: !app.isPackaged, backgroundThrottling: true, spellcheck: false } });
  const w = win.webContents;
  w.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  w.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) e.preventDefault(); });
  w.on('console-message', (e) => { if (e.level === 'warning' || e.level === 'error') log(e.level, e.message.slice(0, 600)); });
  w.on('render-process-gone', (_e, d) => { if (d.reason === 'clean-exit') return; crashes++; fail(`${d.reason} (${d.exitCode})`); });
  w.on('unresponsive', () => log('not responding')); w.on('responsive', () => log('responding again'));
  w.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); } });
  win.on('close', () => { session.defaultSession.flushStorageData(); }); win.on('closed', () => { win = null; });
}

async function begin() {
  open = true;
  create();
  show(HOME);
}

ipcMain.handle('pc', () => '');
ipcMain.handle('activate', async () => 'ok');
ipcMain.handle('status', () => ({ code: '', why: '', state: 'ok' }));
ipcMain.handle('garage', () => true);
ipcMain.handle('copy', (_e, t) => { clipboard.writeText(t.slice(0, 400)); return true; });
ipcMain.handle('paste', () => clipboard.readText().slice(0, 2000));
ipcMain.handle('telegram', () => shell.openExternal(TELEGRAM));
ipcMain.handle('logs', () => shell.showItemInFolder(LOG));
ipcMain.handle('reason', () => ({ why: reason, again: crashes < 3 }));
ipcMain.handle('restart', () => { app.relaunch(); app.exit(0); });
ipcMain.handle('quit', () => app.quit());
ipcMain.handle('fullscreen', () => { if (win) win.setFullScreen(!win.isFullScreen()); });

process.on('uncaughtException', (e) => { log('main', e.stack ?? e.message); if (win) fail('app'); });
process.on('unhandledRejection', (e) => log('main promise', e?.stack ?? e));
app.commandLine.appendSwitch('js-flags', '--expose-gc');   // the game clears its memory at the start of a drive, not in the middle
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('child-process-gone', (_e, d) => log('process gone', d.type, d.reason, d.exitCode));
  void app.whenReady().then(async () => {
    log('start', app.getVersion(), process.getSystemVersion(), process.arch); Menu.setApplicationMenu(null); powerSaveBlocker.start('prevent-display-sleep'); protocol.handle('app', serve);
    const mine = (wc, what) => ['media', 'fullscreen', 'pointerLock', 'clipboard-sanitized-write'].includes(what) && (wc?.getURL() ?? '').startsWith('app://');
    session.defaultSession.setPermissionRequestHandler((wc, what, ok) => ok(mine(wc, what))); session.defaultSession.setPermissionCheckHandler((wc, what) => mine(wc, what));
    setInterval(() => session.defaultSession.flushStorageData(), 15000);   // money and settings reach the disk even if Windows dies
    app.getGPUInfo('basic').then((g) => log('graphics', JSON.stringify(g.gpuDevice ?? []))).catch(() => {});
    await begin();
  });
}
