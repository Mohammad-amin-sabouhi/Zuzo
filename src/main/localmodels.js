'use strict';
/* Zuzo — local model discovery, Ollama install and model pull (main process). */
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const https = require('https');
const http = require('http');
const { spawn } = require('child_process');

const HOME = os.homedir();
const OLLAMA_URL = 'http://127.0.0.1:11434';
const VISION_RE = /(vl|vision|llava|moondream|minicpm-v|gemma3|pixtral|internvl|bakllava|glm-4v|llama4|phi-?4.*multimodal|gpt-4o|gpt-4\.1|gpt-4-turbo|gpt-5|o[34]|claude|gemini)/i;

const CANDIDATES = [
  { id: 'ollama', name: 'Ollama', kind: 'ollama', url: OLLAMA_URL },
  { id: 'lmstudio', name: 'LM Studio', kind: 'openai', url: 'http://127.0.0.1:1234/v1' },
  { id: 'jan', name: 'Jan', kind: 'openai', url: 'http://127.0.0.1:1337/v1' },
  { id: 'llamacpp', name: 'llama.cpp', kind: 'openai', url: 'http://127.0.0.1:8080/v1' },
  { id: 'kobold', name: 'KoboldCpp', kind: 'openai', url: 'http://127.0.0.1:5001/v1' },
  { id: 'textgen', name: 'text-generation-webui', kind: 'openai', url: 'http://127.0.0.1:5000/v1' },
  { id: 'vllm', name: 'vLLM', kind: 'openai', url: 'http://127.0.0.1:8000/v1' },
];

let ollamaServerChild = null;
let currentPull = null;
let emitTo = null;
const visionCache = new Map();

function setEmitter(fn) { emitTo = fn; }
function emit(ev) { try { if (emitTo) emitTo(ev); } catch {} }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function httpJson(url, opts = {}) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch (e) { reject(new Error('bad url')); return; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') { reject(new Error('bad url')); return; }
    const mod = u.protocol === 'https:' ? https : http;
    const data = opts.body != null ? Buffer.from(typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body)) : null;
    const headers = Object.assign({ Accept: 'application/json' }, data ? { 'Content-Type': 'application/json', 'Content-Length': data.length } : {}, opts.headers || {});
    const req = mod.request(u, { method: opts.method || 'GET', headers }, (res) => {
      const chunks = [];
      let size = 0;
      res.on('data', (c) => { size += c.length; if (size < 2 * 1024 * 1024) chunks.push(c); });
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode < 200 || res.statusCode >= 300) { reject(new Error('HTTP ' + res.statusCode)); return; }
        try { resolve(text ? JSON.parse(text) : {}); } catch (e) { resolve({ raw: text }); }
      });
    });
    req.setTimeout(opts.timeout || 1500, () => { req.destroy(new Error('timeout')); });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

function findOllamaExe() {
  const envs = [process.env.ZZ_OLLAMA_EXE, process.env.OLLAMA_EXE].filter(Boolean);
  for (const p of envs) { try { if (fs.existsSync(p)) return p; } catch {} }
  const local = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local');
  const paths = [
    path.join(local, 'Programs', 'Ollama', 'ollama.exe'),
    path.join(local, 'Ollama', 'ollama.exe'),
    'C:\\Program Files\\Ollama\\ollama.exe',
  ];
  for (const p of paths) { try { if (fs.existsSync(p)) return p; } catch {} }
  const dirs = String(process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const d of dirs) { const p = path.join(d, 'ollama.exe'); try { if (fs.existsSync(p)) return p; } catch {} }
  return '';
}

function dirExists(p) { try { return fs.existsSync(p) && fs.statSync(p).isDirectory(); } catch { return false; } }

function appInfo() {
  const local = process.env.LOCALAPPDATA || path.join(HOME, 'AppData', 'Local');
  const roaming = process.env.APPDATA || path.join(HOME, 'AppData', 'Roaming');
  return {
    ollama: { installed: !!(findOllamaExe() || dirExists(path.join(HOME, '.ollama'))), exe: findOllamaExe() },
    lmstudio: { installed: dirExists(path.join(HOME, '.lmstudio')) || dirExists(path.join(local, 'LM Studio')) || dirExists(path.join(local, 'Programs', 'LM Studio')) },
    jan: { installed: dirExists(path.join(roaming, 'Jan')) || dirExists(path.join(local, 'Programs', 'Jan')) || dirExists(path.join(HOME, '.jan')) },
  };
}

function offlineOllamaModels() {
  const out = [];
  const base = path.join(HOME, '.ollama', 'models', 'manifests', 'registry.ollama.ai');
  const walkNs = (nsDir, ns, depth) => {
    let entries; try { entries = fs.readdirSync(nsDir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (out.length >= 100) return;
      const full = path.join(nsDir, e.name);
      if (e.isDirectory()) { if (depth < 2) walkNs(full, ns, depth + 1); }
      else if (e.isFile()) {
        const name = depth >= 2 ? path.basename(path.dirname(full)) : e.name;
        const prefix = ns && ns !== 'library' ? ns + '/' : '';
        const id = `${prefix}${name}:${e.name}`;
        if (!out.some(m => m.id === id)) out.push({ id, name: id, size: 0, family: '', params: '', quant: '', vision: VISION_RE.test(id), offline: true });
      }
    }
  };
  walkNs(base, '', 0);
  return out;
}

function visionFromName(id) { return VISION_RE.test(String(id || '')); }

async function probeVision(cand, id) {
  const key = cand.kind + '|' + cand.url + '|' + id;
  if (visionCache.has(key)) return visionCache.get(key);
  let vision = visionFromName(id);
  if (cand.kind === 'ollama') {
    try {
      const j = await httpJson(cand.url.replace(/\/+$/, '') + '/api/show', { method: 'POST', body: { name: id, model: id }, timeout: 1200 });
      if (Array.isArray(j.capabilities)) vision = j.capabilities.map(String).includes('vision');
    } catch {}
  }
  visionCache.set(key, vision);
  return vision;
}

async function probe(cand) {
  if (cand.kind === 'ollama') {
    const base = cand.url.replace(/\/+$/, '');
    const [tags, ver] = await Promise.all([
      httpJson(base + '/api/tags', { timeout: 1200 }),
      httpJson(base + '/api/version', { timeout: 1200 }).catch(() => null),
    ]);
    const list = Array.isArray(tags.models) ? tags.models.slice(0, 200) : [];
    const models = await Promise.all(list.map(async (m) => {
      const id = String(m.name || m.model || '');
      const d = m.details || {};
      return { id, name: id, size: Number(m.size) || 0, family: String(d.family || ''), params: String(d.parameter_size || ''), quant: String(d.quantization_level || ''), vision: await probeVision(cand, id) };
    }));
    return { running: true, version: ver && ver.version ? String(ver.version) : '', models: models.filter(m => m.id) };
  }
  const base = cand.url.replace(/\/+$/, '');
  const headers = cand.apiKey ? { Authorization: 'Bearer ' + cand.apiKey } : {};
  const j = await httpJson(base + '/models', { timeout: 1200, headers });
  const list = Array.isArray(j.data) ? j.data.slice(0, 200) : [];
  const models = list.map((m) => {
    const id = String(m.id || '');
    return { id, name: id, size: Number(m.size) || 0, family: '', params: '', quant: '', vision: visionFromName(id) };
  }).filter(m => m.id);
  return { running: true, version: '', models };
}

async function ollamaReachable() {
  try { await httpJson(OLLAMA_URL + '/api/tags', { timeout: 900 }); return true; } catch { return false; }
}

async function startOllamaServer() {
  if (await ollamaReachable()) return true;
  const exe = findOllamaExe();
  if (!exe) return false;
  if (!ollamaServerChild || ollamaServerChild.exitCode !== null) {
    try {
      ollamaServerChild = spawn(exe, ['serve'], { windowsHide: true, stdio: 'ignore', env: Object.assign({}, process.env, { OLLAMA_HOST: '127.0.0.1:11434' }) });
      ollamaServerChild.on('error', () => {});
    } catch { return false; }
  }
  const end = Date.now() + 9000;
  while (Date.now() < end) {
    if (await ollamaReachable()) return true;
    await sleep(300);
  }
  return false;
}

async function detect(opts = {}) {
  const apiKey = String(opts.apiKey || '').trim();
  const custom = opts.endpoint && opts.kind ? { id: 'custom', name: 'Custom', kind: opts.kind, url: String(opts.endpoint).replace(/\/+$/, ''), apiKey } : null;
  const list = CANDIDATES.map(c => (custom && c.url === custom.url && apiKey ? Object.assign({}, c, { apiKey }) : c));
  if (custom && !list.some(c => c.url === custom.url)) list.unshift(custom);

  const probeAll = async () => Promise.all(list.map(async (c) => {
    try { const r = await probe(c); return Object.assign({}, c, r, { installed: false, exe: '' }); }
    catch { return Object.assign({}, c, { running: false, version: '', models: [] }); }
  }));

  let all = await probeAll();
  let ollama = all.find(c => c.id === 'ollama');
  const app = appInfo();
  if (ollama && !ollama.running && app.ollama.installed && opts.startServer !== false) {
    const ok = await startOllamaServer();
    if (ok) {
      try {
        const r = await probe(CANDIDATES[0]);
        ollama = Object.assign({}, ollama, r);
        const i = all.indexOf(ollama); // index may be stale, replace by id
        all = all.map(c => c.id === 'ollama' ? ollama : c);
      } catch {}
    }
  }
  const cores = all.map(c => {
    const a = app[c.id];
    const base = { id: c.id, name: c.name, kind: c.kind, endpoint: c.url, running: !!c.running, version: c.version || '', models: c.models || [], installed: !!(a && a.installed), exe: (a && a.exe) || '' };
    if (c.id === 'ollama' && !base.running) {
      const off = offlineOllamaModels();
      if (off.length) base.models = off;
    }
    return base;
  });
  const providers = cores.filter(c => c.running || c.id === 'custom' || c.installed);
  return { ok: true, providers, apps: app, ollamaUrl: OLLAMA_URL };
}

function hostAllowed(host, allow) {
  if (!allow || !allow.length) return true;
  return allow.some(re => re.test(String(host || '')));
}

function downloadFile(url, dest, onProgress, redirects = 0, allowHosts = null) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) { reject(new Error('Too many redirects')); return; }
    let u;
    try { u = new URL(url); } catch (e) { reject(new Error('Bad URL')); return; }
    if (u.protocol !== 'https:') { reject(new Error('Only HTTPS downloads are allowed')); return; }
    if (!hostAllowed(u.hostname, allowHosts)) { reject(new Error('Download host is not allowed: ' + u.hostname)); return; }
    const req = https.get(u, { headers: { 'User-Agent': 'Zuzo/1.1' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const next = new URL(res.headers.location, u).toString();
        downloadFile(next, dest, onProgress, redirects + 1, allowHosts).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      const total = Number(res.headers['content-length']) || 0;
      let received = 0;
      let lastEmit = 0;
      const out = fs.createWriteStream(dest);
      out.on('error', (e) => { try { req.destroy(); } catch {} reject(e); });
      res.on('data', (c) => {
        received += c.length;
        const now = Date.now();
        if (now - lastEmit > 200) { lastEmit = now; onProgress(received, total); }
      });
      res.pipe(out);
      out.on('finish', () => { onProgress(received, total); resolve(); });
      res.on('error', (e) => { try { out.destroy(); } catch {} reject(e); });
    });
    req.setTimeout(30000, () => { req.destroy(new Error('Download timed out')); });
    req.on('error', reject);
  });
}

function runFile(file, args) {
  return new Promise((resolve) => {
    let child;
    try { child = spawn(file, args, { windowsHide: true, stdio: 'ignore' }); }
    catch { resolve(-1); return; }
    child.on('error', () => resolve(-1));
    child.on('exit', (code) => resolve(code == null ? -1 : code));
  });
}

async function installOllama() {
  let exe = findOllamaExe();
  if (!exe) {
    const dest = path.join(os.tmpdir(), 'Zuzo-OllamaSetup.exe');
    emit({ type: 'install', phase: 'download', percent: 0, received: 0, total: 0 });
    try {
      const allowHosts = [/^([a-z0-9-]+\.)*ollama\.com$/i, /^([a-z0-9-]+\.)*github\.com$/i, /^([a-z0-9-]+\.)*githubusercontent\.com$/i];
      await downloadFile('https://ollama.com/download/OllamaSetup.exe', dest, (received, total) => {
        const percent = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0;
        emit({ type: 'install', phase: 'download', percent, received, total });
      }, 0, allowHosts);
    } catch (e) { return { ok: false, error: 'download', detail: e.message || String(e) }; }
    emit({ type: 'install', phase: 'install', percent: 100 });
    const code = await runFile(dest, ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/SP-']);
    try { await fsp.unlink(dest); } catch {}
    exe = findOllamaExe();
    if (!exe) return { ok: false, error: 'install', detail: 'exit ' + code };
  }
  emit({ type: 'install', phase: 'starting', percent: 100 });
  const ok = await startOllamaServer();
  if (!ok) return { ok: false, error: 'start' };
  emit({ type: 'install', phase: 'done', percent: 100 });
  return { ok: true, exe };
}

function pullModel({ model, endpoint }) {
  return new Promise((resolve) => {
    const name = String(model || '').trim();
    if (!name || !/^[A-Za-z0-9._:/-]+$/.test(name)) { resolve({ ok: false, error: 'bad_model' }); return; }
    if (currentPull) { resolve({ ok: false, error: 'busy' }); return; }
    let u;
    try { u = new URL('/api/pull', String(endpoint || OLLAMA_URL).replace(/\/+$/, '')); }
    catch { resolve({ ok: false, error: 'bad_endpoint' }); return; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') { resolve({ ok: false, error: 'bad_endpoint' }); return; }
    const mod = u.protocol === 'https:' ? https : http;
    const payload = JSON.stringify({ model: name, name, stream: true });
    let settled = false;
    const finish = (r) => { if (settled) return; settled = true; if (currentPull && currentPull.model === name) currentPull = null; resolve(r); };
    let req;
    try {
      req = mod.request(u, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload), Accept: 'application/x-ndjson' } }, (res) => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          let body = '';
          res.on('data', (c) => { if (body.length < 500) body += c; });
          res.on('end', () => { if (!settled) { emit({ type: 'pull', model: name, done: true, error: 'HTTP ' + res.statusCode }); finish({ ok: false, error: 'HTTP ' + res.statusCode }); } });
          return;
        }
        let buf = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          if (settled) return;
          buf += chunk;
          let idx;
          while ((idx = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, idx).trim();
            buf = buf.slice(idx + 1);
            if (!line) continue;
            let j;
            try { j = JSON.parse(line); } catch { continue; }
            if (j.error) { if (!settled) { emit({ type: 'pull', model: name, done: true, error: String(j.error) }); finish({ ok: false, error: String(j.error) }); } try { req.destroy(); } catch {} return; }
            const total = Number(j.total) || 0;
            const completed = Number(j.completed) || 0;
            const percent = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : null;
            const done = j.status === 'success';
            if (!settled) emit({ type: 'pull', model: name, status: String(j.status || ''), digest: String(j.digest || ''), total, completed, percent, done });
            if (done) finish({ ok: true });
          }
        });
        res.on('end', () => {
          if (!settled) { emit({ type: 'pull', model: name, done: true, percent: 100 }); finish({ ok: true }); }
        });
        res.on('error', (e) => { if (!settled) { emit({ type: 'pull', model: name, done: true, error: e.message || 'error' }); finish({ ok: false, error: e.message || 'error' }); } });
      });
    } catch (e) { resolve({ ok: false, error: e.message || String(e) }); return; }
    currentPull = { model: name, req, finish };
    req.on('error', (e) => { if (!settled) { emit({ type: 'pull', model: name, done: true, error: e.message || 'error' }); finish({ ok: false, error: e.message || 'error' }); } });
    req.setTimeout(0);
    req.write(payload);
    req.end();
  });
}

function cancelPull() {
  if (!currentPull) return;
  const p = currentPull;
  currentPull = null;
  try { p.finish({ ok: false, cancelled: true }); } catch {}
  try { p.req.destroy(); } catch {}
  emit({ type: 'pull', model: p.model, done: true, cancelled: true });
}

function shutdown() {
  try {
    if (currentPull) {
      const p = currentPull; currentPull = null;
      try { p.finish({ ok: false, cancelled: true }); } catch {}
      try { p.req.destroy(); } catch {}
    }
  } catch {}
  try { if (ollamaServerChild && ollamaServerChild.exitCode === null) ollamaServerChild.kill(); } catch {}
  ollamaServerChild = null;
}

module.exports = { detect, installOllama, pullModel, cancelPull, startOllamaServer, findOllamaExe, setEmitter, shutdown };
