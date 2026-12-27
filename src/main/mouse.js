'use strict';
/* Zuzo — Mouse agent: DeskDive engine bridge (config, skin, daemon, session). */
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const { spawn, spawnSync } = require('child_process');
const { app, nativeImage } = require('electron');

const HOME = os.homedir();
const DD_DIR = path.join(HOME, '.config', 'deskdive');
const SKIN_ID = 'zuzo';
const SKIN_DIR = path.join(DD_DIR, 'skins', SKIN_ID);
const STATES = ['idle', 'listening', 'thinking', 'acting', 'confirm', 'done'];

let emit = () => {};
let dataDir = '';
let assetsDir = '';
let cfgPath = '';
let logPath = '';

const M = {
  running: false,
  starting: false,
  phase: 'stopped', // stopped | starting | idle | running | paused | reviewing | done | error
  sessionState: '',
  pauseCause: '',
  errorPause: false,
  errorMsg: '',
  task: '',
  active: false,
  sawBusy: false,
  baseGen: -1,
  submitAt: 0,
  client: null,
  clientErr: '',
  clientExited: null,
  daemonChild: null,
  pollTimer: null,
  polling: false,
  cfg: null,
  lastKey: '',
};

function init(opts = {}) {
  emit = typeof opts.emit === 'function' ? opts.emit : () => {};
  dataDir = opts.dataDir || path.join(app.getPath('userData'), 'data', 'mouse');
  assetsDir = opts.assetsDir || path.join(__dirname, '..', 'assets');
  cfgPath = path.join(dataDir, 'deskdive.toml');
  logPath = path.join(dataDir, 'daemon.log');
  try { fs.mkdirSync(dataDir, { recursive: true }); } catch {}
}

function enginePath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'deskdive', 'deskdive.exe')
    : path.join(__dirname, '..', '..', 'resources', 'deskdive', 'deskdive.exe');
}
function engineExists() { try { return fs.existsSync(enginePath()); } catch { return false; } }

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function hexRgb(h) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(h || ''));
  if (!m) return [29, 155, 240];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/* ---------- Zuzo character tinted with the app accent ---------- */
function tintedMark(accent) {
  const src = path.join(assetsDir, 'zuzo-mark-64.png');
  let img;
  try { img = nativeImage.createFromPath(src); } catch { return null; }
  if (!img || img.isEmpty()) return null;
  const size = img.getSize();
  const buf = Buffer.from(img.toBitmap());
  const [r, g, b] = hexRgb(accent);
  for (let i = 0; i < buf.length; i += 4) {
    const A = buf[i + 3];
    if (!A) continue;
    const B = buf[i], G = buf[i + 1], R = buf[i + 2];
    const L = Math.max(R, G, B);
    if (L < 70) continue; // keep dark eyes
    const f = L / 255;
    buf[i] = Math.round(b * f);
    buf[i + 1] = Math.round(g * f);
    buf[i + 2] = Math.round(r * f);
  }
  return { buf, width: size.width, height: size.height };
}

const markCache = new Map();
function markDataUrl(accent) {
  const key = String(accent || '#1d9bf0').toLowerCase();
  if (markCache.has(key)) return markCache.get(key);
  const t = tintedMark(key);
  if (!t) return '';
  const url = 'data:image/png;base64,' + nativeImage.createFromBitmap(t.buf, { width: t.width, height: t.height }).toPNG().toString('base64');
  if (markCache.size > 12) markCache.clear();
  markCache.set(key, url);
  return url;
}

/* small pixel canvas (BGRA, straight alpha) for skin frames */
function Canvas(w, h) { return { w, h, buf: Buffer.alloc(w * h * 4) }; }
function blendPx(c, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= c.w || y >= c.h || a <= 0) return;
  const i = (y * c.w + x) * 4;
  const da = c.buf[i + 3] / 255;
  const sa = Math.min(1, a);
  const oa = sa + da * (1 - sa);
  if (oa <= 0) return;
  c.buf[i] = Math.round((b * sa + c.buf[i] * da * (1 - sa)) / oa);
  c.buf[i + 1] = Math.round((g * sa + c.buf[i + 1] * da * (1 - sa)) / oa);
  c.buf[i + 2] = Math.round((r * sa + c.buf[i + 2] * da * (1 - sa)) / oa);
  c.buf[i + 3] = Math.round(oa * 255);
}
function disc(c, cx, cy, rad, rgb) {
  const x0 = Math.max(0, Math.floor(cx - rad - 1)), x1 = Math.min(c.w - 1, Math.ceil(cx + rad + 1));
  const y0 = Math.max(0, Math.floor(cy - rad - 1)), y1 = Math.min(c.h - 1, Math.ceil(cy + rad + 1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    const cov = Math.max(0, Math.min(1, rad + 0.5 - d));
    if (cov > 0) blendPx(c, x, y, rgb[0], rgb[1], rgb[2], cov);
  }
}
function line(c, x0, y0, x1, y1, rad, rgb) {
  const minx = Math.max(0, Math.floor(Math.min(x0, x1) - rad - 1)), maxx = Math.min(c.w - 1, Math.ceil(Math.max(x0, x1) + rad + 1));
  const miny = Math.max(0, Math.floor(Math.min(y0, y1) - rad - 1)), maxy = Math.min(c.h - 1, Math.ceil(Math.max(y0, y1) + rad + 1));
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1;
  for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
    const px = x + 0.5 - x0, py = y + 0.5 - y0;
    const t = Math.max(0, Math.min(1, (px * dx + py * dy) / len2));
    const d = Math.hypot(px - dx * t, py - dy * t);
    const cov = Math.max(0, Math.min(1, rad + 0.5 - d));
    if (cov > 0) blendPx(c, x, y, rgb[0], rgb[1], rgb[2], cov);
  }
}
function triangle(c, ax, ay, bx, by, cx2, cy2, rgb) {
  const minx = Math.floor(Math.min(ax, bx, cx2)) - 1, maxx = Math.ceil(Math.max(ax, bx, cx2)) + 1;
  const miny = Math.floor(Math.min(ay, by, cy2)) - 1, maxy = Math.ceil(Math.max(ay, by, cy2)) + 1;
  const area = (bx - ax) * (cy2 - ay) - (cx2 - ax) * (by - ay);
  for (let y = Math.min(c.h - 1, maxy); y >= Math.max(0, miny); y--) for (let x = Math.min(c.w - 1, maxx); x >= Math.max(0, minx); x--) {
    const px = x + 0.5, py = y + 0.5;
    const w0 = ((bx - px) * (cy2 - py) - (cx2 - px) * (by - py)) / area;
    const w1 = ((cx2 - px) * (ay - py) - (ax - px) * (cy2 - py)) / area;
    const w2 = 1 - w0 - w1;
    if (w0 >= 0 && w1 >= 0 && w2 >= 0) blendPx(c, x, y, rgb[0], rgb[1], rgb[2], 1);
  }
}

function skinFrame(accent, state) {
  const t = tintedMark(accent);
  if (!t) return null;
  const S = 112, B = 96, off = (S - B) / 2;
  const c = Canvas(S, S);
  // blit resized base
  let base = nativeImage.createFromBitmap(t.buf, { width: t.width, height: t.height }).resize({ width: B, height: B, quality: 'best' });
  const bb = Buffer.from(base.toBitmap());
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    const si = (y * B + x) * 4, di = ((y + off) * S + (x + off)) * 4;
    c.buf[di] = bb[si]; c.buf[di + 1] = bb[si + 1]; c.buf[di + 2] = bb[si + 2]; c.buf[di + 3] = bb[si + 3];
  }
  const dark = [11, 12, 16];
  const white = [255, 255, 255];
  const [r, g, b] = hexRgb(accent);
  const accDark = [Math.round(r * 0.45), Math.round(g * 0.45), Math.round(b * 0.45)];
  const bx = 84, by = 84, br = 16;
  if (state === 'idle') { /* plain character */ }
  else {
    let bg = white, fg = accDark;
    if (state === 'confirm') { bg = [245, 158, 11]; fg = white; }
    if (state === 'done') { bg = [34, 197, 94]; fg = white; }
    disc(c, bx, by, br + 1.5, bg);
    if (state === 'listening') {
      disc(c, bx, by, 5, fg);
      disc(c, bx, by, 2.2, bg);
    } else if (state === 'thinking') {
      disc(c, bx - 6, by, 2.2, fg); disc(c, bx, by, 2.2, fg); disc(c, bx + 6, by, 2.2, fg);
    } else if (state === 'acting') {
      triangle(c, bx - 4.5, by - 6, bx - 4.5, by + 6, bx + 6, by, fg);
    } else if (state === 'confirm') {
      line(c, bx, by - 7, bx, by + 1.5, 2.1, fg);
      disc(c, bx, by + 7, 2.3, fg);
    } else if (state === 'done') {
      line(c, bx - 6.5, by + 0.5, bx - 1.5, by + 5.5, 2.2, fg);
      line(c, bx - 1.5, by + 5.5, bx + 7, by - 5, 2.2, fg);
    }
  }
  return nativeImage.createFromBitmap(c.buf, { width: S, height: S }).toPNG();
}

async function ensureSkin(accent) {
  try {
    await fsp.mkdir(SKIN_DIR, { recursive: true });
    for (const st of STATES) {
      const png = skinFrame(accent, st);
      if (!png) return false;
      const file = path.join(SKIN_DIR, st + '.png');
      let old = null;
      try { old = await fsp.readFile(file); } catch {}
      if (!old || !old.equals(png)) await fsp.writeFile(file, png);
    }
    const manifest = 'fps = 4\n\n[states]\n' + STATES.map(s => `${s} = "${s}.png"`).join('\n') + '\n';
    const mf = path.join(SKIN_DIR, 'skin.toml');
    let oldM = '';
    try { oldM = await fsp.readFile(mf, 'utf8'); } catch {}
    if (oldM !== manifest) await fsp.writeFile(mf, manifest, 'utf8');
    return true;
  } catch { return false; }
}

/* ---------- config ---------- */
function tomlStr(s) { return JSON.stringify(String(s)); }
function normalizeCfg(opts) {
  const kind = opts.kind === 'openai' || opts.kind === 'openai-compat' ? 'openai-compat' : 'ollama';
  let endpoint = String(opts.endpoint || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^\s"']+$/i.test(endpoint)) throw new Error('BAD_ENDPOINT');
  const model = String(opts.model || '').trim();
  if (!/^[A-Za-z0-9._:/-]+$/.test(model)) throw new Error('BAD_MODEL');
  const apiKey = String(opts.apiKey || '').trim();
  if (apiKey && (/[\r\n]/.test(apiKey) || apiKey.length > 512)) throw new Error('BAD_API_KEY');
  const accent = /^#[0-9a-f]{6}$/i.test(opts.accent || '') ? opts.accent : '#1d9bf0';
  return { kind, endpoint, model, accent, apiKey: kind === 'openai-compat' ? apiKey : '' };
}

function writeConfig(cfg, skin) {
  const lines = [
    'version = 1',
    '',
    '[providers.local]',
    `kind = ${tomlStr(cfg.kind)}`,
    `endpoint = ${tomlStr(cfg.endpoint)}`,
    `model = ${tomlStr(cfg.model)}`,
    ...(cfg.apiKey ? ['credential_name = "zuzo-mouse"'] : []),
    '',
    '[routing]',
    'speech = "disabled"',
    `brain = { provider = "local", model = ${tomlStr(cfg.model)} }`,
    'decide = "local"',
    'motor = "direct"',
    'verify = "os"',
    '',
    '[control]',
    'interrupt_on_external_input = true',
    '',
    '[ui]',
    'locale = "en"',
    'hud_style = "companion"',
    'hud_scale = 1.0',
  ];
  if (skin) lines.push(`skin = ${tomlStr(SKIN_ID)}`);
  lines.push('');
  return fsp.writeFile(cfgPath, lines.join('\n'), 'utf8');
}

/* ---------- deskdive CLI helpers ---------- */
function runCli(args, timeoutMs = 8000, input = null) {
  return new Promise((resolve) => {
    const exe = enginePath();
    if (!engineExists()) { resolve({ code: -1, out: '', err: 'NO_ENGINE' }); return; }
    let child;
    try { child = spawn(exe, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); }
    catch (e) { resolve({ code: -1, out: '', err: e.message || String(e) }); return; }
    let out = '', err = '', done = false;
    const finish = (r) => { if (done) return; done = true; clearTimeout(timer); resolve(r); };
    const timer = setTimeout(() => { try { child.kill(); } catch {} finish({ code: -2, out, err: err || 'timeout' }); }, timeoutMs);
    try { child.stdin.on('error', () => {}); if (input != null) child.stdin.write(String(input)); child.stdin.end(); } catch {}
    child.stdout.on('data', (c) => { out += c; });
    child.stderr.on('data', (c) => { err += c; });
    child.on('error', (e) => finish({ code: -1, out, err: e.message || String(e) }));
    child.on('exit', (code) => finish({ code: code == null ? -1 : code, out, err }));
  });
}

function normalizeCause(c) {
  if (!c) return '';
  if (typeof c === 'string') return c;
  if (typeof c === 'object') {
    const k = Object.keys(c)[0];
    if (!k) return '';
    return String(k).replace(/^review$/, 'review');
  }
  return String(c);
}

async function readSession() {
  const r = await runCli(['--json', '--config', cfgPath, 'session', 'status'], 6000);
  if (r.code !== 0) return null;
  try {
    const j = JSON.parse(r.out);
    const s = j && j.status && j.status.session;
    if (!s) return null;
    return {
      state: String(s.state || ''),
      cause: normalizeCause(s.pause_cause),
      errorPause: !!s.error_pause,
      gen: Number(s.generation_id) || 0,
      sessionId: s.session_id || '',
    };
  } catch { return null; }
}

function sessionApi(action) {
  return runCli(['--json', '--config', cfgPath, 'session', action], 8000);
}

function buildStatus() {
  return {
    ok: true,
    engine: engineExists(),
    phase: M.phase,
    running: M.running,
    starting: M.starting,
    sessionState: M.sessionState,
    pauseCause: M.pauseCause,
    errorPause: M.errorPause,
    error: M.errorMsg,
    task: M.task,
    model: M.cfg ? M.cfg.model : '',
    endpoint: M.cfg ? M.cfg.endpoint : '',
    kind: M.cfg ? M.cfg.kind : '',
    canContinue: M.phase === 'paused' && !!M.task,
    mark: M.cfg ? markDataUrl(M.cfg.accent) : '',
  };
}

function status() { return buildStatus(); }

function publish(force) {
  const s = buildStatus();
  const key = JSON.stringify(Object.assign({}, s, { mark: '' }));
  if (!force && key === M.lastKey) return;
  M.lastKey = key;
  try { emit({ type: 'status', status: s }); } catch {}
}

/* ---------- attached run client ---------- */
function closeClient(graceful) {
  const c = M.client;
  if (!c) return;
  M.client = null;
  try { c.stdin.on('error', () => {}); } catch {}
  if (graceful) { try { c.stdin.write('quit\n'); } catch {} }
  setTimeout(() => { try { if (c.exitCode === null && !c.killed) c.kill(); } catch {} }, graceful ? 900 : 0);
}

function spawnClient(prompt) {
  closeClient(true);
  const exe = enginePath();
  let child;
  try {
    child = spawn(exe, ['--config', cfgPath, 'run', '--prompt', prompt, '--text-only'], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (e) { return null; }
  M.client = child;
  M.clientErr = '';
  M.clientExited = null;
  try { child.stdin.on('error', () => {}); } catch {}
  const onData = (c) => {
    M.clientErr = (M.clientErr + String(c)).slice(-800);
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  child.on('error', () => {});
  child.on('exit', (code) => {
    if (M.client === child) M.clientExited = code == null ? -1 : code;
    if (M.running) setTimeout(() => { pollOnce(); }, 60);
  });
  return child;
}

function clientErrorLine() {
  const lines = String(M.clientErr || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  // choose the most informative line (the one mentioning the failure)
  const hit = [...lines].reverse().find(l => /error|failed|paused|denied|refused|unavailable|cancel/i.test(l));
  return (hit || lines[lines.length - 1] || '').slice(0, 240);
}

/* ---------- polling ---------- */
function startPolling() {
  if (M.pollTimer) return;
  const tick = async () => {
    M.pollTimer = null;
    if (!M.running) return;
    await pollOnce();
    if (!M.running) return;
    const fast = M.active || M.phase === 'starting' || M.phase === 'paused' || M.phase === 'reviewing' || M.phase === 'running';
    M.pollTimer = setTimeout(tick, fast ? 260 : 700);
  };
  M.pollTimer = setTimeout(tick, 120);
}
function stopPolling() { if (M.pollTimer) { clearTimeout(M.pollTimer); M.pollTimer = null; } }

async function pollOnce() {
  if (!M.running || M.polling) return;
  M.polling = true;
  try {
    if (!M.cfg) return;
    const s = await readSession();
    if (!s || !M.running) return;
    M.sessionState = s.state;
    M.errorPause = s.errorPause;
    if (s.state === 'paused') M.pauseCause = s.cause || M.pauseCause;
    const busy = s.state === 'running' || s.state === 'listening' || s.state === 'editing';
    const review = s.state === 'reviewing';
    const activeTurn = M.active;
    const ctext = String(M.clientErr || '');
    const clientCancelled = /command cancelled|paused automation|paused automation under opt-in/i.test(ctext);
    const causeFromClient = /physical input paused/i.test(ctext) ? 'physical_takeover' : 'external_input';

    if (busy || review) {
      if (activeTurn) M.sawBusy = true;
      if (M.phase !== 'paused') {
        M.phase = review ? 'reviewing' : (activeTurn || M.phase === 'running' ? 'running' : M.phase);
        M.errorMsg = '';
      }
    } else if (s.state === 'paused') {
      if (M.phase !== 'paused' && M.phase !== 'error') {
        M.active = false;
        if (s.errorPause && !s.cause) {
          M.phase = 'error';
          M.errorMsg = clientErrorLine() || 'runtime';
        } else {
          M.phase = 'paused';
          M.errorMsg = '';
          if (!M.pauseCause && clientCancelled) M.pauseCause = causeFromClient;
        }
        M.sawBusy = false;
        // the attached client cancels and exits by itself after a pause
        if (M.client) { const c = M.client; setTimeout(() => { if (M.client === c) closeClient(false); }, 300); }
      }
    } else if (s.state === 'ready' || s.state === 'terminated') {
      if (activeTurn) {
        const interrupted = s.state === 'ready' && M.clientExited !== null && M.clientExited !== 0;
        const progressed = M.sawBusy || (M.baseGen >= 0 && s.gen !== M.baseGen);
        const waited = Date.now() - M.submitAt;
        if (interrupted) {
          // the pause state can flip back to ready in a few milliseconds; the cancelled client tells us
          M.active = false;
          M.sawBusy = false;
          if (clientCancelled || !ctext) {
            M.phase = 'paused';
            M.errorMsg = '';
            M.pauseCause = causeFromClient || M.pauseCause || 'physical_takeover';
          } else {
            M.phase = 'error';
            M.errorMsg = clientErrorLine() || 'runtime';
          }
          closeClient(false);
        } else if (progressed && s.state === 'ready') {
          M.active = false;
          M.phase = 'done';
          M.errorMsg = '';
          closeClient(true);
        } else if (waited > 10000 || s.state === 'terminated') {
          M.active = false;
          M.phase = 'error';
          M.errorMsg = clientErrorLine() || (s.state === 'terminated' ? 'terminated' : 'not_started');
          closeClient(false);
        }
      } else if (s.state === 'terminated' && M.phase !== 'done' && M.phase !== 'idle') {
        M.phase = 'idle';
      }
    }
    publish(false);
  } catch (e) {
    // ignore transient errors
  } finally {
    M.polling = false;
  }
}

/* ---------- daemon lifecycle ---------- */
async function stopDaemonOnly() {
  M.running = false;
  stopPolling();
  closeClient(false);
  try { fs.mkdirSync(path.dirname(logPath), { recursive: true }); } catch {}
  await runCli(['--json', 'daemon', 'stop'], 5000);
  const dc = M.daemonChild;
  M.daemonChild = null;
  if (dc && dc.exitCode === null) {
    await sleep(150);
    try { if (dc.exitCode === null) dc.kill(); } catch {}
  }
}

async function start(opts = {}) {
  let cfg;
  try {
    cfg = normalizeCfg({
      kind: opts.kind, endpoint: opts.endpoint, model: opts.model, accent: opts.accent, apiKey: opts.apiKey,
    });
  } catch (e) { return Object.assign(buildStatus(), { ok: false, error: 'bad_config', detail: e.message || String(e) }); }
  if (!engineExists()) return Object.assign(buildStatus(), { ok: false, error: 'no_engine' });
  if (M.running) {
    const same = M.cfg && M.cfg.kind === cfg.kind && M.cfg.endpoint === cfg.endpoint && M.cfg.model === cfg.model && M.cfg.accent === cfg.accent && M.cfg.apiKey === cfg.apiKey;
    if (same) return buildStatus();
    await stopDaemonOnly();
  }
  M.starting = true;
  M.phase = 'starting';
  M.errorMsg = '';
  M.cfg = cfg;
  publish(true);
  try {
    try { fs.mkdirSync(dataDir, { recursive: true }); } catch {}
    const skinOk = await ensureSkin(cfg.accent);
    if (cfg.apiKey) {
      const cr = await runCli(['--json', 'credential', 'set', 'zuzo-mouse', '--stdin'], 8000, cfg.apiKey);
      if (cr.code !== 0) {
        M.starting = false; M.phase = 'error'; M.errorMsg = 'credential_failed'; publish(true);
        return Object.assign(buildStatus(), { ok: false, error: 'credential_failed', detail: (cr.err || cr.out || '').slice(0, 200) });
      }
    }
    await writeConfig(cfg, skinOk);
    // stop a stale daemon from an earlier run
    await runCli(['--json', 'daemon', 'stop'], 5000);
    let logFd = 'ignore';
    try { logFd = fs.openSync(logPath, 'a'); } catch {}
    const exe = enginePath();
    let dc;
    try {
      // unattended: perform actions directly on the visible desktop without stopping for review.
      // Interaction still pauses when the user touches the mouse or keyboard (interrupt_on_external_input).
      dc = spawn(exe, ['--config', cfgPath, '--review-policy', 'unattended', 'daemon', 'run'], { windowsHide: true, stdio: ['ignore', logFd, logFd] });
    } catch (e) {
      M.starting = false; M.phase = 'error'; M.errorMsg = 'daemon_start'; publish(true);
      return Object.assign(buildStatus(), { ok: false, error: 'daemon_start' });
    }
    if (typeof logFd === 'number') { try { fs.closeSync(logFd); } catch {} }
    M.daemonChild = dc;
    dc.on('error', () => {});
    dc.on('exit', () => { if (M.daemonChild === dc && M.running && !M.starting) { M.running = false; M.phase = 'error'; M.errorMsg = 'daemon_exited'; publish(true); } });
    const end = Date.now() + 20000;
    let s = null;
    while (Date.now() < end) {
      await sleep(320);
      s = await readSession();
      if (s && (s.state === 'ready' || s.state === 'listening' || s.state === 'running')) break;
      if (dc.exitCode !== null) break;
    }
    if (!s || !(s.state === 'ready' || s.state === 'listening' || s.state === 'running')) {
      M.starting = false; M.phase = 'error'; M.errorMsg = 'daemon_start';
      try { await runCli(['--json', 'daemon', 'stop'], 4000); } catch {}
      try { if (dc.exitCode === null) dc.kill(); } catch {}
      M.daemonChild = null; M.running = false;
      publish(true);
      return Object.assign(buildStatus(), { ok: false, error: 'daemon_start' });
    }
    M.running = true;
    M.starting = false;
    M.sessionState = s.state;
    M.phase = 'idle';
    M.pauseCause = ''; M.errorPause = false; M.active = false; M.sawBusy = false; M.errorMsg = '';
    M.lastKey = '';
    publish(true);
    startPolling();
    return buildStatus();
  } catch (e) {
    M.starting = false; M.phase = 'error'; M.errorMsg = e.message || String(e);
    publish(true);
    return Object.assign(buildStatus(), { ok: false, error: 'daemon_start', detail: e.message || String(e) });
  }
}

async function stop() {
  if (!M.running && !M.starting) { M.phase = 'stopped'; publish(true); return buildStatus(); }
  M.starting = false;
  M.active = false; M.task = ''; M.sawBusy = false; M.errorMsg = '';
  await stopDaemonOnly();
  M.phase = 'stopped';
  M.sessionState = ''; M.pauseCause = ''; M.errorPause = false;
  publish(true);
  return buildStatus();
}

function shutDown() {
  stopPolling();
  const c = M.client; M.client = null;
  try { if (c) { c.stdin.write('quit\n'); } } catch {}
  try { if (c && c.exitCode === null) c.kill(); } catch {}
  try {
    if (engineExists()) spawnSync(enginePath(), ['--json', 'daemon', 'stop'], { timeout: 4000, windowsHide: true, stdio: 'ignore' });
  } catch {}
  try { if (M.daemonChild && M.daemonChild.exitCode === null) M.daemonChild.kill(); } catch {}
  M.daemonChild = null;
  M.running = false;
  M.phase = 'stopped';
}

/* ---------- tasks ---------- */
async function prepareReady() {
  let s = await readSession();
  if (s && s.state === 'ready') return true;
  if (s && s.state === 'paused') {
    // a new task starts from a clean session
    await sessionApi('reset').catch(() => {});
    await sessionApi('resume').catch(() => {});
  } else {
    await sessionApi('reset').catch(() => {});
    await sessionApi('resume').catch(() => {});
  }
  for (let i = 0; i < 12; i++) { await sleep(200); s = await readSession(); if (s && (s.state === 'ready' || s.state === 'running' || s.state === 'listening')) return true; }
  return false;
}

async function runTask(opts = {}) {
  const task = String(opts.task || '').trim();
  if (!task) return Object.assign(buildStatus(), { ok: false, error: 'empty_task' });
  const st = await start(opts);
  if (st.error) return st;
  if (!M.running) return Object.assign(buildStatus(), { ok: false, error: 'daemon_start' });
  const ready = await prepareReady();
  if (!ready) return Object.assign(buildStatus(), { ok: false, error: 'session_unavailable' });
  const cur = await readSession();
  M.task = task;
  M.sawBusy = false;
  M.baseGen = cur ? cur.gen : -1;
  M.submitAt = Date.now();
  M.errorMsg = '';
  M.pauseCause = '';
  M.errorPause = false;
  M.active = true;
  M.phase = 'running';
  const child = spawnClient(task);
  if (!child) { M.active = false; M.phase = 'error'; M.errorMsg = 'client_start'; publish(true); return Object.assign(buildStatus(), { ok: false, error: 'client_start' }); }
  publish(true);
  setTimeout(() => { pollOnce(); }, 150);
  return buildStatus();
}

async function continueTask() {
  if (!M.task) return Object.assign(buildStatus(), { ok: false, error: 'no_task' });
  if (!M.running) return Object.assign(buildStatus(), { ok: false, error: 'not_running' });
  const cur = await readSession();
  if (!cur) return Object.assign(buildStatus(), { ok: false, error: 'session_unavailable' });
  if (cur.state === 'paused') {
    const r = await sessionApi('resume');
    if (r.code !== 0) return Object.assign(buildStatus(), { ok: false, error: 'resume_failed' });
    let ready = false;
    for (let i = 0; i < 12; i++) { await sleep(200); const s = await readSession(); if (s && (s.state === 'ready' || s.state === 'running' || s.state === 'listening')) { ready = true; break; } }
    if (!ready) return Object.assign(buildStatus(), { ok: false, error: 'resume_failed' });
  } else if (cur.state !== 'ready' && cur.state !== 'running' && cur.state !== 'listening') {
    const ready = await prepareReady();
    if (!ready) return Object.assign(buildStatus(), { ok: false, error: 'session_unavailable' });
  }
  const now = await readSession();
  M.sawBusy = false;
  M.baseGen = now ? now.gen : -1;
  M.submitAt = Date.now();
  M.errorMsg = '';
  M.errorPause = false;
  M.sessionState = now ? now.state : 'ready';
  M.pauseCause = '';
  M.active = true;
  M.sawBusy = false;
  M.phase = 'running';
  const prompt = 'Continue the previous task from where you stopped. Task: ' + M.task;
  const child = spawnClient(prompt);
  if (!child) { M.active = false; M.phase = 'error'; M.errorMsg = 'client_start'; publish(true); return Object.assign(buildStatus(), { ok: false, error: 'client_start' }); }
  publish(true);
  setTimeout(() => { pollOnce(); }, 150);
  return buildStatus();
}

async function pauseTask() {
  if (!M.running) return buildStatus();
  if (M.phase === 'running' || M.phase === 'reviewing') {
    await sessionApi('pause');
    await sleep(250);
    await pollOnce();
  }
  return buildStatus();
}

module.exports = {
  init, enginePath, engineExists, status, markDataUrl, start, stop, runTask, continueTask, pauseTask, shutDown, ensureSkin,
};
