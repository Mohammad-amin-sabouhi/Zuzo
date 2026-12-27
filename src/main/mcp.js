'use strict';
/* Zuzo — MCP (Model Context Protocol) client: Streamable HTTP + stdio. */
const { spawn } = require('child_process');

function parseSseForId(text, id) {
  const events = String(text || '').split(/\r?\n\r?\n/);
  let fallback = null;
  for (const ev of events) {
    const data = ev.split(/\r?\n/).filter(l => /^data\s*:/i.test(l)).map(l => l.replace(/^data\s*:\s?/i, '')).join('\n').trim();
    if (!data || data === '[DONE]') continue;
    let parsed;
    try { parsed = JSON.parse(data); } catch { continue; }
    const items = Array.isArray(parsed) ? parsed : [parsed];
    for (const item of items) {
      if (item && item.id === id) return item;
      if (item && item.result && fallback == null) fallback = item;
    }
  }
  return fallback;
}

function formatToolResult(r) {
  const parts = [];
  if (r && Array.isArray(r.content)) {
    for (const c of r.content) {
      if (!c) continue;
      if (c.type === 'text') parts.push(String(c.text || ''));
      else if (c.type === 'image') parts.push('[image ' + (c.mimeType || 'image') + ']');
      else if (c.type === 'resource') parts.push(String((c.resource && (c.resource.text || c.resource.uri)) || '[resource]'));
      else if (c.type === 'resource_link') parts.push(String(c.uri || c.name || '[resource link]'));
      else parts.push(JSON.stringify(c));
    }
  }
  if (!parts.length && r && r.structuredContent) parts.push(JSON.stringify(r.structuredContent));
  let out = parts.join('\n').trim() || (r ? JSON.stringify(r) : '');
  if (r && r.isError) out = 'MCP tool error: ' + out;
  return out.slice(0, 20000);
}

class McpClient {
  constructor(config, opts = {}) {
    this.config = config || {};
    this.transport = this.config.transport === 'stdio' ? 'stdio' : 'http';
    this.fetchImpl = opts.fetch || globalThis.fetch;
    this.seq = 0;
    this.sessionId = '';
    this.protocolVersion = '';
    this.connected = false;
    this.connecting = null;
    this.tools = [];
    this.child = null;
    this.pending = new Map();
    this.stdoutBuf = '';
    this.stderrTail = '';
  }

  _headers(extra) {
    const h = Object.assign({ 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, this.config.headers || {}, extra || {});
    if (this.sessionId) h['Mcp-Session-Id'] = this.sessionId;
    if (this.protocolVersion) h['MCP-Protocol-Version'] = this.protocolVersion;
    return h;
  }

  async _httpRequest(method, params, opts = {}) {
    const id = ++this.seq;
    const body = { jsonrpc: '2.0', method, params: params || {} };
    if (!opts.notification) body.id = id;
    const ctrl = new AbortController();
    const timer = setTimeout(() => { try { ctrl.abort(); } catch {} }, opts.timeout || 30000);
    let res;
    try {
      res = await this.fetchImpl(this.config.url, { method: 'POST', headers: this._headers(), body: JSON.stringify(body), signal: ctrl.signal });
    } catch (e) {
      clearTimeout(timer);
      throw new Error('MCP connection failed: ' + (e && e.message ? e.message : String(e)));
    }
    const sid = res.headers && res.headers.get ? res.headers.get('mcp-session-id') : '';
    if (sid) this.sessionId = sid;
    if (res.status === 401 || res.status === 403) {
      let text = ''; try { text = await res.text(); } catch {}
      clearTimeout(timer);
      const isBox = /box\.simular\.ai/i.test(String(this.config.url || ''));
      const hint = isBox
        ? ' For box by Simular, create a personal key at https://box.simular.ai/access and set the header Authorization: Bearer <key>.'
        : ' Check the server URL and the Authorization header.';
      throw new Error('MCP server rejected the request (HTTP ' + res.status + ').' + hint);
    }
    if (!res.ok) {
      let text = ''; try { text = await res.text(); } catch {}
      clearTimeout(timer);
      throw new Error('MCP HTTP ' + res.status + ': ' + String(text || '').slice(0, 300));
    }
    if (opts.notification) { try { await res.text(); } catch {} clearTimeout(timer); return null; }
    const ct = String((res.headers && res.headers.get && res.headers.get('content-type')) || '').toLowerCase();
    let text = '';
    try { text = await res.text(); } finally { clearTimeout(timer); }
    let payload;
    if (ct.includes('text/event-stream')) payload = parseSseForId(text, id);
    else {
      try { payload = JSON.parse(text); } catch { throw new Error('MCP server returned invalid JSON: ' + text.slice(0, 200)); }
    }
    if (!payload) throw new Error('MCP server returned no response for ' + method);
    if (payload.error) throw new Error('MCP error: ' + (payload.error.message || JSON.stringify(payload.error)));
    return payload.result;
  }

  _startStdio() {
    return new Promise((resolve, reject) => {
      const cmd = String(this.config.command || '').trim();
      if (!cmd) { reject(new Error('MCP stdio command is empty.')); return; }
      const args = Array.isArray(this.config.args) ? this.config.args.map(String) : [];
      const env = Object.assign({}, process.env, this.config.env || {});
      let child;
      try {
        child = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'], env, windowsHide: true, shell: process.platform === 'win32' });
      } catch (e) { reject(new Error('Could not start MCP command: ' + (e.message || String(e)))); return; }
      this.child = child;
      let started = false;
      const failAll = (err) => {
        for (const [, p] of this.pending) { try { p.reject(err); } catch {} }
        this.pending.clear();
      };
      child.on('error', (e) => { const err = new Error('MCP command failed: ' + (e.message || String(e))); if (!started) reject(err); else failAll(err); });
      child.on('exit', (code) => { const err = new Error('MCP server exited' + (code == null ? '' : ' (code ' + code + ')') + (this.stderrTail ? ': ' + this.stderrTail.slice(-300) : '')); if (!started) reject(err); else failAll(err); this.connected = false; });
      child.stderr.on('data', (d) => { this.stderrTail = (this.stderrTail + String(d)).slice(-1200); });
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk) => {
        this.stdoutBuf += chunk;
        let nl;
        while ((nl = this.stdoutBuf.indexOf('\n')) >= 0) {
          const line = this.stdoutBuf.slice(0, nl).replace(/\r$/, '').trim();
          this.stdoutBuf = this.stdoutBuf.slice(nl + 1);
          if (!line) continue;
          let msg;
          try { msg = JSON.parse(line); } catch { continue; }
          if (msg && msg.id != null && this.pending.has(msg.id)) {
            const p = this.pending.get(msg.id); this.pending.delete(msg.id);
            if (msg.error) p.reject(new Error('MCP error: ' + (msg.error.message || JSON.stringify(msg.error))));
            else p.resolve(msg.result);
          }
        }
      });
      try { child.stdin.on('error', () => {}); } catch {}
      started = true;
      resolve();
    });
  }

  _stdioRequest(method, params, opts = {}) {
    return new Promise((resolve, reject) => {
      if (!this.child || this.child.exitCode !== null) { reject(new Error('MCP stdio process is not running.')); return; }
      const id = ++this.seq;
      const body = { jsonrpc: '2.0', method, params: params || {} };
      if (!opts.notification) body.id = id;
      if (!opts.notification) {
        const timer = setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('MCP request timed out: ' + method)); } }, opts.timeout || 30000);
        this.pending.set(id, {
          resolve: (v) => { clearTimeout(timer); resolve(v); },
          reject: (e) => { clearTimeout(timer); reject(e); },
        });
      }
      try { this.child.stdin.write(JSON.stringify(body) + '\n'); }
      catch (e) { if (!opts.notification) this.pending.delete(id); reject(new Error('Could not write to MCP process: ' + (e.message || String(e)))); return; }
      if (opts.notification) resolve(null);
    });
  }

  request(method, params, opts = {}) {
    return this.transport === 'stdio' ? this._stdioRequest(method, params, opts) : this._httpRequest(method, params, opts);
  }

  async _listTools() {
    const all = [];
    let cursor = '';
    for (let page = 0; page < 10; page++) {
      const r = await this.request('tools/list', cursor ? { cursor } : {});
      if (r && Array.isArray(r.tools)) all.push(...r.tools);
      if (!r || !r.nextCursor) break;
      cursor = r.nextCursor;
    }
    return all;
  }

  async connect() {
    if (this.connected) return this.tools;
    if (this.connecting) return this.connecting;
    this.connecting = (async () => {
      if (this.transport === 'stdio') await this._startStdio();
      const init = await this.request('initialize', {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'Zuzo', version: '1.3.3' },
      });
      this.protocolVersion = (init && init.protocolVersion) || '2025-03-26';
      await this.request('notifications/initialized', {}, { notification: true });
      const tools = await this._listTools();
      this.tools = tools;
      this.connected = true;
      return tools;
    })();
    try { return await this.connecting; }
    finally { this.connecting = null; }
  }

  async callTool(name, args) {
    await this.connect();
    const r = await this.request('tools/call', { name, arguments: args || {} }, { timeout: 120000 });
    return formatToolResult(r);
  }

  async close() {
    this.connected = false;
    for (const [, p] of this.pending) { try { p.reject(new Error('MCP client closed.')); } catch {} }
    this.pending.clear();
    const child = this.child;
    this.child = null;
    if (child && child.exitCode === null) {
      try { child.stdin.end(); } catch {}
      try { child.kill(); } catch {}
    }
  }
}

function sanitizeName(s) {
  return String(s || '').replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'server';
}

function createManager(servers, opts = {}) {
  const list = (servers || []).filter(s => s && s.enabled !== false && (s.transport === 'stdio' ? s.command : s.url));
  const clients = new Map();
  const toolMap = new Map();
  const errors = {};
  const getClient = (cfg) => {
    const key = cfg.id || cfg.name || cfg.url || cfg.command;
    if (!clients.has(key)) clients.set(key, new McpClient(cfg, opts));
    return clients.get(key);
  };
  async function schemas() {
    const out = [];
    for (const cfg of list) {
      try {
        const client = getClient(cfg);
        const tools = await client.connect();
        for (const t of tools) {
          const exposed = ('mcp__' + sanitizeName(cfg.id || cfg.name) + '__' + sanitizeName(t.name)).slice(0, 64);
          toolMap.set(exposed, { client, toolName: t.name, server: cfg });
          out.push({
            type: 'function',
            function: {
              name: exposed,
              description: ('[MCP ' + (cfg.name || cfg.id || 'server') + '] ' + (t.description || t.title || t.name || '')).slice(0, 1024),
              parameters: t.inputSchema && typeof t.inputSchema === 'object' ? t.inputSchema : { type: 'object', properties: {} },
            },
          });
        }
      } catch (e) { errors[cfg.id || cfg.name || 'mcp'] = e && e.message ? e.message : String(e); }
    }
    return out;
  }
  async function call(name, args) {
    const entry = toolMap.get(name);
    if (!entry) throw new Error('Unknown MCP tool: ' + name);
    return await entry.client.callTool(entry.toolName, args || {});
  }
  async function close() {
    for (const c of clients.values()) { try { await c.close(); } catch {} }
    clients.clear();
  }
  return { schemas, call, close, errors: () => Object.assign({}, errors), toolNames: () => [...toolMap.keys()] };
}

async function testServer(config, opts = {}) {
  const client = new McpClient(config, opts);
  try {
    const tools = await client.connect();
    return { ok: true, tools: tools.map(t => ({ name: t.name, description: t.description || t.title || '', inputSchema: t.inputSchema || null })) };
  } catch (e) {
    return { ok: false, error: e && e.message ? e.message : String(e) };
  } finally {
    try { await client.close(); } catch {}
  }
}

module.exports = { McpClient, createManager, testServer, formatToolResult, parseSseForId };
