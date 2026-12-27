'use strict';
const { proxyFetch } = require('./http');
const { execFile } = require('child_process');
const sysinfo = require('./sysinfo');

const DEFAULT_OLLAMA = 'http://127.0.0.1:11434';
const DEFAULT_LMSTUDIO = 'http://127.0.0.1:1234/v1';

function trim(url) { return String(url || '').trim().replace(/\/+$/, ''); }

async function fetchJson(url, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || 1800);
  try {
    const res = await proxyFetch(url, { ...opts, signal: ctrl.signal });
    const text = await res.text();
    if (!res.ok) throw new Error('HTTP ' + res.status + ': ' + text.slice(0, 200));
    try { return JSON.parse(text); } catch { return { raw: text }; }
  } finally { clearTimeout(timer); }
}

function formatBytes(n) {
  n = Number(n) || 0;
  if (n >= 1073741824) return (n / 1073741824).toFixed(1) + ' GB';
  if (n >= 1048576) return (n / 1048576).toFixed(0) + ' MB';
  if (n >= 1024) return (n / 1024).toFixed(0) + ' KB';
  return n + ' B';
}

async function probeOllama(endpoint) {
  const base = trim(endpoint) || DEFAULT_OLLAMA;
  const out = { id: 'ollama', name: 'Ollama', kind: 'ollama', endpoint: base, running: false, version: '', models: [] };
  try {
    const tags = await fetchJson(base + '/api/tags');
    out.running = true;
    out.models = (Array.isArray(tags.models) ? tags.models : []).map(m => ({
      id: m.name || m.model || '',
      name: m.name || m.model || '',
      size: formatBytes(m.size),
      sizeBytes: Number(m.size) || 0,
      modifiedAt: m.modified_at || '',
      family: (m.details && m.details.family) || '',
      parameters: (m.details && m.details.parameter_size) || '',
      quantization: (m.details && m.details.quantization_level) || '',
    })).filter(m => m.id).sort((a, b) => a.id.localeCompare(b.id));
    try { const v = await fetchJson(base + '/api/version', { timeout: 1200 }); out.version = v.version || ''; } catch {}
  } catch (e) {
    out.error = e.message || String(e);
  }
  return out;
}

async function probeOpenAI(endpoint, id, name) {
  const base = trim(endpoint) || DEFAULT_LMSTUDIO;
  const out = { id, name, kind: 'openai', endpoint: base, running: false, version: '', models: [] };
  try {
    const j = await fetchJson(base + '/models');
    out.running = true;
    const arr = Array.isArray(j.data) ? j.data : (Array.isArray(j.models) ? j.models : []);
    out.models = arr.map(m => {
      const mid = typeof m === 'string' ? m : (m.id || m.name || '');
      return { id: mid, name: mid, size: '', sizeBytes: 0, modifiedAt: '', family: '', parameters: '', quantization: '' };
    }).filter(m => m.id).sort((a, b) => a.id.localeCompare(b.id));
  } catch (e) {
    out.error = e.message || String(e);
  }
  return out;
}

function findOllamaBinary() {
  return new Promise((resolve) => {
    const cmd = process.platform === 'win32' ? 'where' : 'which';
    try {
      execFile(cmd, ['ollama'], { windowsHide: true, timeout: 1500 }, (err, stdout) => {
        if (err) resolve('');
        else resolve(String(stdout || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean)[0] || '');
      });
    } catch { resolve(''); }
  });
}

async function detect(opts = {}) {
  const ollamaUrl = trim(opts.ollamaUrl) || DEFAULT_OLLAMA;
  const lmStudioUrl = trim(opts.lmStudioUrl) || DEFAULT_LMSTUDIO;
  const [ollama, lmstudio, binary] = await Promise.all([
    probeOllama(ollamaUrl),
    probeOpenAI(lmStudioUrl, 'lmstudio', 'LM Studio'),
    findOllamaBinary(),
  ]);
  ollama.installed = !!binary;
  ollama.binary = binary || '';
  const providers = [ollama, lmstudio].filter(p => p.running || p.id === 'ollama');
  return { ok: true, providers, ollamaUrl, lmStudioUrl };
}

async function pullOllamaModel(model, opts = {}) {
  const name = String(model || '').trim();
  if (!name) throw new Error('Model name is required.');
  const base = trim(opts.endpoint) || DEFAULT_OLLAMA;
  const ctrl = opts.signal || new AbortController().signal;
  const res = await proxyFetch(base + '/api/pull', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body: JSON.stringify({ name, stream: true }),
    signal: ctrl,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error('Ollama pull failed (HTTP ' + res.status + '): ' + text.slice(0, 300));
  }
  if (!res.body) return { ok: true, status: 'done' };
  const reader = res.body.getReader();
  const dec = new TextDecoder('utf-8');
  let buffer = '';
  let last = { status: 'starting', total: 0, completed: 0 };
  const handle = (line) => {
    if (!line.trim()) return;
    let j;
    try { j = JSON.parse(line); } catch { return; }
    if (j.error) throw new Error(j.error);
    last = {
      status: j.status || last.status,
      total: Number(j.total) || last.total || 0,
      completed: Number(j.completed) || last.completed || 0,
      digest: j.digest || '',
    };
    if (typeof opts.onProgress === 'function') opts.onProgress(last);
  };
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).replace(/\r$/, '');
      buffer = buffer.slice(nl + 1);
      handle(line);
    }
  }
  if (buffer.trim()) handle(buffer.trim());
  return { ok: true, ...last };
}

async function deleteOllamaModel(model, opts = {}) {
  const name = String(model || '').trim();
  if (!name) throw new Error('Model name is required.');
  const base = trim(opts.endpoint) || DEFAULT_OLLAMA;
  const res = await proxyFetch(base + '/api/delete', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error('Ollama delete failed (HTTP ' + res.status + '): ' + text.slice(0, 300));
  }
  return { ok: true, model: name };
}

async function getHardware() {
  try { return await sysinfo.getSystemInfo(); }
  catch (e) { return { ok: false, error: e.message || String(e) }; }
}

module.exports = {
  DEFAULT_OLLAMA, DEFAULT_LMSTUDIO, detect, probeOllama, probeOpenAI,
  pullOllamaModel, deleteOllamaModel, getHardware, formatBytes,
};
