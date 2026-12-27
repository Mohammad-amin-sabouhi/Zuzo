'use strict';
/* Zuzo desktop — client for a Zuzo Server instance. */

function normalizeUrl(url) {
  let u = String(url || '').trim();
  if (!u) u = 'http://127.0.0.1:8787';
  if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
  return u.replace(/\/+$/, '');
}

function headers(cfg, extra) {
  const h = { Accept: 'application/json', ...(extra || {}) };
  const token = String((cfg && cfg.token) || '').trim();
  if (token) h.Authorization = 'Bearer ' + token;
  return h;
}

async function request(cfg, path, opts = {}) {
  const base = normalizeUrl(cfg && cfg.url);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || 15000);
  const signal = opts.signal || ctrl.signal;
  try {
    const res = await fetch(base + path, {
      method: opts.method || 'GET',
      headers: headers(cfg, opts.body ? { 'Content-Type': 'application/json' } : {}),
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal,
    });
    const text = await res.text();
    let data;
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    if (!res.ok) {
      const err = new Error(data.error || data.message || ('Server error (HTTP ' + res.status + ')'));
      err.status = res.status;
      throw err;
    }
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    if (e.status) throw e;
    const cause = e.cause && (e.cause.code || e.cause.message);
    throw new Error('Could not reach Zuzo Server: ' + (e.message || String(e)) + (cause ? ' (' + cause + ')' : ''));
  } finally { clearTimeout(timer); }
}

async function test(cfg) {
  try {
    const r = await request(cfg, '/api/auth/check', { timeout: 8000 });
    return { ok: true, name: r.name || 'Zuzo Server', version: r.version || '' };
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  }
}

async function status(cfg) { return request(cfg, '/api/status'); }
async function providers(cfg) { return request(cfg, '/api/providers'); }
async function localStatus(cfg) { return request(cfg, '/api/local/status'); }
async function hardware(cfg) { return request(cfg, '/api/hardware'); }
async function commands(cfg) { return request(cfg, '/api/commands'); }
async function telegramStatus(cfg) { return request(cfg, '/api/telegram/status'); }
async function telegramSetup(cfg, body) { return request(cfg, '/api/telegram/setup', { method: 'POST', body }); }
async function telegramStart(cfg) { return request(cfg, '/api/telegram/start', { method: 'POST' }); }
async function telegramStop(cfg) { return request(cfg, '/api/telegram/stop', { method: 'POST' }); }
async function telegramTest(cfg, body) { return request(cfg, '/api/telegram/test', { method: 'POST', body: body || {} }); }
async function telegramDetect(cfg, body) { return request(cfg, '/api/telegram/detect', { method: 'POST', body: body || {}, timeout: 45000 }); }
async function approve(cfg, approvalId, ok) {
  return request(cfg, '/api/approvals/' + encodeURIComponent(approvalId), { method: 'POST', body: { approve: !!ok } });
}
async function stopChat(cfg, body) {
  return request(cfg, '/api/chat/stop', { method: 'POST', body: body || {} });
}

async function readSse(res, onEvent, signal) {
  if (!res.body) throw new Error('Server returned no stream body.');
  const reader = res.body.getReader();
  const dec = new TextDecoder('utf-8');
  let buffer = '';
  const handleChunk = (chunk) => {
    for (const line of chunk.split('\n')) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data) continue;
      let ev;
      try { ev = JSON.parse(data); } catch { continue; }
      if (typeof onEvent === 'function') onEvent(ev);
    }
  };
  while (true) {
    if (signal && signal.aborted) { try { await reader.cancel(); } catch {} throw Object.assign(new Error('stopped'), { name: 'AbortError' }); }
    const { value, done } = await reader.read();
    if (done) break;
    buffer += dec.decode(value, { stream: true });
    let i;
    while ((i = buffer.indexOf('\n\n')) >= 0) {
      const chunk = buffer.slice(0, i);
      buffer = buffer.slice(i + 2);
      handleChunk(chunk);
    }
  }
  if (buffer.trim()) handleChunk(buffer);
}

async function chatStream(cfg, payload, opts = {}) {
  const base = normalizeUrl(cfg && cfg.url);
  const ctrl = new AbortController();
  const onAbort = () => { try { ctrl.abort(); } catch {} };
  if (opts.signal) {
    if (opts.signal.aborted) onAbort();
    else opts.signal.addEventListener('abort', onAbort, { once: true });
  }
  let res;
  try {
    res = await fetch(base + '/api/chat', {
      method: 'POST',
      headers: headers(cfg, { 'Content-Type': 'application/json', Accept: 'text/event-stream' }),
      body: JSON.stringify({ ...(payload || {}), stream: true }),
      signal: ctrl.signal,
    });
  } catch (e) {
    if (opts.signal) { try { opts.signal.removeEventListener('abort', onAbort); } catch {} }
    if (e.name === 'AbortError') throw Object.assign(new Error('stopped'), { name: 'AbortError' });
    const cause = e.cause && (e.cause.code || e.cause.message);
    throw new Error('Could not reach Zuzo Server: ' + (e.message || String(e)) + (cause ? ' (' + cause + ')' : ''));
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let msg = text;
    try { const j = JSON.parse(text); msg = j.error || j.message || text; } catch {}
    if (opts.signal) { try { opts.signal.removeEventListener('abort', onAbort); } catch {} }
    throw new Error(msg || ('Server error (HTTP ' + res.status + ')'));
  }
  let final = null;
  let error = null;
  let stopped = false;
  try {
    await readSse(res, (ev) => {
      if (ev.type === 'done') final = ev;
      else if (ev.type === 'error') error = ev.error || 'Server error';
      else if (ev.type === 'stopped') stopped = true;
      if (typeof opts.onEvent === 'function') opts.onEvent(ev);
    }, opts.signal);
  } finally {
    if (opts.signal) { try { opts.signal.removeEventListener('abort', onAbort); } catch {} }
  }
  if (error) throw new Error(error);
  if (stopped) return { ok: false, stopped: true, error: 'stopped' };
  if (final) return { ok: true, ...final };
  return { ok: true, text: '', reasoning: '', steps: 0, usage: null, stopped: false };
}

async function localPull(cfg, model, opts = {}) {
  const base = normalizeUrl(cfg && cfg.url);
  const res = await fetch(base + '/api/local/pull', {
    method: 'POST',
    headers: headers(cfg, { 'Content-Type': 'application/json', Accept: 'text/event-stream' }),
    body: JSON.stringify({ model }),
    signal: opts.signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let msg = text;
    try { const j = JSON.parse(text); msg = j.error || text; } catch {}
    throw new Error(msg || ('Server error (HTTP ' + res.status + ')'));
  }
  let done = null;
  let error = null;
  await readSse(res, (ev) => {
    if (ev.type === 'done') done = ev;
    else if (ev.type === 'error') error = ev.error || 'Pull failed';
    if (typeof opts.onEvent === 'function') opts.onEvent(ev);
  }, opts.signal);
  if (error) throw new Error(error);
  return done || { ok: true };
}

module.exports = {
  normalizeUrl, request, test, status, providers, localStatus, hardware, commands,
  telegramStatus, telegramSetup, telegramStart, telegramStop, telegramTest, telegramDetect,
  approve, stopChat, chatStream, localPull,
};
