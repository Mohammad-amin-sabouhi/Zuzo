'use strict';

class ProviderError extends Error {
  constructor(message, status, body) {
    super(message);
    this.status = status || 0;
    this.body = body || '';
  }
}

function endpoint(provider) {
  let base = String(provider.baseUrl || '').trim().replace(/\/+$/, '');
  if (!base) throw new ProviderError('آدرس سرویس (Base URL) تنظیم نشده است.');
  if (!/^https?:\/\//i.test(base)) throw new ProviderError('آدرس سرویس باید با http یا https شروع شود.');
  if (/\/chat\/completions$/i.test(base)) return base;
  if (/\/v1$/i.test(base) || /\/api\/v\d+$/i.test(base)) return base + '/chat/completions';
  return base + '/v1/chat/completions';
}

function headersFor(provider) {
  const h = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
  const key = String(provider.apiKey || '').trim();
  if (key) h['Authorization'] = 'Bearer ' + key;
  if (provider.headers && typeof provider.headers === 'object') {
    for (const [k, v] of Object.entries(provider.headers)) if (k && v) h[k] = String(v);
  }
  return h;
}

function contentText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map(p => typeof p === 'string' ? p : (p.type === 'text' ? p.text : (p.text || ''))).join('\n');
  }
  return content == null ? '' : String(content);
}

function errorFrom(status, text) {
  let msg = text || '';
  try {
    const j = JSON.parse(text);
    msg = (j.error && (j.error.message || j.error)) || j.message || text;
    if (typeof msg !== 'string') msg = JSON.stringify(msg);
  } catch {}
  const short = msg.length > 400 ? msg.slice(0, 400) + '…' : msg;
  let hint = '';
  if (status === 401 || status === 403) hint = ' — کلید API یا دسترسی نامعتبر است.';
  else if (status === 404) hint = ' — آدرس سرویس یا نام مدل درست نیست.';
  else if (status === 429) hint = ' — محدودیت درخواست یا اتمام اعتبار سرویس.';
  else if (status >= 500) hint = ' — خطای سرویس‌دهنده.';
  return new ProviderError(`خطای سرویس (${status}): ${short}${hint}`, status, text);
}

async function postChat(provider, body, signal, explicitUrl) {
  if (!provider || !provider.baseUrl) throw new ProviderError('هیچ سرویس‌دهنده‌ای انتخاب یا تنظیم نشده است.', 0);
  const url = explicitUrl || endpoint(provider);
  const headers = headersFor(provider);
  if (body && body.stream) {
    headers['Accept'] = 'text/event-stream';
    headers['Cache-Control'] = 'no-cache';
  }
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    const cause = e.cause && (e.cause.code || e.cause.message);
    throw new ProviderError(`اتصال به سرویس ممکن نشد: ${e.message}${cause ? ' (' + cause + ')' : ''}`, 0);
  }
  return res;
}

async function chatOnce(provider, messages, opts = {}) {
  const body = {
    model: provider.model || 'gpt-4o-mini',
    messages: messages.map(m => ({ role: m.role, content: contentText(m.content) })),
    stream: false,
  };
  if (opts.temperature != null) body.temperature = opts.temperature;
  if (opts.maxTokens) body.max_tokens = opts.maxTokens;
  if (opts.reasoningEffort) body.reasoning_effort = opts.reasoningEffort;
  const res = await postChat(provider, body, opts.signal);
  const text = await res.text();
  if (!res.ok) throw errorFrom(res.status, text);
  let json;
  try { json = JSON.parse(text); } catch { throw new ProviderError('پاسخ سرویس قابل خواندن نبود (JSON نامعتبر).', res.status, text); }
  const choice = json.choices && json.choices[0];
  const msg = (choice && choice.message) || {};
  return { text: contentText(msg.content), reasoning: msg.reasoning_content || msg.reasoning || '', raw: json, usage: json.usage || null };
}

async function testProvider(provider) {
  const t0 = Date.now();
  try {
    const r = await chatOnce(provider, [
      { role: 'system', content: 'Answer with one short word.' },
      { role: 'user', content: 'Say: OK' },
    ], { maxTokens: 32 });
    return { ok: true, ms: Date.now() - t0, text: r.text, model: provider.model || '' };
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, error: e.message || String(e) };
  }
}

async function listModels(provider) {
  if (!provider || !provider.baseUrl) throw new ProviderError('آدرس سرویس تنظیم نشده است.');
  let base = String(provider.baseUrl).trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(base)) throw new ProviderError('آدرس سرویس باید با http یا https شروع شود.');
  let url;
  if (/\/chat\/completions$/i.test(base)) url = base.replace(/\/chat\/completions$/i, '/models');
  else if (/\/v1$/i.test(base)) url = base + '/models';
  else url = base + '/v1/models';
  let res;
  try {
    res = await fetch(url, { headers: headersFor(provider) });
  } catch (e) {
    throw new ProviderError('اتصال به سرویس ممکن نشد: ' + e.message);
  }
  const text = await res.text();
  if (!res.ok) throw errorFrom(res.status, text);
  try {
    const j = JSON.parse(text);
    const arr = Array.isArray(j.data) ? j.data : (Array.isArray(j.models) ? j.models : []);
    return arr.map(m => typeof m === 'string' ? m : (m.id || m.name || '')).filter(Boolean).sort();
  } catch { throw new ProviderError('فهرست مدل‌ها قابل خواندن نبود.'); }
}

/**
 * Streaming chat completion with OpenAI-compatible SSE and tool_calls.
 * onEvent: {type:'token', text} | {type:'reason', text} | {type:'usage', usage}
 */
async function streamChat(provider, { messages, tools, toolChoice, temperature, maxTokens, reasoningEffort, signal, onEvent }) {
  const body = {
    model: provider.model || 'gpt-4o-mini',
    messages,
    stream: true,
  };
  if (tools && tools.length) {
    body.tools = tools;
    if (toolChoice) body.tool_choice = toolChoice;
  }
  if (provider.temperature != null && provider.temperature !== '') body.temperature = Number(provider.temperature);
  else if (temperature != null) body.temperature = temperature;
  if (provider.maxTokens) body.max_tokens = Number(provider.maxTokens);
  else if (maxTokens) body.max_tokens = maxTokens;
  if (reasoningEffort) body.reasoning_effort = reasoningEffort;

  const res = await postChat(provider, body, signal);
  if (!res.ok) {
    const text = await res.text();
    throw errorFrom(res.status, text);
  }

  const ctype = (res.headers.get('content-type') || '').toLowerCase();

  // Some compatible servers ignore stream:true and return plain JSON.
  if (ctype.includes('application/json') || !res.body) {
    const raw = await res.text();
    let json;
    try { json = JSON.parse(raw); } catch { throw new ProviderError('پاسخ سرویس قابل خواندن نبود.', res.status, raw); }
    if (json.error) throw new ProviderError('خطای سرویس: ' + (json.error.message || JSON.stringify(json.error)), res.status, raw);
    const choice = (json.choices && json.choices[0]) || {};
    const msg = choice.message || {};
    const text = contentText(msg.content);
    if (text) onEvent({ type: 'token', text });
    const reasoning = msg.reasoning_content || msg.reasoning || '';
    if (reasoning) onEvent({ type: 'reason', text: reasoning });
    let toolCalls = [];
    if (Array.isArray(msg.tool_calls)) {
      toolCalls = msg.tool_calls.map((tc, i) => ({
        id: tc.id || 'call_' + i, type: 'function',
        function: { name: (tc.function && tc.function.name) || '', arguments: typeof (tc.function && tc.function.arguments) === 'string' ? tc.function.arguments : JSON.stringify((tc.function && tc.function.arguments) || {}) },
      }));
    }
    if (json.usage) onEvent({ type: 'usage', usage: json.usage });
    return { content: text, reasoning, toolCalls, finishReason: choice.finish_reason || null , usage: json.usage || null };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let content = '', reasoning = '';
  const toolAcc = new Map();
  let finishReason = null, usage = null;
  let sawAny = false;

  const handleData = (data) => {
    if (data === '[DONE]') return;
    let json;
    try { json = JSON.parse(data); } catch { return; }
    if (json.error) throw new ProviderError('خطای سرویس: ' + (json.error.message || JSON.stringify(json.error)), res.status, data);
    sawAny = true;
    if (json.usage) { usage = json.usage; onEvent({ type: 'usage', usage }); }
    const choice = json.choices && json.choices[0];
    if (!choice) return;
    const delta = choice.delta || choice.message || {};
    if (choice.finish_reason) finishReason = choice.finish_reason;
    const r = delta.reasoning_content ?? delta.reasoning;
    if (typeof r === 'string' && r) { reasoning += r; onEvent({ type: 'reason', text: r }); }
    let txt = '';
    if (typeof delta.content === 'string') txt = delta.content;
    else if (Array.isArray(delta.content)) txt = delta.content.map(p => p.text || '').join('');
    if (txt) { content += txt; onEvent({ type: 'token', text: txt }); }
    if (Array.isArray(delta.tool_calls)) {
      for (const tc of delta.tool_calls) {
        const idx = tc.index != null ? tc.index : 0;
        let cur = toolAcc.get(idx);
        if (!cur) { cur = { id: '', type: 'function', function: { name: '', arguments: '' } }; toolAcc.set(idx, cur); }
        if (tc.id) cur.id = tc.id;
        if (tc.function) {
          if (tc.function.name) cur.function.name += tc.function.name;
          if (typeof tc.function.arguments === 'string') cur.function.arguments += tc.function.arguments;
          else if (tc.function.arguments && typeof tc.function.arguments === 'object') cur.function.arguments += JSON.stringify(tc.function.arguments);
        }
      }
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).replace(/\r$/, '');
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data) handleData(data);
      }
    }
    if (buffer.trim().startsWith('data:')) {
      const data = buffer.trim().slice(5).trim();
      if (data) handleData(data);
    }
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw e instanceof ProviderError ? e : new ProviderError('قطعی در دریافت پاسخ: ' + e.message);
  }

  if (!sawAny && !content && !toolAcc.size) {
    // maybe a plain JSON error body arrived with wrong content-type
    throw new ProviderError('پاسخ خالی از سرویس دریافت شد. نام مدل و آدرس سرویس را بررسی کنید.');
  }
  const toolCalls = [...toolAcc.entries()].sort((a, b) => a[0] - b[0]).map(([i, tc]) => ({
    id: tc.id || 'call_' + i,
    type: 'function',
    function: { name: tc.function.name, arguments: tc.function.arguments || '{}' },
  }));
  return { content, reasoning, toolCalls, finishReason, usage };
}

function audioBase(provider) {
  let base = String((provider && provider.baseUrl) || '').trim().replace(/\/+$/, '');
  if (!base) throw new ProviderError('آدرس سرویس (Base URL) تنظیم نشده است.');
  if (!/^https?:\/\//i.test(base)) throw new ProviderError('آدرس سرویس باید با http یا https شروع شود.');
  if (/\/chat\/completions$/i.test(base)) base = base.replace(/\/chat\/completions$/i, '');
  if (/\/v1$/i.test(base) || /\/api\/v\d+$/i.test(base)) return base;
  return base + '/v1';
}

/** Speech to text with an OpenAI-compatible /audio/transcriptions endpoint. */
async function transcribe(provider, audioBuffer, mime, language) {
  if (!provider || !provider.baseUrl) throw new ProviderError('No Live provider is set up.', 0);
  const url = audioBase(provider) + '/audio/transcriptions';
  const fd = new FormData();
  const type = mime || 'audio/webm';
  const ext = /ogg/.test(type) ? 'ogg' : (/wav/.test(type) ? 'wav' : (/mp4|m4a/.test(type) ? 'm4a' : 'webm'));
  fd.append('file', new Blob([audioBuffer], { type }), 'speech.' + ext);
  fd.append('model', provider.sttModel || 'whisper-1');
  if (language && language !== 'auto') fd.append('language', language === 'en' ? 'en' : 'fa');
  const headers = {};
  const key = String(provider.apiKey || '').trim();
  if (key) headers['Authorization'] = 'Bearer ' + key;
  if (provider.headers && typeof provider.headers === 'object') {
    for (const [k, v] of Object.entries(provider.headers)) if (k && v) headers[k] = String(v);
  }
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers, body: fd });
  } catch (e) {
    throw new ProviderError(`Could not reach the speech service: ${e.message}`, 0);
  }
  const text = await res.text();
  if (!res.ok) throw errorFrom(res.status, text);
  try { const j = JSON.parse(text); return { text: String(j.text || '').trim() }; }
  catch { return { text: String(text || '').trim() }; }
}

/** Text to speech with an OpenAI-compatible /audio/speech endpoint. Returns { audio: Buffer, mime }. */
async function speak(provider, text, voice) {
  if (!provider || !provider.baseUrl) throw new ProviderError('No Live provider is set up.', 0);
  const url = audioBase(provider) + '/audio/speech';
  const body = {
    model: provider.ttsModel || 'tts-1',
    voice: voice || provider.voice || 'alloy',
    input: String(text || '').slice(0, 4096),
    response_format: 'mp3',
  };
  const res = await postChat(provider, body, undefined, url);
  if (!res.ok) { const t = await res.text(); throw errorFrom(res.status, t); }
  const buf = Buffer.from(await res.arrayBuffer());
  return { audio: buf, mime: res.headers.get('content-type') || 'audio/mpeg' };
}

module.exports = { ProviderError, chatOnce, streamChat, testProvider, listModels, endpoint, contentText, transcribe, speak };
