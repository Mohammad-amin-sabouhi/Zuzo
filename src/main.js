'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, Menu, session, Notification, screen, desktopCapturer } = require('electron');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { pathToFileURL } = require('url');
const { spawn } = require('child_process');
const { Store, mimeOf } = require('./main/store');
const sysinfo = require('./main/sysinfo');
const providers = require('./main/providers');
const { runAgent } = require('./main/agent');
const { runShell } = require('./main/tools');
const mouse = require('./main/mouse');
const localModels = require('./main/localmodels');
const liveModels = require('./main/liveModels');
const serverClient = require('./main/serverClient');
const mcpmod = require('./main/mcp');

const isDev = process.argv.includes('--dev');
const APP_INDEX = path.join(__dirname, 'index.html');
const APP_URL = pathToFileURL(APP_INDEX).href;
let mainWindow = null;

function isTrustedSender(event) {
  try {
    const frame = event && event.senderFrame;
    if (!frame || frame.parent) return false;
    const u = new URL(frame.url);
    const app = new URL(APP_URL);
    return u.protocol === 'file:' && decodeURIComponent(u.pathname).toLowerCase() === decodeURIComponent(app.pathname).toLowerCase();
  } catch { return false; }
}
function handle(channel, fn) {
  ipcMain.handle(channel, (event, ...args) => {
    if (!isTrustedSender(event)) throw new Error('درخواست غیرمجاز');
    return fn(event, ...args);
  });
}
function on(channel, fn) {
  ipcMain.on(channel, (event, ...args) => {
    if (!isTrustedSender(event)) return;
    return fn(event, ...args);
  });
}
let store = null;
const runs = new Map();
const approvals = new Map();
const serverApprovals = new Map();
let approvalSeq = 0;
let serverConfig = { url: 'http://127.0.0.1:8787', token: '', connected: false, autoConnect: false, name: '' };

function abortRun(runId) {
  const r = runs.get(runId);
  if (r) {
    try { r.controller.abort(); } catch {}
    if (r.server) { try { serverClient.stopChat(serverConfig, { runId }).catch(() => {}); } catch {} }
  }
  for (const [id, a] of approvals) {
    if (a.runId === runId) { approvals.delete(id); try { a.resolve(false); } catch {} }
  }
  for (const [id, a] of serverApprovals) {
    if (a.runId === runId) { serverApprovals.delete(id); try { serverClient.approve(serverConfig, a.approvalId, false).catch(() => {}); } catch {} }
  }
}

app.setName('Zuzo');
try { app.setPath('userData', path.join(app.getPath('appData'), 'Zuzo')); } catch {}
try { app.setAppUserModelId('com.zuzo.agent'); } catch {}

protocol.registerSchemesAsPrivileged([
  { scheme: 'zuzo-local', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: false } },
  { scheme: 'zuzo-live', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true, bypassCSP: false } },
]);

if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });
}

function resolveInside(root, rel) {
  const abs = path.resolve(root, String(rel || ''));
  const r = path.relative(path.resolve(root), abs);
  if (r === '..' || r.startsWith('..' + path.sep) || path.isAbsolute(r)) throw new Error('مسیر غیرمجاز');
  return abs;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320, height: 860, minWidth: 920, minHeight: 620,
    backgroundColor: '#0b0c10',
    title: 'Zuzo',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      spellcheck: false,
    },
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.once('ready-to-show', () => { mainWindow.show(); if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' }); });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (String(url).split('#')[0] === APP_URL) return;
    e.preventDefault();
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
  });
  mainWindow.webContents.on('will-redirect', (e, url) => {
    if (String(url).split('#')[0] !== APP_URL) e.preventDefault();
  });
  mainWindow.webContents.on('will-attach-webview', (e) => { e.preventDefault(); });
  mainWindow.loadFile(APP_INDEX);
  startCursorFeed(mainWindow);
  mainWindow.on('closed', () => {
    stopCursorFeed();
    for (const runId of [...runs.keys()]) abortRun(runId);
    runs.clear();
    try { mouse.stop(); } catch {}
    mainWindow = null;
  });
}

/* Feed the real desktop cursor position to the UI so characters can follow the mouse
   even when it is moved outside the app window (for example by the Mouse agent). */
let cursorTimer = null;
let lastCursorKey = '';
function startCursorFeed(win) {
  stopCursorFeed();
  lastCursorKey = '';
  cursorTimer = setInterval(() => {
    try {
      if (!win || win.isDestroyed() || !win.isVisible() || win.isMinimized()) return;
      const p = screen.getCursorScreenPoint();
      const b = win.getBounds();
      const x = p.x - b.x, y = p.y - b.y;
      const inside = x >= 0 && y >= 0 && x <= b.width && y <= b.height;
      const key = x + ',' + y + ',' + (inside ? 1 : 0);
      if (key === lastCursorKey) return;
      lastCursorKey = key;
      win.webContents.send('cursor:pos', { x, y, inside, w: b.width, h: b.height });
    } catch {}
  }, 40);
}
function stopCursorFeed() { if (cursorTimer) { clearInterval(cursorTimer); cursorTimer = null; } }

function registerProtocol() {
  protocol.handle('zuzo-live', async (req) => {
    try {
      const u = new URL(req.url);
      const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
      const full = liveModels.resolveInside(rel);
      const data = await fsp.readFile(full);
      const ext = path.extname(full).toLowerCase();
      const mime = ext === '.wasm' ? 'application/wasm' : (ext === '.js' || ext === '.mjs') ? 'text/javascript' : ext === '.onnx' ? 'application/octet-stream' : ext === '.tsv' ? 'text/tab-separated-values' : mimeOf(ext);
      return new Response(data, { headers: { 'content-type': mime, 'cache-control': 'no-cache', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' } });
    } catch { return new Response('Not found', { status: 404 }); }
  });

  protocol.handle('zuzo-local', async (req) => {
    try {
      const u = new URL(req.url);
      const file = path.basename(decodeURIComponent(u.pathname));
      if (!file) return new Response('Not found', { status: 404 });
      const full = u.hostname === 'bg' ? resolveInside(store.backgroundsDir, file) : resolveInside(store.libraryDir, file);
      const data = await fsp.readFile(full);
      return new Response(data, { headers: { 'content-type': mimeOf(path.extname(file).toLowerCase()), 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
    } catch { return new Response('Not found', { status: 404 }); }
  });
}

function registerIpc() {
  handle('app:info', () => {
    let version = app.getVersion();
    return { version, name: 'Zuzo', platform: process.platform, dataDir: store.dataDir, workspaceDir: store.workspaceDir, versions: { electron: process.versions.electron, node: process.versions.node, chrome: process.versions.chrome } };
  });

  handle('store:get', async () => { const s = await store.readState(); return s && typeof s === 'object' ? s : null; });
  handle('store:set', async (_e, state) => {
    if (!state || typeof state !== 'object') return false;
    await store.writeState(state);
    return true;
  });

  handle('provider:chatOnce', async (_e, { provider, messages, opts }) => {
    try { return { ok: true, ...(await providers.chatOnce(provider, messages || [], opts || {})) }; }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  });
  handle('provider:chatStream', async (event, { provider, messages, opts, streamId }) => {
    const sender = event.sender;
    const send = (ev) => { try { if (!sender.isDestroyed()) sender.send('provider:chatStream:event', { streamId, ...ev }); } catch {} };
    try {
      const r = await providers.streamChat(provider, {
        messages: messages || [],
        temperature: opts && opts.temperature,
        maxTokens: opts && opts.maxTokens,
        reasoningEffort: opts && opts.reasoningEffort,
        onEvent: send,
      });
      return { ok: true, ...r };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });
  handle('provider:test', async (_e, provider) => providers.testProvider(provider));
  handle('provider:models', async (_e, provider) => {
    try { return { ok: true, models: await providers.listModels(provider) }; }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  });

  handle('mcp:test', async (_e, server) => {
    try {
      const s = server && typeof server === 'object' ? server : {};
      const transport = s.transport === 'stdio' ? 'stdio' : 'http';
      const cfg = { id: s.id || 'test', name: s.name || 'MCP', transport, enabled: true };
      if (transport === 'http') {
        cfg.url = String(s.url || '').trim();
        if (!/^https?:\/\//i.test(cfg.url)) return { ok: false, error: 'MCP URL must start with http:// or https://' };
        cfg.headers = s.headers && typeof s.headers === 'object' ? s.headers : {};
      } else {
        cfg.command = String(s.command || '').trim();
        if (!cfg.command) return { ok: false, error: 'MCP stdio command is required.' };
        cfg.args = Array.isArray(s.args) ? s.args.map(String) : [];
        cfg.env = s.env && typeof s.env === 'object' ? s.env : {};
      }
      return await mcpmod.testServer(cfg);
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });

  handle('agent:run', async (event, payload) => {
    const runId = payload && payload.runId ? String(payload.runId) : 'run_' + Date.now();
    const sender = event.sender;
    const controller = new AbortController();
    runs.set(runId, { controller, sender });
    const send = (ev) => { if (!sender.isDestroyed()) sender.send('agent:event', { runId, ...ev }); };
    const requestApproval = (info) => new Promise((resolve) => {
      const approvalId = 'ap_' + (++approvalSeq);
      const timer = setTimeout(() => { if (approvals.has(approvalId)) { approvals.delete(approvalId); resolve(false); } }, 180000);
      approvals.set(approvalId, { resolve: (ok) => { clearTimeout(timer); resolve(!!ok); }, runId });
      if (!sender.isDestroyed()) sender.send('agent:approval', { runId, approvalId, ...info });
    });
    try {
      const workspace = payload.workspace || store.workspaceDir;
      try { await fsp.mkdir(workspace, { recursive: true }); } catch {}
      const memories = payload.config && payload.config.loadMemory ? await store.readAllMemory() : (payload.config && payload.config.memories) || {};
      const persisted = await store.readState().catch(() => null);
      const persistedAutoApprove = !!(persisted && persisted.settings && persisted.settings.agent && persisted.settings.agent.autoApproveCommands === true);
      const incomingConfig = payload.config || {};
      const agentSettings = { ...(incomingConfig.agentSettings || {}), autoApproveCommands: persistedAutoApprove };
      const mcpServers = Array.isArray(incomingConfig.mcpServers) ? incomingConfig.mcpServers : (Array.isArray(persisted && persisted.mcpServers) ? persisted.mcpServers : []);
      const result = await runAgent({
        provider: payload.provider,
        messages: payload.messages || [],
        workspace,
        config: { ...incomingConfig, mcpServers, agentSettings, memories },
        send,
        requestApproval,
        memory: { append: (fact) => store.appendMemory(fact) },
        signal: controller.signal,
      });
      send({ type: 'done', ...result });
      return { ok: true, ...result };
    } catch (e) {
      if (e && e.name === 'AbortError') {
        send({ type: 'stopped' });
        return { ok: false, stopped: true, error: 'stopped' };
      }
      send({ type: 'error', error: e.message || String(e) });
      return { ok: false, error: e.message || String(e) };
    } finally {
      runs.delete(runId);
      for (const [id, a] of approvals) if (a.runId === runId) { approvals.delete(id); try { a.resolve(false); } catch {} }
    }
  });
  on('agent:abort', (_e, runId) => { abortRun(runId); });
  on('agent:approval-result', (_e, { approvalId, ok }) => {
    const sa = serverApprovals.get(approvalId);
    if (sa) {
      serverApprovals.delete(approvalId);
      try { serverClient.approve(serverConfig, sa.approvalId, ok).catch(() => {}); } catch {}
      return;
    }
    const a = approvals.get(approvalId);
    if (a) { approvals.delete(approvalId); a.resolve(ok); }
  });

  /* ---------- Zuzo Server connection ---------- */
  function serverCfgFromState(state) {
    const s = (state && state.server) || {};
    return {
      url: serverClient.normalizeUrl(s.url || serverConfig.url),
      token: typeof s.token === 'string' ? s.token : serverConfig.token,
      connected: !!s.connected,
      autoConnect: !!s.autoConnect,
      name: s.name || serverConfig.name || '',
    };
  }
  handle('server:get', async () => {
    try {
      const st = await store.readState();
      if (st && st.server) serverConfig = { ...serverConfig, ...serverCfgFromState(st) };
    } catch {}
    return { ...serverConfig };
  });
  handle('server:set', async (_e, patch) => {
    const p = patch && typeof patch === 'object' ? patch : {};
    if (p.url !== undefined) serverConfig.url = serverClient.normalizeUrl(p.url);
    if (p.token !== undefined) serverConfig.token = String(p.token || '');
    if (p.autoConnect !== undefined) serverConfig.autoConnect = !!p.autoConnect;
    if (p.name !== undefined) serverConfig.name = String(p.name || '');
    return { ...serverConfig };
  });
  handle('server:discover', async () => {
    const homes = [];
    if (process.env.ZUZO_SERVER_HOME) homes.push(process.env.ZUZO_SERVER_HOME);
    try { homes.push(path.join(app.getPath('home'), '.zuzo-server')); } catch {}
    for (const home of homes) {
      try {
        const file = path.join(home, 'desktop-connect.json');
        if (!fs.existsSync(file)) continue;
        const j = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (j && j.url && j.token) {
          return { ok: true, url: serverClient.normalizeUrl(j.url), token: String(j.token), name: String(j.name || 'Zuzo Server'), code: String(j.code || '') };
        }
      } catch {}
    }
    return { ok: false, error: 'Local Zuzo Server was not found. Start the server or paste a connection code.' };
  });
  handle('server:test', async (_e, cfg) => {
    const c = cfg ? { ...serverConfig, ...cfg } : serverConfig;
    return serverClient.test(c);
  });
  handle('server:connect', async (_e, cfg) => {
    const c = cfg ? { ...serverConfig, ...cfg } : serverConfig;
    c.url = serverClient.normalizeUrl(c.url);
    const r = await serverClient.test(c);
    if (r.ok) {
      serverConfig = { ...serverConfig, ...c, url: c.url, connected: true, name: r.name || c.name || 'Zuzo Server' };
      return { ok: true, name: serverConfig.name, version: r.version || '' };
    }
    serverConfig = { ...serverConfig, ...c, url: c.url, connected: false };
    return { ok: false, error: r.error || 'Connection failed' };
  });
  handle('server:disconnect', async () => {
    for (const [runId, r] of runs) {
      if (r.server) { try { r.controller.abort(); } catch {} runs.delete(runId); }
    }
    for (const [id, a] of serverApprovals) { serverApprovals.delete(id); try { serverClient.approve(serverConfig, a.approvalId, false).catch(() => {}); } catch {} }
    serverConfig.connected = false;
    return { ok: true, connected: false };
  });
  handle('server:status', async (_e, cfg) => serverClient.status(cfg ? { ...serverConfig, ...cfg } : serverConfig));
  handle('server:providers', async (_e, cfg) => serverClient.providers(cfg ? { ...serverConfig, ...cfg } : serverConfig));
  handle('server:local', async (_e, cfg) => serverClient.localStatus(cfg ? { ...serverConfig, ...cfg } : serverConfig));
  handle('server:hardware', async (_e, cfg) => serverClient.hardware(cfg ? { ...serverConfig, ...cfg } : serverConfig));
  handle('server:commands', async (_e, cfg) => serverClient.commands(cfg ? { ...serverConfig, ...cfg } : serverConfig));
  handle('server:telegramStatus', async (_e, cfg) => serverClient.telegramStatus(cfg ? { ...serverConfig, ...cfg } : serverConfig));
  handle('server:telegramSetup', async (_e, body) => serverClient.telegramSetup(serverConfig, body || {}));
  handle('server:telegramStart', async () => serverClient.telegramStart(serverConfig));
  handle('server:telegramStop', async () => serverClient.telegramStop(serverConfig));
  handle('server:telegramTest', async (_e, body) => serverClient.telegramTest(serverConfig, body || {}));
  handle('server:telegramDetect', async (_e, body) => serverClient.telegramDetect(serverConfig, body || {}));
  handle('server:localPull', async (event, payload) => {
    const runId = payload && payload.runId ? String(payload.runId) : 'pull_' + Date.now();
    const sender = event.sender;
    const controller = new AbortController();
    runs.set(runId, { controller, sender, server: true });
    const send = (ev) => { if (!sender.isDestroyed()) sender.send('server:local-event', { runId, ...ev }); };
    try {
      const r = await serverClient.localPull(serverConfig, payload.model, { signal: controller.signal, onEvent: send });
      send({ type: 'done', ...r });
      return { ok: true, ...r };
    } catch (e) {
      if (e && e.name === 'AbortError') return { ok: false, stopped: true, error: 'stopped' };
      send({ type: 'error', error: e.message || String(e) });
      return { ok: false, error: e.message || String(e) };
    } finally { runs.delete(runId); }
  });
  handle('server:chat', async (event, payload) => {
    const runId = payload && payload.runId ? String(payload.runId) : 'run_' + Date.now();
    const sender = event.sender;
    const controller = new AbortController();
    runs.set(runId, { controller, sender, server: true });
    const send = (ev) => { if (!sender.isDestroyed()) sender.send('agent:event', { ...ev, runId }); };
    try {
      const result = await serverClient.chatStream(serverConfig, payload, {
        signal: controller.signal,
        onEvent: (ev) => {
          if (ev.type === 'approval') {
            const approvalId = ev.approvalId || ('sap_' + Date.now());
            serverApprovals.set(approvalId, { runId, approvalId, createdAt: Date.now() });
            if (!sender.isDestroyed()) sender.send('agent:approval', { runId, approvalId, command: ev.command || '', cwd: ev.cwd || '', timeout: ev.timeout || 60 });
            return;
          }
          if (ev.type === 'done' || ev.type === 'error' || ev.type === 'stopped') return;
          send(ev);
        },
      });
      if (result && result.ok) {
        send({ type: 'done', ...result });
        return { ok: true, ...result };
      }
      if (result && result.stopped) return { ok: false, stopped: true, error: 'stopped' };
      return { ok: false, error: (result && result.error) || 'Server error' };
    } catch (e) {
      if (e && e.name === 'AbortError') return { ok: false, stopped: true, error: 'stopped' };
      send({ type: 'error', error: e.message || String(e) });
      return { ok: false, error: e.message || String(e) };
    } finally {
      runs.delete(runId);
      for (const [id, a] of serverApprovals) {
        if (a.runId === runId) { serverApprovals.delete(id); try { serverClient.approve(serverConfig, a.approvalId, false).catch(() => {}); } catch {} }
      }
    }
  });

  handle('dialog:pickFolder', async (_e, title) => {
    const r = await dialog.showOpenDialog(mainWindow, { title: title || 'انتخاب پوشه', properties: ['openDirectory', 'createDirectory'] });
    return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
  });
  handle('dialog:pickFiles', async () => {
    const r = await dialog.showOpenDialog(mainWindow, { title: 'انتخاب فایل', properties: ['openFile', 'multiSelections'] });
    return r.canceled ? [] : r.filePaths;
  });

  handle('library:import', async () => {
    const r = await dialog.showOpenDialog(mainWindow, { title: 'افزودن فایل به کتابخانه', properties: ['openFile', 'multiSelections'] });
    if (r.canceled) return [];
    return store.importFiles(r.filePaths);
  });
  handle('library:addPaths', async (_e, paths) => store.importFiles(paths || []));
  handle('library:deleteFile', async (_e, file) => store.deleteLibraryFile(file));
  handle('library:clear', async () => { await store.clearLibrary(); return true; });
  handle('library:clearAll', async () => { await store.clearAll(); return true; });
  handle('library:readFile', async (_e, file) => {
    try {
      const safe = path.basename(String(file || ''));
      if (!safe) return { ok: false, error: 'فایل نامعتبر' };
      const full = resolveInside(store.libraryDir, safe);
      const st = await fsp.stat(full);
      if (!st.isFile()) return { ok: false, error: 'فایل نیست' };
      if (st.size > 16 * 1024 * 1024) return { ok: false, error: 'فایل خیلی بزرگ است' };
      const mime = mimeOf(path.extname(safe).toLowerCase());
      const buf = await fsp.readFile(full);
      return { ok: true, mime, dataUrl: `data:${mime};base64,${buf.toString('base64')}` };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });

  handle('fs:readAttachment', async (_e, p) => {
    try {
      const full = path.resolve(String(p || ''));
      const st = await fsp.stat(full);
      if (!st.isFile()) return { ok: false, error: 'فایل نیست' };
      const name = path.basename(full);
      const mime = mimeOf(path.extname(full).toLowerCase());
      const base = { ok: true, path: full, name, size: st.size, mime };
      if (mime.startsWith('image/') && st.size <= 8 * 1024 * 1024) {
        const buf = await fsp.readFile(full);
        return { ...base, isImage: true, dataUrl: `data:${mime};base64,${buf.toString('base64')}` };
      }
      const textExt = /\.(txt|md|markdown|json|js|mjs|cjs|ts|tsx|jsx|html?|css|scss|less|xml|ya?ml|toml|ini|cfg|conf|log|csv|tsv|py|java|c|cpp|h|hpp|cs|go|rs|rb|php|sh|bat|cmd|ps1|sql|env|gitignore|vue|svelte)$/i;
      if (textExt.test(name) || mime.startsWith('text/')) {
        const buf = await fsp.readFile(full);
        const text = buf.toString('utf8');
        return { ...base, isText: true, text: text.length > 120000 ? text.slice(0, 120000) + '\n…' : text, truncated: text.length > 120000 };
      }
      return { ...base, isText: false, dataUrl: st.size <= 2 * 1024 * 1024 ? `data:${mime};base64,${(await fsp.readFile(full)).toString('base64')}` : null };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });

  handle('memory:read', async (_e, name) => { try { return { ok: true, content: await store.readMemory(name) }; } catch (e) { return { ok: false, error: e.message }; } });
  handle('memory:write', async (_e, { name, content }) => { try { await store.writeMemory(name, content); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; } });
  handle('memory:all', async () => store.readAllMemory());

  handle('state:export', async (_e, json) => {
    const d = new Date(); const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const r = await dialog.showSaveDialog(mainWindow, { title: 'پشتیبان‌گیری از داده‌های Zuzo', defaultPath: `zuzo-backup-${stamp}.json`, filters: [{ name: 'Zuzo Backup', extensions: ['json'] }] });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    await fsp.writeFile(r.filePath, String(json), 'utf8');
    return { ok: true, path: r.filePath };
  });
  handle('state:import', async () => {
    const r = await dialog.showOpenDialog(mainWindow, { title: 'بازیابی پشتیبان Zuzo', properties: ['openFile'], filters: [{ name: 'Zuzo Backup', extensions: ['json'] }] });
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
    try {
      const raw = await fsp.readFile(r.filePaths[0], 'utf8');
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'فایل پشتیبان نامعتبر است.' };
      return { ok: true, data, path: r.filePaths[0] };
    } catch (e) { return { ok: false, error: 'خواندن فایل ممکن نشد: ' + e.message }; }
  });

  handle('shell:openExternal', async (_e, url) => {
    if (/^(https?:|mailto:)/i.test(String(url || ''))) { await shell.openExternal(url); return true; }
    return false;
  });
  handle('shell:openDataDir', async () => { await shell.openPath(store.dataDir); return true; });
  handle('shell:openPath', async (_e, p) => {
    try {
      const full = path.resolve(String(p || ''));
      if (!p || !fs.existsSync(full)) return { ok: false, error: 'not_found' };
      const err = await shell.openPath(full);
      return { ok: !err, error: err || '' };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });
  handle('shell:showItemInFolder', async (_e, p) => { if (p && fs.existsSync(p)) { shell.showItemInFolder(path.resolve(String(p))); return true; } return false; });
  handle('shell:openTerminal', async (_e, cwd) => {
    try {
      const dir = cwd && fs.existsSync(String(cwd)) ? path.resolve(String(cwd)) : store.workspaceDir;
      try { await fsp.mkdir(dir, { recursive: true }); } catch {}
      if (process.platform === 'win32') {
        const safe = dir.replace(/'/g, "''");
        const child = spawn('powershell.exe', ['-NoLogo', '-NoExit', '-Command', `Set-Location -LiteralPath '${safe}'`], { cwd: dir, detached: true, stdio: 'ignore', windowsHide: false });
        child.unref();
      } else {
        const child = spawn(process.env.SHELL || '/bin/sh', [], { cwd: dir, detached: true, stdio: 'ignore' });
        child.unref();
      }
      return { ok: true, cwd: dir };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });
  handle('library:showFile', async (_e, file) => {
    try {
      const safe = path.basename(String(file || ''));
      if (!safe) return false;
      const full = resolveInside(store.libraryDir, safe);
      if (!fs.existsSync(full)) return false;
      shell.showItemInFolder(full);
      return true;
    } catch { return false; }
  });

  /* ---------- Live: speech to text + text to speech (provider side) ---------- */
  handle('live:transcribe', async (_e, { provider, audio, mime, language }) => {
    try {
      const buf = Buffer.from(String(audio || ''), 'base64');
      if (!buf.length) return { ok: false, error: 'Empty audio' };
      const r = await providers.transcribe(provider, buf, mime, language);
      return { ok: true, text: r.text };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });
  handle('live:speak', async (_e, { provider, text, voice }) => {
    try {
      const r = await providers.speak(provider, text, voice);
      return { ok: true, audio: r.audio.toString('base64'), mime: r.mime };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });

  /* ---------- side panel: files + terminal ---------- */
  handle('fs:listDir', async (_e, { root, rel, depth }) => {
    try {
      const base = root ? path.resolve(String(root)) : store.workspaceDir;
      await fsp.mkdir(base, { recursive: true });
      const start = rel ? resolveInside(base, rel) : base;
      const maxDepth = Math.max(1, Math.min(3, Number(depth) || 2));
      const skip = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.cache', '__pycache__', 'venv', '.venv']);
      const out = [];
      const walk = async (dir, d) => {
        let entries; try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
        entries.sort((a, b) => (Number(b.isDirectory()) - Number(a.isDirectory())) || a.name.localeCompare(b.name));
        for (const e of entries) {
          if (out.length >= 400) return;
          if (e.name.startsWith('.') || (e.isDirectory() && skip.has(e.name))) continue;
          const full = path.join(dir, e.name);
          const rpath = path.relative(base, full).split(path.sep).join('/');
          const isDir = e.isDirectory();
          let size = 0; if (!isDir) { try { size = (await fsp.stat(full)).size; } catch {} }
          out.push({ path: rpath, name: e.name, dir: isDir, depth: d, size });
          if (isDir && d < maxDepth) await walk(full, d + 1);
        }
      };
      await walk(start, 0);
      return { ok: true, root: base, entries: out };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });
  handle('shell:run', async (_e, { root, command, timeout }) => {
    try {
      const cwd = root ? path.resolve(String(root)) : store.workspaceDir;
      try { await fsp.mkdir(cwd, { recursive: true }); } catch {}
      const cmd = String(command || '').trim();
      if (!cmd) return { ok: false, error: 'Empty command' };
      const r = await runShell(cmd, cwd, Math.max(5, Math.min(120, Number(timeout) || 30)));
      return { ok: true, code: r.code, output: r.output };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });

  /* ---------- screen capture for vision / screen ask ---------- */
  handle('screen:capture', async () => {
    try {
      const display = screen.getPrimaryDisplay();
      const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1600, height: 1000 }, fetchWindowIcons: false });
      const src = sources.find(s => String(s.display_id) === String(display.id)) || sources[0];
      if (!src || !src.thumbnail || src.thumbnail.isEmpty()) return { ok: false, error: 'Screen capture is not available' };
      return { ok: true, dataUrl: src.thumbnail.toDataURL(), name: src.name || 'screen' };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });

  /* ---------- desktop integration ---------- */
  handle('desktop:autoStart', async (_e, on) => {
    try {
      app.setLoginItemSettings({ openAtLogin: !!on });
      return { ok: true, openAtLogin: !!app.getLoginItemSettings().openAtLogin };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });
  handle('app:notify', async (_e, payload) => {
    try {
      const title = payload && payload.title, body = payload && payload.body, opts = (payload && payload.opts) || {};
      if (Notification.isSupported()) new Notification({ title: String(title || 'Zuzo'), body: String(body || ''), silent: !!opts.silent }).show();
      return true;
    } catch { return false; }
  });

  /* ---------- Mouse agent (DeskDive engine) ---------- */
  handle('mouse:status', async () => mouse.status());
  handle('mouse:mark', async (_e, accent) => ({ ok: true, dataUrl: mouse.markDataUrl(accent) }));
  handle('mouse:start', async (_e, opts) => mouse.start(opts || {}));
  handle('mouse:stop', async () => mouse.stop());
  handle('mouse:task', async (_e, opts) => mouse.runTask(opts || {}));
  handle('mouse:continue', async () => mouse.continueTask());
  handle('mouse:pause', async () => mouse.pauseTask());

  /* ---------- local models (detect / install / pull) ---------- */
  handle('localmodels:detect', async (_e, opts) => {
    try { return await localModels.detect(opts || {}); }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  });
  handle('localmodels:installOllama', async () => {
    try { return await localModels.installOllama(); }
    catch (e) { return { ok: false, error: 'install', detail: e.message || String(e) }; }
  });
  handle('localmodels:pull', async (_e, opts) => {
    try { return await localModels.pullModel(opts || {}); }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  });
  handle('localmodels:cancelPull', async () => { localModels.cancelPull(); return { ok: true }; });

  handle('live:modelsStatus', async () => liveModels.status());
  handle('live:modelsDownload', async (_e, id) => liveModels.downloadComponent(String(id || '')));
  handle('live:modelsCancel', async () => liveModels.cancel());
  handle('live:modelsDelete', async (_e, id) => liveModels.removeComponent(String(id || '')));
  handle('live:llmPrepare', async () => liveModels.ensureOllama());

  /* ---------- hardware inspection + local model recommendations ---------- */
  handle('backgrounds:list', async () => {
    try { return store.listBackgrounds(); } catch { return []; }
  });
  handle('system:info', async () => {
    try { return await sysinfo.getSystemInfo(); }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  });

  handle('data:stats', async () => {
    const countFiles = async (dir) => {
      let n = 0, size = 0;
      const walk = async (d) => {
        for (const e of await fsp.readdir(d, { withFileTypes: true })) {
          if (e.name === 'workspace') continue;
          const f = path.join(d, e.name);
          if (e.isDirectory()) await walk(f); else { n++; try { size += (await fsp.stat(f)).size; } catch {} }
        }
      };
      try { await walk(dir); } catch {}
      return { files: n, size };
    };
    const lib = { files: 0, size: 0 };
    try { for (const f of await fsp.readdir(store.libraryDir)) { const st = await fsp.stat(path.join(store.libraryDir, f)); lib.files++; lib.size += st.size; } } catch {}
    let workspace = { files: 0, size: 0 };
    try { workspace = await countFiles(store.workspaceDir); } catch {}
    return { dataDir: store.dataDir, library: lib, workspace, stateSize: fs.existsSync(store.file) ? fs.statSync(store.file).size : 0 };
  });
}

app.whenReady().then(async () => {
  store = new Store(path.join(app.getPath('userData'), 'data'));
  try {
    const st = await store.readState();
    if (st && st.server) {
      serverConfig = { ...serverConfig, url: serverClient.normalizeUrl(st.server.url || serverConfig.url), token: typeof st.server.token === 'string' ? st.server.token : '', connected: !!st.server.connected, autoConnect: !!st.server.autoConnect, name: st.server.name || '' };
    }
  } catch {}
  Menu.setApplicationMenu(null);
  try {
    const allow = new Set(['media', 'clipboard-read', 'clipboard-sanitized-write', 'notifications', 'fullscreen']);
    session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(allow.has(permission)));
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => allow.has(permission));
  } catch {}

  localModels.setEmitter((ev) => {
    try { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('localmodels:event', ev); } catch {}
    try {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const id = liveModels.currentId() || (ev.model === 'qwen3.5:2b' ? 'llm-2b' : 'llm-08b');
      if (ev.type === 'pull') mainWindow.webContents.send('live:models:event', { type: 'component', id, phase: ev.done ? (ev.error ? 'error' : 'done') : 'download', percent: ev.percent, received: ev.completed, total: ev.total, status: ev.status, error: ev.error });
      else if (ev.type === 'install') mainWindow.webContents.send('live:models:event', { type: 'component', id, phase: 'install', percent: ev.percent });
    } catch {}
  });
  liveModels.init(store.dataDir);
  liveModels.setEmitter((ev) => { try { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('live:models:event', ev); } catch {} });
  mouse.init({
    dataDir: path.join(store.dataDir, 'mouse'),
    assetsDir: path.join(__dirname, '..', 'assets'),
    emit: (ev) => { try { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('mouse:event', ev); } catch {} },
  });

  registerProtocol();
  registerIpc();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

let quitCleanupDone = false;
app.on('before-quit', () => {
  if (quitCleanupDone) return;
  quitCleanupDone = true;
  try { mouse.shutDown(); } catch {}
  try { localModels.shutdown(); } catch {}
  try { liveModels.shutdown(); } catch {}
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
