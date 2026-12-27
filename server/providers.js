'use strict';
const { proxyFetch } = require('./http');

class ProviderError extends Error {
  constructor(message, status, body) {
    super(message);
    this.name = 'ProviderError';
    this.status = status || 0;
    this.body = body || '';
  }
}

function trimBase(base) {
  return String(base || '').trim().replace(/\/+$/, '');
}

function endpoint(provider) {
  let base = trimBase(provider && provider.baseUrl);
  if (!base) throw new ProviderError('Base URL is not configured for this provider.');
  if (!/^https?:\/\//i.test(base)) throw new ProviderError('Base URL must start with http:// or https://');
  if (/\/chat\/completions$/i.test(base)) return base;
  if (/\/v1$/i.test(base) || /\/api\/v\d+$/i.test(base)) return base + '/chat/completions';
  return base + '/v1/chat/completions';
}

function anthropicEndpoint(provider) {
  let base = trimBase(provider && provider.baseUrl);
  if (!base) throw new ProviderError('Base URL is not configured for this provider.');
  if (!/^https?:\/\//i.test(base)) throw new ProviderError('Base URL must start with http:// or https://');
  if (/\/messages$/i.test(base)) return base;
  if (/\/v1$/i.test(base)) return base + '/messages';
  return base + '/v1/messages';
}

function headersFor(provider) {
  const h = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const key = String((provider && provider.apiKey) || '').trim();
  if (key) h.Authorization = 'Bearer ' + key;
  if (provider && provider.headers && typeof provider.headers === 'object') {
    for (const [k, v] of Object.entries(provider.headers)) if (k && v) h[k] = String(v);
  }
  return h;
}

function anthropicHeaders(provider) {
  const h = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'anthropic-version': '2023-06-01',
  };
  const key = String((provider && provider.apiKey) || '').trim();
  if (key) h['x-api-key'] = key;
  if (provider && provider.headers && typeof provider.headers === 'object') {
    for (const [k, v] of Object.entries(provider.headers)) if (k && v) h[k] = String(v);
  }
  return h;
}

function contentText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map(p => {
      if (typeof p === 'string') return p;
      if (p && p.type === 'text') return p.text || '';
      if (p && p.type === 'image_url') return '[image]';
      return (p && p.text) || '';
    }).join('\n');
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
  const short = msg.length > 500 ? msg.slice(0, 500) + '…' : msg;
  let hint = '';
  if (status === 401 || status === 403) hint = ' — check the API key and permissions.';
  else if (status === 404) hint = ' — check the Base URL and model name.';
  else if (status === 429) hint = ' — rate limit or quota exceeded.';
  else if (status >= 500) hint = ' — upstream provider error.';
  return new ProviderError(`Provider error (${status}): ${short}${hint}`, status, text);
}

async function postJson(provider, url, body, headers, signal) {
  let res;
  try {
    res = await proxyFetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    const cause = e.cause && (e.cause.code || e.cause.message);
    throw new ProviderError(`Could not reach provider: ${e.message}${cause ? ' (' + cause + ')' : ''}`, 0);
  }
  return res;
}

function parseArgs(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw); } catch { return {}; }
}

function toAnthropicPayload(provider, messages, opts = {}) {
  const systemParts = [];
  const out = [];
  for (const m of messages || []) {
    if (!m) continue;
    if (m.role === 'system') { systemParts.push(contentText(m.content)); continue; }
    if (m.role === 'tool') {
      const block = { type: 'tool_result', tool_use_id: m.tool_call_id || 'call_0', content: contentText(m.content) };
      const last = out[out.length - 1];
      if (last && last.role === 'user' && Array.isArray(last.content) && last.content.every(x => x.type === 'tool_result')) {
        last.content.push(block);
      } else {
        out.push({ role: 'user', content: [block] });
      }
      continue;
    }
    if (m.role === 'assistant') {
      const blocks = [];
      const txt = contentText(m.content);
      if (txt) blocks.push({ type: 'text', text: txt });
      if (Array.isArray(m.tool_calls)) {
        for (const tc of m.tool_calls) {
          blocks.push({
            type: 'tool_use',
            id: tc.id || 'call_0',
            name: (tc.function && tc.function.name) || '',
            input: parseArgs(tc.function && tc.function.arguments),
          });
        }
      }
      if (!blocks.length) blocks.push({ type: 'text', text: '' });
      out.push({ role: 'assistant', content: blocks });
      continue;
    }
    out.push({ role: 'user', content: contentText(m.content) });
  }
  const body = {
    model: provider.model || 'claude-3-5-sonnet-latest',
    max_tokens: Number(provider.maxTokens || opts.maxTokens || 4096),
    messages: out,
  };
  if (systemParts.length) body.system = systemParts.join('\n\n');
  if (opts.temperature != null) body.temperature = Number(opts.temperature);
  else if (provider.temperature != null && provider.temperature !== '') body.temperature = Number(provider.temperature);
  if (opts.tools && opts.tools.length) {
    body.tools = opts.tools.map(t => ({
      name: t.function.name,
      description: t.function.description || '',
      input_schema: t.function.parameters || { type: 'object', properties: {} },
    }));
  }
  return body;
}

function anthropicResponseToResult(json) {
  const blocks = Array.isArray(json.content) ? json.content : [];
  let text = '';
  let reasoning = '';
  const toolCalls = [];
  for (const b of blocks) {
    if (b.type === 'text') text += b.text || '';
    else if (b.type === 'thinking') reasoning += b.thinking || '';
    else if (b.type === 'tool_use') {
      toolCalls.push({
        id: b.id || 'call_' + toolCalls.length,
        type: 'function',
        function: { name: b.name || '', arguments: JSON.stringify(b.input || {}) },
      });
    }
  }
  const usage = json.usage ? {
    prompt_tokens: json.usage.input_tokens || 0,
    completion_tokens: json.usage.output_tokens || 0,
    total_tokens: (json.usage.input_tokens || 0) + (json.usage.output_tokens || 0),
  } : null;
  return { content: text, reasoning, toolCalls, finishReason: json.stop_reason || null, usage };
}

async function anthropicChatOnce(provider, messages, opts = {}) {
  const body = toAnthropicPayload(provider, messages, opts);
  const res = await postJson(provider, anthropicEndpoint(provider), body, anthropicHeaders(provider), opts.signal);
  const text = await res.text();
  if (!res.ok) throw errorFrom(res.status, text);
  let json;
  try { json = JSON.parse(text); } catch { throw new ProviderError('Provider returned invalid JSON.', res.status, text); }
  const r = anthropicResponseToResult(json);
  return { text: r.content, reasoning: r.reasoning, raw: json, usage: r.usage };
}

async function anthropicStreamChat(provider, { messages, tools, temperature, maxTokens, signal, onEvent }) {
  const body = toAnthropicPayload(provider, messages, { tools, temperature, maxTokens });
  body.stream = true;
  const headers = anthropicHeaders(provider);
  headers.Accept = 'text/event-stream';
  const res = await postJson(provider, anthropicEndpoint(provider), body, headers, signal);
  if (!res.ok) { const t = await res.text(); throw errorFrom(res.status, t); }
  const ctype = (res.headers.get('content-type') || '').toLowerCase();
  if (ctype.includes('application/json') || !res.body) {
    const raw = await res.text();
    let json; try { json = JSON.parse(raw); } catch { throw new ProviderError('Provider returned invalid JSON.', res.status, raw); }
    const r = anthropicResponseToResult(json);
    if (r.content) onEvent({ type: 'token', text: r.content });
    if (r.reasoning) onEvent({ type: 'reason', text: r.reasoning });
    if (r.usage) onEvent({ type: 'usage', usage: r.usage });
    return r;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let content = '', reasoning = '';
  const toolAcc = new Map();
  let finishReason = null, usage = null;
  let sawAny = false;
  const handleData = (data) => {
    if (!data || data === '[DONE]') return;
    let ev;
    try { ev = JSON.parse(data); } catch { return; }
    sawAny = true;
    if (ev.type === 'error') throw new ProviderError('Provider error: ' + ((ev.error && ev.error.message) || JSON.stringify(ev.error)), res.status, data);
    if (ev.type === 'message_start' && ev.message && ev.message.usage) {
      usage = {
        prompt_tokens: ev.message.usage.input_tokens || 0,
        completion_tokens: ev.message.usage.output_tokens || 0,
        total_tokens: (ev.message.usage.input_tokens || 0) + (ev.message.usage.output_tokens || 0),
      };
    } else if (ev.type === 'content_block_start') {
      const cb = ev.content_block || {};
      if (cb.type === 'tool_use') {
        toolAcc.set(ev.index, { id: cb.id || 'call_' + ev.index, name: cb.name || '', args: '' });
      }
    } else if (ev.type === 'content_block_delta') {
      const d = ev.delta || {};
      if (d.type === 'text_delta' && d.text) { content += d.text; onEvent({ type: 'token', text: d.text }); }
      else if (d.type === 'thinking_delta' && d.thinking) { reasoning += d.thinking; onEvent({ type: 'reason', text: d.thinking }); }
      else if (d.type === 'input_json_delta' && d.partial_json != null) {
        const cur = toolAcc.get(ev.index);
        if (cur) cur.args += d.partial_json;
      }
    } else if (ev.type === 'message_delta') {
      if (ev.delta && ev.delta.stop_reason) finishReason = ev.delta.stop_reason;
      if (ev.usage) {
        usage = {
          prompt_tokens: ev.usage.input_tokens || (usage && usage.prompt_tokens) || 0,
          completion_tokens: ev.usage.output_tokens || (usage && usage.completion_tokens) || 0,
          total_tokens: (ev.usage.input_tokens || (usage && usage.prompt_tokens) || 0) + (ev.usage.output_tokens || (usage && usage.completion_tokens) || 0),
        };
        onEvent({ type: 'usage', usage });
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
    if (buffer.trim().startsWith('data:')) handleData(buffer.trim().slice(5).trim());
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw e instanceof ProviderError ? e : new ProviderError('Stream interrupted: ' + e.message);
  }
  if (!sawAny && !content && !toolAcc.size) throw new ProviderError('Provider returned an empty response.');
  const toolCalls = [...toolAcc.entries()].sort((a, b) => a[0] - b[0]).map(([i, tc]) => ({
    id: tc.id || 'call_' + i,
    type: 'function',
    function: { name: tc.name, arguments: tc.args || '{}' },
  }));
  return { content, reasoning, toolCalls, finishReason, usage };
}

async function chatOnce(provider, messages, opts = {}) {
  if (!provider || !provider.baseUrl) throw new ProviderError('No provider is selected or configured.', 0);
  if (provider.kind === 'anthropic') return anthropicChatOnce(provider, messages, opts);
  const body = {
    model: provider.model || 'gpt-4o-mini',
    messages: (messages || []).map(m => ({ role: m.role, content: contentText(m.content) })),
    stream: false,
  };
  if (opts.temperature != null) body.temperature = opts.temperature;
  if (opts.maxTokens) body.max_tokens = opts.maxTokens;
  const res = await postJson(provider, endpoint(provider), body, headersFor(provider), opts.signal);
  const text = await res.text();
  if (!res.ok) throw errorFrom(res.status, text);
  let json;
  try { json = JSON.parse(text); } catch { throw new ProviderError('Provider returned invalid JSON.', res.status, text); }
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
  if (!provider || !provider.baseUrl) throw new ProviderError('Base URL is not configured.');
  let base = trimBase(provider.baseUrl);
  if (!/^https?:\/\//i.test(base)) throw new ProviderError('Base URL must start with http:// or https://');
  let url;
  if (provider.kind === 'anthropic') {
    url = /\/v1$/i.test(base) ? base + '/models' : base + '/v1/models';
  } else if (/\/chat\/completions$/i.test(base)) {
    url = base.replace(/\/chat\/completions$/i, '/models');
  } else if (/\/v1$/i.test(base)) {
    url = base + '/models';
  } else {
    url = base + '/v1/models';
  }
  const headers = provider.kind === 'anthropic' ? anthropicHeaders(provider) : headersFor(provider);
  let res;
  try { res = await proxyFetch(url, { headers }); }
  catch (e) { throw new ProviderError('Could not reach provider: ' + e.message); }
  const text = await res.text();
  if (!res.ok) throw errorFrom(res.status, text);
  try {
    const j = JSON.parse(text);
    const arr = Array.isArray(j.data) ? j.data : (Array.isArray(j.models) ? j.models : []);
    return arr.map(m => typeof m === 'string' ? m : (m.id || m.name || '')).filter(Boolean).sort();
  } catch { throw new ProviderError('Could not parse the model list.'); }
}

async function streamChat(provider, { messages, tools, toolChoice, temperature, maxTokens, signal, onEvent }) {
  if (!provider || !provider.baseUrl) throw new ProviderError('No provider is selected or configured.', 0);
  const emit = typeof onEvent === 'function' ? onEvent : () => {};
  if (provider.kind === 'anthropic') {
    return anthropicStreamChat(provider, { messages, tools, temperature, maxTokens, signal, onEvent: emit });
  }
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

  const headers = headersFor(provider);
  headers.Accept = 'text/event-stream';
  headers['Cache-Control'] = 'no-cache';
  const res = await postJson(provider, endpoint(provider), body, headers, signal);
  if (!res.ok) { const text = await res.text(); throw errorFrom(res.status, text); }
  const ctype = (res.headers.get('content-type') || '').toLowerCase();

  if (ctype.includes('application/json') || !res.body) {
    const raw = await res.text();
    let json;
    try { json = JSON.parse(raw); } catch { throw new ProviderError('Provider returned invalid JSON.', res.status, raw); }
    if (json.error) throw new ProviderError('Provider error: ' + (json.error.message || JSON.stringify(json.error)), res.status, raw);
    const choice = (json.choices && json.choices[0]) || {};
    const msg = choice.message || {};
    const text = contentText(msg.content);
    if (text) emit({ type: 'token', text });
    const reasoning = msg.reasoning_content || msg.reasoning || '';
    if (reasoning) emit({ type: 'reason', text: reasoning });
    let toolCalls = [];
    if (Array.isArray(msg.tool_calls)) {
      toolCalls = msg.tool_calls.map((tc, i) => ({
        id: tc.id || 'call_' + i,
        type: 'function',
        function: {
          name: (tc.function && tc.function.name) || '',
          arguments: typeof (tc.function && tc.function.arguments) === 'string' ? tc.function.arguments : JSON.stringify((tc.function && tc.function.arguments) || {}),
        },
      }));
    }
    if (json.usage) emit({ type: 'usage', usage: json.usage });
    return { content: text, reasoning, toolCalls, finishReason: choice.finish_reason || null, usage: json.usage || null };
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
    if (json.error) throw new ProviderError('Provider error: ' + (json.error.message || JSON.stringify(json.error)), res.status, data);
    sawAny = true;
    if (json.usage) { usage = json.usage; emit({ type: 'usage', usage }); }
    const choice = json.choices && json.choices[0];
    if (!choice) return;
    const delta = choice.delta || choice.message || {};
    if (choice.finish_reason) finishReason = choice.finish_reason;
    const r = delta.reasoning_content ?? delta.reasoning;
    if (typeof r === 'string' && r) { reasoning += r; emit({ type: 'reason', text: r }); }
    let txt = '';
    if (typeof delta.content === 'string') txt = delta.content;
    else if (Array.isArray(delta.content)) txt = delta.content.map(p => p.text || '').join('');
    if (txt) { content += txt; emit({ type: 'token', text: txt }); }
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
    throw e instanceof ProviderError ? e : new ProviderError('Stream interrupted: ' + e.message);
  }

  if (!sawAny && !content && !toolAcc.size) {
    throw new ProviderError('Provider returned an empty response. Check the model name and Base URL.');
  }
  const toolCalls = [...toolAcc.entries()].sort((a, b) => a[0] - b[0]).map(([i, tc]) => ({
    id: tc.id || 'call_' + i,
    type: 'function',
    function: { name: tc.function.name, arguments: tc.function.arguments || '{}' },
  }));
  return { content, reasoning, toolCalls, finishReason, usage };
}

module.exports = {
  ProviderError, endpoint, anthropicEndpoint, headersFor, contentText,
  chatOnce, streamChat, testProvider, listModels,
};
