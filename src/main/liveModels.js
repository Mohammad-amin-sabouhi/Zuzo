'use strict';
/* Zuzo — offline Live model manager: TinyASR, tiny-ava v2, ONNX Runtime Web and Ollama LLM. */
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const https = require('https');
const http = require('http');
const zlib = require('zlib');
const { spawn } = require('child_process');
const localModels = require('./localmodels');

const RAW = 'https://raw.githubusercontent.com/dkaraush/tinyasr/main/';
const TINYAVA = 'https://raw.githubusercontent.com/mallahyari/tiny-ava/main/demo/';
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
const OLLAMA_URL = 'http://127.0.0.1:11434';

const COMPONENTS = {
  'asr-core': {
    group: 'asr', nameFa: 'موتور TinyASR + VAD + علائم نگارشی', nameEn: 'TinyASR engine + VAD + punctuation',
    descFa: 'حدود ۳.۵ مگابایت؛ موتور WebAssembly، Silero VAD و tinypar', descEn: 'About 3.5 MB; WebAssembly engine, Silero VAD and tinypar',
    files: [
      { dest: 'tinyasr/tinyasr.wasm', url: RAW + 'web/tinyasr.wasm' },
      { dest: 'tinyasr/silero_vad.onnx', url: RAW + 'models/silero_vad.onnx.gz', gzip: true },
      { dest: 'tinyasr/tinypar.tpar', url: RAW + 'models/tinypar.tpar.gz', gzip: true },
    ],
  },
  'asr-fa': {
    group: 'asr', nameFa: 'تشخیص گفتار فارسی (TinyASR)', nameEn: 'Persian speech recognition (TinyASR)',
    descFa: 'مدل فارسی حدود ۳۶ مگابایت؛ کاملاً آفلاین با پشتیبانی انگلیسی داخل فارسی', descEn: 'Persian model, about 36 MB; fully offline with inline English',
    files: [{ dest: 'tinyasr/fa.tzf', url: RAW + 'models/fa.tzf.gz', gzip: true }],
  },
  'asr-en': {
    group: 'asr', nameFa: 'تشخیص گفتار انگلیسی + فارسی (TinyASR)', nameEn: 'English + Persian speech recognition (TinyASR)',
    descFa: 'مدل دوزبانه حدود ۳۰ مگابایت؛ برای مکالمه انگلیسی یا ترکیبی', descEn: 'Bilingual model, about 30 MB; for English or mixed speech',
    files: [{ dest: 'tinyasr/en-fa.tzf', url: RAW + 'models/en-fa.tzf.gz', gzip: true }],
  },
  'tts-core': {
    group: 'tts', nameFa: 'تبدیل متن به گفتار tiny-ava v2', nameEn: 'tiny-ava v2 text-to-speech',
    descFa: 'حدود ۴۸ مگابایت؛ صداهای پریسا، مانا و مایا + G2P فارسی و واژه‌نامه انگلیسی', descEn: 'About 48 MB; Parisa, Mana and Maya voices + Persian G2P and English lexicon',
    files: [
      { dest: 'tinyava/tiny-ava-v2.onnx', url: TINYAVA + 'assets/tiny-ava-v2.onnx' },
      { dest: 'tinyava/g2p_encoder.onnx', url: TINYAVA + 'assets/g2p/g2p_encoder.onnx' },
      { dest: 'tinyava/g2p_decoder.onnx', url: TINYAVA + 'assets/g2p/g2p_decoder.onnx' },
      { dest: 'tinyava/lexicon_en.tsv', url: TINYAVA + 'assets/lexicon_en.tsv' },
    ],
  },
  'pocket-tts': {
    group: 'tts', nameFa: 'صدای Pocket-TTS فارسی (نیازمند WebGPU)', nameEn: 'Pocket-TTS Persian voice (WebGPU required)',
    descFa: 'حدود ۱۹۸ مگابایت؛ صدای طبیعی فارسی با WebGPU؛ اگر WebGPU در دسترس نباشد به‌صورت خودکار از tiny-ava استفاده می‌شود', descEn: 'About 198 MB; natural Persian voice with WebGPU; falls back to tiny-ava automatically when WebGPU is unavailable',
    files: [
      { dest: 'pocket/onnx/flow_lm_step_q4.onnx', url: 'https://huggingface.co/mrfakename/pocket-tts-farsi-v2-ONNX/resolve/main/onnx/flow_lm_step_q4.onnx' },
      { dest: 'pocket/onnx/mimi_decoder.onnx', url: 'https://huggingface.co/mrfakename/pocket-tts-farsi-v2-ONNX/resolve/main/onnx/mimi_decoder.onnx' },
      { dest: 'pocket/onnx/g2p_encoder_kv.onnx', url: 'https://huggingface.co/mrfakename/pocket-tts-farsi-v2-ONNX/resolve/main/onnx/g2p_encoder_kv.onnx' },
      { dest: 'pocket/onnx/g2p_decoder_kv.onnx', url: 'https://huggingface.co/mrfakename/pocket-tts-farsi-v2-ONNX/resolve/main/onnx/g2p_decoder_kv.onnx' },
      { dest: 'pocket/text_embeddings.f16.bin', url: 'https://huggingface.co/mrfakename/pocket-tts-farsi-v2-ONNX/resolve/main/text_embeddings.f16.bin' },
      { dest: 'pocket/latent_proj.f32.bin', url: 'https://huggingface.co/mrfakename/pocket-tts-farsi-v2-ONNX/resolve/main/latent_proj.f32.bin' },
      { dest: 'pocket/bos_emb.f32.bin', url: 'https://huggingface.co/mrfakename/pocket-tts-farsi-v2-ONNX/resolve/main/bos_emb.f32.bin' },
      { dest: 'pocket/tokenizer_ph.json', url: 'https://huggingface.co/mrfakename/pocket-tts-farsi-v2-ONNX/resolve/main/tokenizer_ph.json' },
      { dest: 'pocket/voices/female_short.f32.bin', url: 'https://huggingface.co/mrfakename/pocket-tts-farsi-v2-ONNX/resolve/main/voices/female_short.f32.bin' },
      { dest: 'pocket/voices/male_news.f32.bin', url: 'https://huggingface.co/mrfakename/pocket-tts-farsi-v2-ONNX/resolve/main/voices/male_news.f32.bin' },
      { dest: 'pocket/ort/ort.webgpu.min.js', url: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/ort.webgpu.min.js' },
      { dest: 'pocket/ort/ort-wasm-simd-threaded.asyncify.mjs', url: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/ort-wasm-simd-threaded.asyncify.mjs' },
      { dest: 'pocket/ort/ort-wasm-simd-threaded.asyncify.wasm', url: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/ort-wasm-simd-threaded.asyncify.wasm' },
    ],
  },
  'ort': {
    group: 'tts', nameFa: 'موتور ONNX Runtime Web', nameEn: 'ONNX Runtime Web engine',
    descFa: 'حدود ۱۱ مگابایت؛ اجرای مدل صوتی روی CPU', descEn: 'About 11 MB; runs the voice model on CPU',
    files: [
      { dest: 'ort/ort.wasm.min.js', url: ORT + 'ort.wasm.min.js' },
      { dest: 'ort/ort-wasm-simd-threaded.mjs', url: ORT + 'ort-wasm-simd-threaded.mjs' },
      { dest: 'ort/ort-wasm-simd-threaded.wasm', url: ORT + 'ort-wasm-simd-threaded.wasm' },
    ],
  },
  'llm-08b': {
    group: 'llm', type: 'gguf', model: 'qwen3.5:0.8b', file: 'llm/Qwen3.5-0.8B-Q4_K_M.gguf', size: 532517120,
    urls: ['https://www.modelscope.cn/api/v1/models/unsloth/Qwen3.5-0.8B-GGUF/repo?Revision=master&FilePath=Qwen3.5-0.8B-Q4_K_M.gguf', 'https://huggingface.co/bartowski/Qwen_Qwen3.5-0.8B-GGUF/resolve/main/Qwen_Qwen3.5-0.8B-Q4_K_M.gguf'],
    nameFa: 'مغز گفتگو Qwen3.5-0.8B (Ollama)', nameEn: 'Conversation brain Qwen3.5-0.8B (Ollama)',
    descFa: 'حدود ۵۸۰ مگابایت؛ سبک‌ترین مدل Q4 برای سیستم‌های ضعیف', descEn: 'About 580 MB; lightest Q4 model for weak systems',
  },
  'llm-2b': {
    group: 'llm', type: 'gguf', model: 'qwen3.5:2b', file: 'llm/Qwen3.5-2B-Q4_K_M.gguf', size: 1280835840,
    urls: ['https://www.modelscope.cn/api/v1/models/unsloth/Qwen3.5-2B-GGUF/repo?Revision=master&FilePath=Qwen3.5-2B-Q4_K_M.gguf', 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_K_M.gguf'],
    nameFa: 'مغز گفتگو Qwen3.5-2B (Ollama)', nameEn: 'Conversation brain Qwen3.5-2B (Ollama)',
    descFa: 'حدود ۱.۲ گیگابایت؛ کیفیت بهتر برای سیستم‌های متوسط', descEn: 'About 1.2 GB; better quality for mid-range systems',
  },
};

const ALLOW_HOSTS = [
  /^raw\.githubusercontent\.com$/i,
  /^github\.com$/i,
  /^objects\.githubusercontent\.com$/i,
  /^cdn\.jsdelivr\.net$/i,
  /^huggingface\.co$/i,
  /^hf\.co$/i,
  /^ollama\.com$/i,
  /^([a-z0-9-]+\.)*modelscope\.cn$/i,
  /^cdn-lfs\.huggingface\.co$/i,
  /^us\.aws\.cdn\.hf\.co$/i,
  /^cas-bridge\.xethub\.hf\.co$/i,
];

let liveDir = '';
let emitter = () => {};
let current = null;

function setEmitter(fn) { emitter = typeof fn === 'function' ? fn : () => {}; }
function emit(ev) { try { emitter(ev); } catch {} }
function init(dataDir) {
  liveDir = path.join(dataDir, 'live-models');
  try { fs.mkdirSync(liveDir, { recursive: true }); } catch {}
  return liveDir;
}
function dir() { return liveDir; }
function resolveInside(rel) {
  const abs = path.resolve(liveDir, String(rel || ''));
  const r = path.relative(path.resolve(liveDir), abs);
  if (r === '..' || r.startsWith('..' + path.sep) || path.isAbsolute(r)) throw new Error('invalid path');
  return abs;
}
function fileExists(p) { try { return fs.statSync(p).isFile() && fs.statSync(p).size > 0; } catch { return false; } }
function fileSize(p) { try { return fs.statSync(p).size; } catch { return 0; } }

function ollamaManifest(model) {
  const parts = String(model || '').split(':');
  const name = parts[0] || '';
  const tag = parts[1] || 'latest';
  return path.join(os.homedir(), '.ollama', 'models', 'manifests', 'registry.ollama.ai', 'library', name, tag);
}
function ollamaHasModel(model) {
  try { return fs.existsSync(ollamaManifest(model)); } catch { return false; }
}
function httpJson(url, timeout) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (!done) { done = true; resolve(v); } };
    let req;
    try {
      req = http.get(url, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { if (body.length < 200000) body += c; });
        res.on('end', () => { try { fin({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, body: JSON.parse(body) }); } catch { fin({ ok: false, status: res.statusCode, body: null }); } });
      });
    } catch { fin({ ok: false }); return; }
    req.setTimeout(timeout || 1200, () => { try { req.destroy(); } catch {} fin({ ok: false, timeout: true }); });
    req.on('error', () => fin({ ok: false }));
  });
}
async function ollamaRunning() {
  const r = await httpJson(OLLAMA_URL + '/api/tags', 1200);
  return !!(r && r.ok);
}

function componentStatus(id) {
  const c = COMPONENTS[id];
  if (!c) return null;
  if (c.type === 'ollama' || c.type === 'gguf') {
    const installed = ollamaHasModel(c.model);
    return { id, installed, size: installed ? (c.size || 0) : 0, model: c.model };
  }
  const files = c.files.map(f => ({ dest: f.dest, exists: fileExists(resolveInside(f.dest)), size: fileSize(resolveInside(f.dest)) }));
  const installed = files.every(f => f.exists);
  const size = files.reduce((s, f) => s + f.size, 0);
  return { id, installed, size, files };
}

async function status() {
  const components = {};
  for (const id of Object.keys(COMPONENTS)) components[id] = componentStatus(id);
  const installed = !!localModels.findOllamaExe();
  const running = installed ? await ollamaRunning() : false;
  let ollamaModels = [];
  if (running) {
    const tags = await httpJson(OLLAMA_URL + '/api/tags', 1500);
    if (tags && tags.ok && tags.body && Array.isArray(tags.body.models)) ollamaModels = tags.body.models.map(m => String(m.name || m.model || '')).filter(Boolean);
  }
  return { ok: true, dir: liveDir, components, ollama: { installed, running }, ollamaModels };
}

function downloadFile(url, dest, onProgress, redirects) {
  redirects = redirects || 0;
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(url); } catch { reject(new Error('bad url')); return; }
    if (u.protocol !== 'https:') { reject(new Error('only https')); return; }
    if (!ALLOW_HOSTS.some(re => re.test(u.hostname))) { reject(new Error('host not allowed: ' + u.hostname)); return; }
    if (current && current.cancelled) { reject(new Error('cancelled')); return; }
    const req = https.get(u, { headers: { 'User-Agent': 'Zuzo/1.3' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        if (redirects >= 6) { reject(new Error('too many redirects')); return; }
        const next = new URL(res.headers.location, u).toString();
        downloadFile(next, dest, onProgress, redirects + 1).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      const total = Number(res.headers['content-length']) || 0;
      let received = 0;
      let last = 0;
      const out = fs.createWriteStream(dest);
      if (current) current.req = req;
      out.on('error', (e) => { try { req.destroy(); } catch {} reject(e); });
      res.on('data', (c) => {
        if (current && current.cancelled) { try { req.destroy(); } catch {} return; }
        received += c.length;
        const t = Date.now();
        if (t - last > 160) { last = t; onProgress(received, total); }
      });
      res.pipe(out);
      out.on('finish', () => { onProgress(received, total); if (total > 0 && received < total) reject(new Error('incomplete download')); else resolve(); });
      res.on('error', (e) => { try { out.destroy(); } catch {} reject(e); });
    });
    req.setTimeout(60000, () => { try { req.destroy(new Error('download timed out')); } catch {} });
    req.on('error', (e) => { reject(current && current.cancelled ? new Error('cancelled') : e); });
  });
}

function gunzipFile(src, dest) {
  return new Promise((resolve, reject) => {
    const input = fs.createReadStream(src);
    const output = fs.createWriteStream(dest);
    const gz = zlib.createGunzip();
    input.on('error', reject);
    output.on('error', reject);
    gz.on('error', reject);
    output.on('finish', resolve);
    input.pipe(gz).pipe(output);
  });
}

async function downloadComponent(id) {
  const c = COMPONENTS[id];
  if (!c) return { ok: false, error: 'unknown component' };
  if (c.type === 'gguf') return downloadGguf(id, c);
  if (c.type === 'ollama') return downloadOllama(id, c);
  if (componentStatus(id).installed) { emit({ type: 'component', id, phase: 'done', percent: 100, installed: true }); return { ok: true, already: true }; }
  if (current) return { ok: false, error: 'busy' };
  const job = { id, cancelled: false, req: null };
  current = job;
  try {
    const totalBytes = c.files.reduce((s, f) => s + (f.size || 0), 0);
    let doneBytes = 0;
    for (let i = 0; i < c.files.length; i++) {
      if (job.cancelled) throw new Error('cancelled');
      const f = c.files[i];
      const finalPath = resolveInside(f.dest);
      await fsp.mkdir(path.dirname(finalPath), { recursive: true });
      if (fileExists(finalPath)) { doneBytes += fileSize(finalPath); continue; }
      const part = finalPath + '.part';
      const gzPart = finalPath + '.part.gz';
      const target = f.gzip ? gzPart : part;
      emit({ type: 'component', id, phase: 'download', file: f.dest, fileIndex: i, fileCount: c.files.length, received: 0, total: 0, percent: 0 });
      await downloadFile(f.url, target, (received, total) => {
        const p = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : null;
        const overall = totalBytes > 0 ? Math.min(100, Math.round(((doneBytes + received) / totalBytes) * 100)) : p;
        emit({ type: 'component', id, phase: 'download', file: f.dest, fileIndex: i, fileCount: c.files.length, received, total, percent: p, overall });
      });
      if (job.cancelled) throw new Error('cancelled');
      if (f.gzip) {
        emit({ type: 'component', id, phase: 'extract', file: f.dest, percent: 100, overall: totalBytes > 0 ? Math.min(99, Math.round((doneBytes / totalBytes) * 100)) : 99 });
        await gunzipFile(gzPart, part);
        try { await fsp.unlink(gzPart); } catch {}
      }
      await fsp.rename(part, finalPath);
      doneBytes += fileSize(finalPath);
    }
    emit({ type: 'component', id, phase: 'done', percent: 100, overall: 100, installed: true });
    return { ok: true };
  } catch (e) {
    try { for (const f of c.files) { const p = resolveInside(f.dest); try { await fsp.unlink(p + '.part'); } catch {} try { await fsp.unlink(p + '.part.gz'); } catch {} } } catch {}
    const cancelled = job.cancelled || /cancelled/i.test(String(e && e.message));
    emit({ type: 'component', id, phase: cancelled ? 'cancelled' : 'error', error: cancelled ? 'cancelled' : (e.message || String(e)) });
    return { ok: false, error: cancelled ? 'cancelled' : (e.message || String(e)) };
  } finally {
    if (current === job) current = null;
  }
}

function runOllama(args) {
  return new Promise((resolve) => {
    const exe = localModels.findOllamaExe();
    if (!exe) { resolve({ code: -1, out: 'Ollama not installed' }); return; }
    let child;
    try { child = spawn(exe, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { resolve({ code: -1, out: e.message || String(e) }); return; }
    let out = '';
    const add = (d) => { out = (out + String(d)).slice(-4000); };
    try { child.stdout.on('data', add); child.stderr.on('data', add); } catch {}
    child.on('error', (e) => resolve({ code: -1, out: e.message || String(e) }));
    child.on('exit', (code) => resolve({ code: code == null ? -1 : code, out }));
  });
}

async function downloadGguf(id, c) {
  if (ollamaHasModel(c.model)) { emit({ type: 'component', id, phase: 'done', percent: 100, installed: true }); return { ok: true, already: true }; }
  if (current) return { ok: false, error: 'busy' };
  const job = { id, cancelled: false, req: null, gguf: true };
  current = job;
  try {
    emit({ type: 'component', id, phase: 'prepare', percent: 0 });
    const exe = localModels.findOllamaExe();
    if (!exe) {
      emit({ type: 'component', id, phase: 'install', percent: 0 });
      const ins = await localModels.installOllama();
      if (!ins || !ins.ok) throw new Error('Ollama install failed: ' + ((ins && ins.error) || 'unknown'));
    }
    const started = await localModels.startOllamaServer();
    if (!started) throw new Error('Could not start Ollama');
    if (job.cancelled) throw new Error('cancelled');
    const finalPath = resolveInside(c.file);
    await fsp.mkdir(path.dirname(finalPath), { recursive: true });
    const part = finalPath + '.part';
    let lastErr = null;
    const existingOk = fileExists(finalPath) && (!c.size || Math.abs(fileSize(finalPath) - c.size) < 1048576);
    if (!existingOk) for (const url of ((c.urls || []).concat(c.urls || []))) {
      if (job.cancelled) throw new Error('cancelled');
      try {
        emit({ type: 'component', id, phase: 'download', percent: 0, overall: 0, file: c.file });
        await downloadFile(url, part, (received, total) => {
          const p = total > 0 ? Math.min(100, Math.round((received / total) * 100)) : null;
          emit({ type: 'component', id, phase: 'download', percent: p, overall: p, received, total, file: c.file });
        });
        lastErr = null;
        break;
      } catch (e) {
        lastErr = e;
        try { await fsp.unlink(part); } catch {}
        if (job.cancelled || /cancelled/i.test(String(e && e.message))) throw e;
      }
    }
    if (lastErr) throw lastErr;
    if (job.cancelled) throw new Error('cancelled');
    if (!existingOk) await fsp.rename(part, finalPath);
    if (c.size && fileSize(finalPath) < c.size * 0.98) throw new Error('incomplete model file (' + fileSize(finalPath) + '/' + c.size + ')');
    emit({ type: 'component', id, phase: 'create', percent: 100, overall: 99 });
    const modelfile = path.join(path.dirname(finalPath), 'Modelfile-' + id);
    const fromPath = finalPath.replace(/\\/g, '/');
    const fromLine = /\s/.test(fromPath) ? 'FROM "' + fromPath + '"' : 'FROM ' + fromPath;
    await fsp.writeFile(modelfile, fromLine + '\nPARAMETER num_ctx 4096\nPARAMETER temperature 0.7\n', 'utf8');
    const r = await runOllama(['create', c.model, '-f', modelfile]);
    try { await fsp.unlink(modelfile); } catch {}
    const ESC = String.fromCharCode(27);
    const cleanOut = String(r.out || '').split(ESC).map((part, i) => i ? part.replace(/^\[[0-9;?]*[A-Za-z]/, '') : part).join('').replace(/\r/g, '\n').trim();
    const failed = r.code !== 0 || cleanOut.split('\n').some(line => /^\s*Error:/i.test(line)) || /invalid model name|Bad Request/i.test(cleanOut);
    if (failed) throw new Error('ollama create failed: ' + (cleanOut || ('exit ' + r.code)).slice(-300));
    try { await fsp.unlink(finalPath); } catch {}
    emit({ type: 'component', id, phase: 'done', percent: 100, overall: 100, installed: true });
    return { ok: true };
  } catch (e) {
    try { const p = resolveInside(c.file); try { await fsp.unlink(p + '.part'); } catch {} } catch {}
    const cancelled = job.cancelled || /cancelled/i.test(String(e && e.message));
    emit({ type: 'component', id, phase: cancelled ? 'cancelled' : 'error', error: cancelled ? 'cancelled' : (e.message || String(e)) });
    return { ok: false, error: cancelled ? 'cancelled' : (e.message || String(e)) };
  } finally {
    if (current === job) current = null;
  }
}

async function downloadOllama(id, c) {
  if (ollamaHasModel(c.model)) { emit({ type: 'component', id, phase: 'done', percent: 100, installed: true }); return { ok: true, already: true }; }
  if (current) return { ok: false, error: 'busy' };
  const job = { id, cancelled: false, req: null, ollama: true };
  current = job;
  try {
    emit({ type: 'component', id, phase: 'prepare', percent: 0 });
    const exe = localModels.findOllamaExe();
    if (!exe) {
      emit({ type: 'component', id, phase: 'install', percent: 0 });
      const ins = await localModels.installOllama();
      if (!ins || !ins.ok) throw new Error('Ollama install failed: ' + ((ins && ins.error) || 'unknown'));
    }
    const started = await localModels.startOllamaServer();
    if (!started) throw new Error('Could not start Ollama');
    if (job.cancelled) throw new Error('cancelled');
    emit({ type: 'component', id, phase: 'download', percent: 0, overall: 0 });
    const r = await localModels.pullModel({ model: c.model });
    if (job.cancelled || (r && r.cancelled)) throw new Error('cancelled');
    if (!r || !r.ok) throw new Error((r && r.error) || 'pull failed');
    emit({ type: 'component', id, phase: 'done', percent: 100, overall: 100, installed: true });
    return { ok: true };
  } catch (e) {
    const cancelled = job.cancelled || /cancelled/i.test(String(e && e.message));
    emit({ type: 'component', id, phase: cancelled ? 'cancelled' : 'error', error: cancelled ? 'cancelled' : (e.message || String(e)) });
    return { ok: false, error: cancelled ? 'cancelled' : (e.message || String(e)) };
  } finally {
    if (current === job) current = null;
  }
}

function cancel() {
  if (!current) return { ok: true };
  current.cancelled = true;
  if (current.ollama) { try { localModels.cancelPull(); } catch {} }
  try { if (current.req) current.req.destroy(new Error('cancelled')); } catch {}
  return { ok: true };
}

async function removeComponent(id) {
  const c = COMPONENTS[id];
  if (!c) return { ok: false, error: 'unknown component' };
  if (c.type === 'ollama' || c.type === 'gguf') {
    const exe = localModels.findOllamaExe();
    if (exe) {
      await new Promise((resolve) => {
        let child;
        try { child = spawn(exe, ['rm', c.model], { windowsHide: true, stdio: 'ignore' }); } catch { resolve(); return; }
        child.on('error', resolve);
        child.on('exit', resolve);
      });
    }
    if (c.type === 'gguf' && c.file) { try { await fsp.unlink(resolveInside(c.file)); } catch {} }
    return { ok: true, status: await status() };
  }
  for (const f of c.files) {
    const p = resolveInside(f.dest);
    try { await fsp.unlink(p); } catch {}
    try { await fsp.unlink(p + '.part'); } catch {}
    try { await fsp.unlink(p + '.part.gz'); } catch {}
  }
  return { ok: true, status: await status() };
}

async function ensureOllama() {
  let exe = localModels.findOllamaExe();
  if (!exe) {
    const ins = await localModels.installOllama();
    if (!ins || !ins.ok) return { ok: false, error: (ins && ins.error) || 'install failed' };
    exe = localModels.findOllamaExe();
  }
  const started = await localModels.startOllamaServer();
  return { ok: !!started, installed: !!exe, running: !!started };
}

function shutdown() {
  try { cancel(); } catch {}
}

module.exports = {
  COMPONENTS, init, dir, resolveInside, setEmitter, status, downloadComponent, cancel, removeComponent, ensureOllama, shutdown, currentId: () => (current ? current.id : ''),
};
