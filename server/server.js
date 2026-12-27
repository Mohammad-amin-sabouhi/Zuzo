'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cfgmod = require('./config');
const sessions = require('./sessions');
const providers = require('./providers');
const localmodels = require('./localmodels');
const { runAgent } = require('./agent');
const { TelegramBot, validateToken, detectUserFromToken } = require('./telegram');
const { CronScheduler } = require('./cron');
const { CLI_COMMANDS, AGENT_COMMANDS, getHelpText } = require('./commands');
const log = require('./logger');
const network = require('./network');
const { proxyFetch } = require('./http');
const mcpmod = require('./mcp');

const DASHBOARD_FILE = path.join(__dirname, 'dashboard.html');

function jsonSafe(obj) {
  try { return JSON.stringify(obj); } catch { return JSON.stringify({ error: 'serialization failed' }); }
}

function timingSafeEqualStr(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  if (ba.length !== bb.length) return false;
  try { return crypto.timingSafeEqual(ba, bb); } catch { return false; }
}

class ZuzoServer {
  constructor(opts = {}) {
    this.opts = opts;
    this.httpServer = null;
    this.startedAt = 0;
    this.bot = null;
    this.cron = null;
    this.activeRuns = new Map();
    this.pendingApprovals = new Map();
    this.approvalSeq = 0;
    this.runSeq = 0;
    this.stopping = false;
  }

  async start() {
    cfgmod.ensureDirs();
    const cfg = cfgmod.loadConfig();
    let host = this.opts.host || cfg.host || '0.0.0.0';
    if (host === 'auto') host = '0.0.0.0';
    let port = Number(this.opts.port || cfg.port || 8787);
    const token = cfgmod.getServerToken();
    this.bot = new TelegramBot({ token: cfgmod.getTelegramToken() });
    this.cron = new CronScheduler({ getBot: () => this.bot });
    if (cfg.telegram.enabled && this.bot.token) {
      try { await this.bot.start(); }
      catch (e) { log.warn('Telegram bot failed to start: ' + (e.message || String(e))); }
    }
    this.cron.start();
    this.httpServer = http.createServer((req, res) => {
      this.handle(req, res).catch(e => {
        log.error('HTTP handler error', e.stack || e.message || String(e));
        if (!res.headersSent) this.sendJson(res, 500, { ok: false, error: e.message || String(e) });
        else { try { res.end(); } catch {} }
      });
    });
    const listen = (p) => new Promise((resolve, reject) => {
      const onError = (e) => { this.httpServer.removeListener('listening', onListening); reject(e); };
      const onListening = () => { this.httpServer.removeListener('error', onError); resolve(); };
      this.httpServer.once('error', onError);
      this.httpServer.once('listening', onListening);
      this.httpServer.listen(p, host);
    });
    try {
      await listen(port);
    } catch (e) {
      if (e && e.code === 'EADDRINUSE' && this.opts.autoPort !== false) {
        const nextPort = await network.findAvailablePort(port + 1, host, 12);
        log.warn(`Port ${port} is busy; trying ${nextPort} instead.`);
        port = nextPort;
        await listen(port);
      } else throw e;
    }
    this.startedAt = Date.now();
    const localHost = (host === '0.0.0.0' || host === '::' || host === 'auto') ? '127.0.0.1' : host;
    const localUrl = `http://${localHost}:${port}`;
    try {
      this.network = await network.detectNetwork({ port, host, publicUrl: cfg.network && cfg.network.publicUrl, timeoutMs: this.opts.networkTimeout || 1800 });
    } catch (e) {
      log.warn('Network detection failed: ' + (e.message || String(e)));
      this.network = { hostname: '', port, bindHost: host, exposed: host !== '127.0.0.1' && host !== 'localhost', localIps: [], publicIps: [], openIps: [], proxy: { active: false }, localProxies: [], localUrl, lanUrls: [], publicUrls: [], publicUrl: localUrl, recommendedUrl: localUrl };
    }
    try {
      const localPair = cfgmod.getOrCreateLocalPairingToken();
      this.desktopToken = localPair.token;
      cfgmod.writeDesktopConnectFile(localUrl, localPair.token, cfg.serverName);
      const remotePair = this.network.exposed ? cfgmod.getOrCreatePairingToken('Desktop') : localPair;
      this.connectCode = cfgmod.makeConnectCode(this.network.recommendedUrl, remotePair.token, cfg.serverName);
    } catch (e) { log.warn('Could not write desktop connection file: ' + (e.message || String(e))); }
    log.info(`Zuzo Server listening on http://${host}:${port}`);
    if (this.network && this.network.publicIps && this.network.publicIps.length) log.info('Detected public IP: ' + this.network.publicIps.join(', '));
    if (this.network && this.network.proxy && this.network.proxy.active) log.info('Proxy detected: ' + (this.network.proxy.https || this.network.proxy.http || this.network.proxy.all));
    if (host !== '127.0.0.1' && host !== 'localhost') log.warn('Server is listening on a non-loopback address. Keep the API token private.');
    return { host, port, token, url: localUrl, publicUrl: this.network.recommendedUrl, network: this.network, connectCode: this.connectCode || '' };
  }

  async stop() {
    if (this.stopping) return;
    this.stopping = true;
    for (const [, run] of this.activeRuns) { try { run.controller.abort(); } catch {} }
    this.activeRuns.clear();
    for (const [, ap] of this.pendingApprovals) { try { ap.resolve(false); } catch {} }
    this.pendingApprovals.clear();
    if (this.cron) this.cron.stop();
    if (this.bot) { try { await this.bot.stop(); } catch {} }
    if (this.desktopToken) { try { cfgmod.removeDesktopConnectFile(this.desktopToken); } catch {} this.desktopToken = null; }
    if (this.httpServer) {
      await new Promise(resolve => {
        try { this.httpServer.close(() => resolve()); } catch { resolve(); }
        setTimeout(resolve, 1500);
      });
    }
    this.httpServer = null;
    this.stopping = false;
  }

  sendJson(res, status, obj) {
    if (res.writableEnded) return;
    const body = jsonSafe(obj);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Zuzo-Token',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    });
    res.end(body);
  }

  sendHtml(res, html) {
    if (res.writableEnded) return;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(html);
  }

  readBody(req, maxBytes = 16 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', c => {
        size += c.length;
        if (size > maxBytes) { reject(new Error('Request body too large.')); try { req.destroy(); } catch {} return; }
        chunks.push(c);
      });
      req.on('end', () => {
        if (!chunks.length) { resolve({}); return; }
        const text = Buffer.concat(chunks).toString('utf8');
        try { resolve(text ? JSON.parse(text) : {}); }
        catch { reject(new Error('Invalid JSON body.')); }
      });
      req.on('error', reject);
    });
  }

  authToken(req, url) {
    if (process.env.ZUZO_SERVER_NO_AUTH === '1') return true;
    const expected = cfgmod.getServerToken();
    const h = req.headers || {};
    let got = '';
    const auth = String(h.authorization || '');
    if (/^Bearer\s+/i.test(auth)) got = auth.replace(/^Bearer\s+/i, '').trim();
    if (!got && h['x-zuzo-token']) got = String(h['x-zuzo-token']).trim();
    if (!got && url && url.searchParams.get('token')) got = String(url.searchParams.get('token')).trim();
    return !!got && cfgmod.verifyServerToken(got);
  }

  publicBaseUrl(req) {
    const h = req.headers || {};
    const proto = String(h['x-forwarded-proto'] || '').split(',')[0].trim() || 'http';
    const fwdHost = String(h['x-forwarded-host'] || '').split(',')[0].trim();
    if (fwdHost) return `${proto}://${fwdHost}`.replace(/\/+$/, '');
    const reqHost = String(h.host || '').split(',')[0].trim();
    if (reqHost) {
      let hostname = reqHost;
      try { hostname = new URL('http://' + reqHost).hostname; } catch {}
      const loopback = ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(hostname);
      if (loopback && this.network && this.network.exposed && this.network.publicUrl) return String(this.network.publicUrl).replace(/\/+$/, '');
      return `${proto}://${reqHost}`.replace(/\/+$/, '');
    }
    if (this.network && this.network.recommendedUrl) return String(this.network.recommendedUrl).replace(/\/+$/, '');
    const addr = this.httpServer && this.httpServer.address();
    const hostname = addr && addr.address && addr.address !== '0.0.0.0' && addr.address !== '::' ? addr.address : '127.0.0.1';
    return `http://${hostname}:${(addr && addr.port) || 8787}`;
  }

  sseStart(res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'Access-Control-Allow-Origin': '*',
    });
    try { res.write(': connected\n\n'); } catch {}
  }

  sseSend(res, event) {
    if (res.writableEnded) return;
    try { res.write('data: ' + jsonSafe(event) + '\n\n'); } catch {}
  }

  sseEnd(res) {
    if (res.writableEnded) return;
    try { res.end(); } catch {}
  }

  async handle(req, res) {
    const url = new URL(req.url || '/', 'http://localhost');
    const pathname = decodeURIComponent(url.pathname || '/');
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Zuzo-Token',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      });
      res.end();
      return;
    }
    if (pathname === '/' || pathname === '/dashboard' || pathname === '/index.html') {
      let html = '<!doctype html><meta charset="utf-8"><title>Zuzo Server</title><body style="font-family:system-ui;background:#0b0c10;color:#eee;padding:40px"><h1>Zuzo Server</h1><p>Dashboard file is missing. Use the API at <code>/api/health</code>.</p></body>';
      try { html = fs.readFileSync(DASHBOARD_FILE, 'utf8'); } catch {}
      this.sendHtml(res, html);
      return;
    }
    if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    if (pathname === '/api/health' && method === 'GET') {
      this.sendJson(res, 200, {
        ok: true, name: 'Zuzo Server', version: cfgmod.VERSION,
        uptime: Math.floor((Date.now() - (this.startedAt || Date.now())) / 1000),
        authRequired: process.env.ZUZO_SERVER_NO_AUTH !== '1',
      });
      return;
    }
    if (pathname.startsWith('/api/') && !this.authToken(req, url)) {
      this.sendJson(res, 401, { ok: false, error: 'Unauthorized. Provide the server token as Authorization: Bearer <token>.' });
      return;
    }
    try {
      await this.route(req, res, method, pathname, url);
    } catch (e) {
      log.error(`API ${method} ${pathname} failed`, e.message || String(e));
      if (!res.headersSent) this.sendJson(res, 400, { ok: false, error: e.message || String(e) });
      else this.sseEnd(res);
    }
  }

  async route(req, res, method, pathname, url) {
    const cfg = cfgmod.loadConfig();

    if (pathname === '/api/auth/check' && method === 'GET') {
      this.sendJson(res, 200, { ok: true, name: cfg.serverName, version: cfgmod.VERSION });
      return;
    }

    if (pathname === '/api/status' && method === 'GET') {
      const local = await localmodels.detect({ ollamaUrl: cfg.local.ollamaUrl, lmStudioUrl: cfg.local.lmStudioUrl }).catch(() => ({ providers: [] }));
      this.sendJson(res, 200, {
        ok: true,
        name: cfg.serverName,
        version: cfgmod.VERSION,
        uptime: Math.floor((Date.now() - (this.startedAt || Date.now())) / 1000),
        host: (this.httpServer && this.httpServer.address() && this.httpServer.address().address) || cfg.host,
        port: (this.httpServer && this.httpServer.address() && this.httpServer.address().port) || cfg.port,
        defaultProvider: cfg.defaultProvider,
        defaultModel: cfg.defaultModel,
        workspace: cfg.workspace,
        providers: cfg.providers.map(p => cfgmod.redactProvider(p)),
        localModels: local.providers.map(p => ({ id: p.id, name: p.name, running: p.running, version: p.version || '', models: p.models.map(m => m.id) })),
        telegram: this.bot ? this.bot.status() : { running: false },
        stats: sessions.stats(),
        agent: cfg.agent,
        mcpServers: (cfg.mcpServers || []).map(s => cfgmod.redactMcpServer(s)),
        dataDir: cfgmod.HOME,
        activeRuns: this.activeRuns.size,
        pendingApprovals: this.pendingApprovals.size,
        network: this.network ? {
          hostname: this.network.hostname, bindHost: this.network.bindHost, exposed: this.network.exposed,
          localIps: this.network.localIps, publicIps: this.network.publicIps, openIps: this.network.openIps,
          proxy: this.network.proxy, localProxies: this.network.localProxies,
          localUrl: this.network.localUrl, lanUrls: this.network.lanUrls, publicUrls: this.network.publicUrls,
          publicUrl: this.network.publicUrl, recommendedUrl: this.network.recommendedUrl,
        } : null,
        connectCode: this.connectCode || '',
      });
      return;
    }

    if (pathname === '/api/network' && method === 'GET') {
      this.sendJson(res, 200, { ok: true, network: this.network || null, connectCode: this.connectCode || '' });
      return;
    }
    if (pathname === '/api/pairing' && method === 'GET') {
      this.sendJson(res, 200, { ok: true, tokens: cfgmod.listPairingTokens() });
      return;
    }
    if (pathname === '/api/pairing' && method === 'POST') {
      const body = await this.readBody(req);
      const label = String(body.label || 'Windows desktop').trim() || 'Windows desktop';
      const item = cfgmod.createPairingToken(label);
      const url = this.publicBaseUrl(req);
      const code = cfgmod.makeConnectCode(url, item.token, cfg.serverName);
      this.sendJson(res, 200, { ok: true, id: item.id, label: item.label, token: item.token, code, url, createdAt: item.createdAt, expiresAt: item.expiresAt });
      return;
    }
    if (pathname === '/api/pairing/revoke-all' && method === 'POST') {
      const n = cfgmod.revokeAllPairingTokens();
      this.sendJson(res, 200, { ok: true, revoked: n });
      return;
    }
    if (pathname.startsWith('/api/pairing/') && method === 'DELETE') {
      const id = pathname.slice('/api/pairing/'.length);
      const revoked = cfgmod.revokePairingToken(id);
      this.sendJson(res, 200, { ok: true, revoked });
      return;
    }
    if (pathname === '/api/commands' && method === 'GET') {
      this.sendJson(res, 200, { ok: true, cli: CLI_COMMANDS, agent: AGENT_COMMANDS, help: getHelpText() });
      return;
    }

    if (pathname === '/api/logs' && method === 'GET') {
      const n = Math.max(1, Math.min(600, Number(url.searchParams.get('lines')) || 200));
      this.sendJson(res, 200, { ok: true, logs: log.recent(n) });
      return;
    }

    if (pathname === '/api/providers' && method === 'GET') {
      this.sendJson(res, 200, {
        ok: true,
        providers: cfg.providers.map(p => cfgmod.redactProvider(p)),
        presets: cfgmod.PROVIDER_PRESETS,
        defaultProvider: cfg.defaultProvider,
        defaultModel: cfg.defaultModel,
      });
      return;
    }
    if (pathname === '/api/providers' && method === 'POST') {
      const body = await this.readBody(req);
      const p = cfgmod.upsertProvider(body);
      this.sendJson(res, 200, { ok: true, provider: p });
      return;
    }
    if (pathname === '/api/default' && method === 'POST') {
      const body = await this.readBody(req);
      const r = cfgmod.setDefault(body.provider, body.model);
      this.sendJson(res, 200, { ok: true, ...r });
      return;
    }
    let m = /^\/api\/providers\/([^/]+)\/test$/.exec(pathname);
    if (m && method === 'POST') {
      const p = cfgmod.resolveProvider(m[1]);
      const r = await providers.testProvider(p);
      this.sendJson(res, 200, { ok: r.ok, ...r });
      return;
    }
    m = /^\/api\/providers\/([^/]+)\/models$/.exec(pathname);
    if (m && method === 'GET') {
      const p = cfgmod.resolveProvider(m[1]);
      const models = await providers.listModels(p);
      this.sendJson(res, 200, { ok: true, models });
      return;
    }
    m = /^\/api\/providers\/([^/]+)$/.exec(pathname);
    if (m && method === 'DELETE') {
      cfgmod.removeProvider(m[1]);
      this.sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/local/status' && method === 'GET') {
      const r = await localmodels.detect({ ollamaUrl: cfg.local.ollamaUrl, lmStudioUrl: cfg.local.lmStudioUrl });
      this.sendJson(res, 200, r);
      return;
    }
    if (pathname === '/api/local/pull' && method === 'POST') {
      const body = await this.readBody(req);
      const model = String(body.model || '').trim();
      if (!model) { this.sendJson(res, 400, { ok: false, error: 'Model name is required.' }); return; }
      const wait = body.wait === true || url.searchParams.get('wait') === '1';
      const endpoint = body.endpoint || cfg.local.ollamaUrl;
      if (wait) {
        const r = await localmodels.pullOllamaModel(model, { endpoint });
        this.sendJson(res, 200, r);
        return;
      }
      this.sseStart(res);
      const ctrl = new AbortController();
      res.on('close', () => { if (!res.writableEnded) ctrl.abort(); });
      try {
        this.sseSend(res, { type: 'start', model });
        const r = await localmodels.pullOllamaModel(model, {
          endpoint,
          signal: ctrl.signal,
          onProgress: (p) => this.sseSend(res, { type: 'progress', ...p }),
        });
        this.sseSend(res, { type: 'done', ...r });
      } catch (e) {
        this.sseSend(res, { type: 'error', error: e.name === 'AbortError' ? 'Cancelled.' : (e.message || String(e)) });
      }
      this.sseEnd(res);
      return;
    }
    m = /^\/api\/local\/models\/(.+)$/.exec(pathname);
    if (m && method === 'DELETE') {
      const r = await localmodels.deleteOllamaModel(m[1], { endpoint: cfg.local.ollamaUrl });
      this.sendJson(res, 200, r);
      return;
    }
    if (pathname === '/api/hardware' && method === 'GET') {
      const r = await localmodels.getHardware();
      this.sendJson(res, 200, r);
      return;
    }

    if (pathname === '/api/sessions' && method === 'GET') {
      this.sendJson(res, 200, { ok: true, sessions: sessions.listSessions() });
      return;
    }
    if (pathname === '/api/sessions' && method === 'POST') {
      const body = await this.readBody(req);
      const s = sessions.createSession({
        title: body.title, platform: body.platform || 'api', userId: body.userId, chatId: body.chatId,
        provider: body.provider, model: body.model, workspace: body.workspace,
      });
      this.sendJson(res, 200, { ok: true, session: s });
      return;
    }
    m = /^\/api\/sessions\/([^/]+)\/clear$/.exec(pathname);
    if (m && method === 'POST') {
      const s = sessions.clearSession(m[1]);
      this.sendJson(res, 200, { ok: true, session: s });
      return;
    }
    m = /^\/api\/sessions\/([^/]+)$/.exec(pathname);
    if (m && method === 'GET') {
      const s = sessions.getSession(m[1]);
      if (!s) { this.sendJson(res, 404, { ok: false, error: 'Session not found.' }); return; }
      this.sendJson(res, 200, { ok: true, session: s });
      return;
    }
    if (m && method === 'DELETE') {
      sessions.deleteSession(m[1]);
      this.sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/chat' && method === 'POST') {
      const body = await this.readBody(req);
      const wantsStream = body.stream === true || String(req.headers.accept || '').includes('text/event-stream');
      await this.handleChat(req, res, body, wantsStream);
      return;
    }
    if (pathname === '/api/chat/stop' && method === 'POST') {
      const body = await this.readBody(req);
      let stopped = 0;
      for (const [runId, run] of this.activeRuns) {
        if ((body.runId && body.runId === runId) || (body.sessionId && body.sessionId === run.sessionId)) {
          try { run.controller.abort(); } catch {}
          stopped++;
        }
      }
      this.sendJson(res, 200, { ok: true, stopped });
      return;
    }
    if (pathname === '/api/approvals' && method === 'GET') {
      const list = [...this.pendingApprovals.entries()].map(([id, a]) => ({ id, ...a.info, createdAt: a.createdAt }));
      this.sendJson(res, 200, { ok: true, approvals: list });
      return;
    }
    m = /^\/api\/approvals\/([^/]+)$/.exec(pathname);
    if (m && method === 'POST') {
      const body = await this.readBody(req);
      const ap = this.pendingApprovals.get(m[1]);
      if (!ap) { this.sendJson(res, 404, { ok: false, error: 'Approval request not found.' }); return; }
      this.pendingApprovals.delete(m[1]);
      try { ap.resolve(body.approve === true || body.ok === true); } catch {}
      this.sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/memory' && method === 'GET') {
      this.sendJson(res, 200, { ok: true, memory: sessions.readAllMemory() });
      return;
    }
    if (pathname === '/api/memory' && method === 'POST') {
      const body = await this.readBody(req);
      if (body.append) { sessions.appendMemory(body.append); this.sendJson(res, 200, { ok: true }); return; }
      sessions.writeMemory(body.name, body.content);
      this.sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/skills' && method === 'GET') {
      this.sendJson(res, 200, { ok: true, skills: sessions.listSkills() });
      return;
    }
    if (pathname === '/api/skills' && method === 'POST') {
      const body = await this.readBody(req);
      const skill = sessions.saveSkill(body);
      this.sendJson(res, 200, { ok: true, skill });
      return;
    }
    m = /^\/api\/skills\/([^/]+)$/.exec(pathname);
    if (m && method === 'DELETE') {
      sessions.deleteSkill(m[1]);
      this.sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/mcp' && method === 'GET') {
      this.sendJson(res, 200, { ok: true, servers: (cfg.mcpServers || []).map(s => cfgmod.redactMcpServer(s)) });
      return;
    }
    if (pathname === '/api/mcp' && method === 'POST') {
      const body = await this.readBody(req);
      const server = cfgmod.upsertMcpServer(body);
      this.sendJson(res, 200, { ok: true, server });
      return;
    }
    if (pathname === '/api/mcp/test' && method === 'POST') {
      const body = await this.readBody(req);
      let cfgIn = body;
      if (body.id) {
        const existing = (cfg.mcpServers || []).find(s => s.id === String(body.id).trim().toLowerCase());
        if (existing) cfgIn = Object.assign({}, existing, body);
      }
      let normalized;
      try { normalized = cfgmod.normalizeMcpServer(cfgIn); }
      catch (e) { this.sendJson(res, 200, { ok: false, error: e.message || String(e) }); return; }
      const result = await mcpmod.testServer(normalized, { fetch: proxyFetch });
      this.sendJson(res, 200, result);
      return;
    }
    if (pathname === '/api/mcp/tools' && method === 'POST') {
      const body = await this.readBody(req);
      let cfgIn = body;
      if (body.id) {
        const existing = (cfg.mcpServers || []).find(s => s.id === String(body.id).trim().toLowerCase());
        if (existing) cfgIn = Object.assign({}, existing, body);
      }
      let normalized;
      try { normalized = cfgmod.normalizeMcpServer(cfgIn); }
      catch (e) { this.sendJson(res, 200, { ok: false, error: e.message || String(e) }); return; }
      const result = await mcpmod.testServer(normalized, { fetch: proxyFetch });
      this.sendJson(res, 200, result);
      return;
    }
    m = /^\/api\/mcp\/([^/]+)$/.exec(pathname);
    if (m && method === 'DELETE') {
      const removed = cfgmod.removeMcpServer(decodeURIComponent(m[1]));
      this.sendJson(res, 200, { ok: true, removed });
      return;
    }

    if (pathname === '/api/cron' && method === 'GET') {
      this.sendJson(res, 200, { ok: true, cron: sessions.listCron() });
      return;
    }
    if (pathname === '/api/cron' && method === 'POST') {
      const body = await this.readBody(req);
      const job = sessions.saveCron(body);
      this.sendJson(res, 200, { ok: true, job });
      return;
    }
    m = /^\/api\/cron\/([^/]+)\/run$/.exec(pathname);
    if (m && method === 'POST') {
      const job = sessions.listCron().find(c => c.id === m[1]);
      if (!job) { this.sendJson(res, 404, { ok: false, error: 'Cron job not found.' }); return; }
      const r = await this.cron.runJob(job);
      this.sendJson(res, 200, { ok: true, ...r });
      return;
    }
    m = /^\/api\/cron\/([^/]+)$/.exec(pathname);
    if (m && method === 'DELETE') {
      sessions.deleteCron(m[1]);
      this.sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/telegram/status' && method === 'GET') {
      this.sendJson(res, 200, { ok: true, ...(this.bot ? this.bot.status() : { running: false }) });
      return;
    }
    if (pathname === '/api/telegram/test' && method === 'POST') {
      const body = await this.readBody(req);
      const token = body.token || cfgmod.getTelegramToken();
      const v = await validateToken(token);
      if (!v.ok) { this.sendJson(res, 200, { ok: false, error: v.error }); return; }
      let sent = false;
      if (body.chatId) {
        try { await this.bot.sendMessage(body.chatId, body.text || 'Zuzo Server test message ✅'); sent = true; } catch (e) { this.sendJson(res, 200, { ok: false, error: e.message || String(e), bot: v.bot }); return; }
      }
      this.sendJson(res, 200, { ok: true, bot: v.bot, sent });
      return;
    }
    if (pathname === '/api/telegram/detect' && method === 'POST') {
      const body = await this.readBody(req);
      const token = body.token || cfgmod.getTelegramToken();
      const v = await validateToken(token);
      if (!v.ok) { this.sendJson(res, 200, { ok: false, error: v.error }); return; }
      const r = await detectUserFromToken(token, { timeoutMs: body.timeoutMs || 30000 });
      if (r.ok && body.save) {
        const c = cfgmod.loadConfig();
        c.telegram.allowedUsers = Array.from(new Set([...(c.telegram.allowedUsers || []).map(String), String(r.userId)]));
        cfgmod.saveConfig(c);
      }
      this.sendJson(res, 200, r);
      return;
    }
    if (pathname === '/api/telegram/setup' && method === 'POST') {
      const body = await this.readBody(req);
      const token = String(body.token || cfgmod.getTelegramToken() || '').trim();
      if (!token) { this.sendJson(res, 400, { ok: false, error: 'Bot token is required.' }); return; }
      const v = await validateToken(token);
      if (!v.ok) { this.sendJson(res, 200, { ok: false, error: v.error }); return; }
      cfgmod.setTelegramToken(token);
      const c = cfgmod.loadConfig();
      if (Array.isArray(body.allowedUsers)) c.telegram.allowedUsers = body.allowedUsers.map(String).filter(Boolean);
      if (Array.isArray(body.allowedChats)) c.telegram.allowedChats = body.allowedChats.map(String).filter(Boolean);
      if (body.enabled !== undefined) c.telegram.enabled = !!body.enabled;
      cfgmod.saveConfig(c);
      if (this.bot) { this.bot.token = token; }
      if (body.start) {
        if (this.bot && this.bot.running) await this.bot.stop();
        try { await this.bot.start(); c.telegram.enabled = true; cfgmod.saveConfig(c); }
        catch (e) { this.sendJson(res, 200, { ok: false, error: e.message || String(e), bot: v.bot }); return; }
      }
      this.sendJson(res, 200, { ok: true, bot: v.bot, status: this.bot ? this.bot.status() : null });
      return;
    }
    if (pathname === '/api/telegram/start' && method === 'POST') {
      const token = cfgmod.getTelegramToken();
      if (!token) { this.sendJson(res, 400, { ok: false, error: 'Telegram token is not configured. Run the setup wizard first.' }); return; }
      if (!this.bot) this.bot = new TelegramBot({ token });
      this.bot.token = token;
      try { await this.bot.start(); }
      catch (e) { this.sendJson(res, 200, { ok: false, error: e.message || String(e) }); return; }
      const c = cfgmod.loadConfig(); c.telegram.enabled = true; cfgmod.saveConfig(c);
      this.sendJson(res, 200, { ok: true, status: this.bot.status() });
      return;
    }
    if (pathname === '/api/telegram/stop' && method === 'POST') {
      if (this.bot) await this.bot.stop();
      const c = cfgmod.loadConfig(); c.telegram.enabled = false; cfgmod.saveConfig(c);
      this.sendJson(res, 200, { ok: true, status: this.bot ? this.bot.status() : { running: false } });
      return;
    }

    if (pathname === '/api/shutdown' && method === 'POST') {
      this.sendJson(res, 200, { ok: true, message: 'Shutting down…' });
      setTimeout(() => { this.stop().finally(() => { if (this.opts.exitOnShutdown) process.exit(0); }); }, 150);
      return;
    }

    this.sendJson(res, 404, { ok: false, error: 'Not found: ' + method + ' ' + pathname });
  }

  async handleChat(req, res, body, stream) {
    const cfg = cfgmod.loadConfig();
    const runId = 'run_' + (++this.runSeq) + '_' + Date.now().toString(36);
    let session = null;
    if (body.sessionId) {
      session = sessions.getSession(body.sessionId);
      if (!session) {
        if (stream) { this.sseStart(res); this.sseSend(res, { type: 'error', runId, error: 'Session not found.' }); this.sseEnd(res); }
        else this.sendJson(res, 404, { ok: false, error: 'Session not found.' });
        return;
      }
    }
    let provider;
    try {
      const pid = body.provider || (session && session.provider) || cfg.defaultProvider;
      let mid = body.model || '';
      if (!mid) {
        if (session && session.model && (!body.provider || body.provider === session.provider)) mid = session.model;
        else if (!body.provider) mid = cfg.defaultModel;
      }
      provider = cfgmod.resolveProvider(pid, mid);
    } catch (e) {
      if (stream) { this.sseStart(res); this.sseSend(res, { type: 'error', runId, error: e.message }); this.sseEnd(res); }
      else this.sendJson(res, 400, { ok: false, error: e.message });
      return;
    }
    if (!session && body.save !== false) {
      session = sessions.createSession({
        title: body.title || 'API chat', platform: body.platform || 'api',
        provider: provider.id, model: provider.model,
        workspace: body.workspace || cfg.workspace,
      });
    }
    const incoming = Array.isArray(body.messages) ? body.messages : [];
    let messages = incoming;
    if (session) {
      if (incoming.length) {
        const last = incoming[incoming.length - 1];
        if (last && last.role === 'user') {
          session = sessions.appendMessage(session.id, { role: 'user', content: last.content });
          messages = session.messages.map(m => ({ role: m.role, content: m.content }));
        } else {
          messages = session.messages.map(m => ({ role: m.role, content: m.content }));
        }
      } else {
        messages = session.messages.map(m => ({ role: m.role, content: m.content }));
      }
    }
    if (!messages.length) {
      if (stream) { this.sseStart(res); this.sseSend(res, { type: 'error', runId, error: 'No messages provided.' }); this.sseEnd(res); }
      else this.sendJson(res, 400, { ok: false, error: 'No messages provided.' });
      return;
    }
    let fallbackProvider = null;
    if (cfg.agent.fallbackProvider) {
      try {
        const fb = cfgmod.resolveProvider(cfg.agent.fallbackProvider);
        if (fb.id !== provider.id) fallbackProvider = fb;
      } catch {}
    }
    const workspace = body.workspace || (session && session.workspace) || cfg.workspace;
    try { fs.mkdirSync(workspace, { recursive: true }); } catch {}
    const agentSettings = {
      ...cfg.agent,
      ...(body.agentSettings && typeof body.agentSettings === 'object' ? body.agentSettings : {}),
      autoApproveCommands: body.autoApproveCommands !== undefined ? !!body.autoApproveCommands : (body.autoApprove !== undefined ? !!body.autoApprove : !!cfg.agent.autoApproveCommands),
    };
    const controller = new AbortController();
    this.activeRuns.set(runId, { controller, sessionId: session && session.id, startedAt: Date.now() });
    const events = [];
    let sseClosed = false;
    if (stream) {
      this.sseStart(res);
      res.on('close', () => { if (!res.writableEnded) { sseClosed = true; try { controller.abort(); } catch {} } });
      this.sseSend(res, { type: 'start', runId, sessionId: session && session.id, provider: provider.id, model: provider.model });
    }
    const heartbeat = stream ? setInterval(() => { if (!sseClosed) { try { res.write(': ping\n\n'); } catch {} } }, 15000) : null;
    const send = (ev) => {
      const payload = { ...ev, runId, sessionId: session && session.id };
      if (stream) { if (!sseClosed) this.sseSend(res, payload); }
      else events.push(payload);
    };
    const requestApproval = (info) => new Promise((resolve) => {
      const approvalId = 'ap_' + (++this.approvalSeq) + '_' + crypto.randomBytes(2).toString('hex');
      const timer = setTimeout(() => {
        if (this.pendingApprovals.has(approvalId)) {
          this.pendingApprovals.delete(approvalId);
          resolve(false);
          send({ type: 'notice', text: 'Approval request timed out and was denied.' });
        }
      }, 180000);
      this.pendingApprovals.set(approvalId, {
        resolve: (ok) => { clearTimeout(timer); resolve(!!ok); },
        runId, sessionId: session && session.id, info, createdAt: Date.now(),
      });
      send({ type: 'approval', approvalId, ...info });
    });
    let result = null;
    let error = null;
    try {
      const memories = sessions.readAllMemory();
      const skills = sessions.listSkills();
      result = await runAgent({
        provider,
        fallbackProvider,
        messages,
        workspace,
        config: {
          mode: body.mode || agentSettings.mode,
          memories,
          skills,
          mcpServers: cfg.mcpServers || [],
          systemPrompt: body.systemPrompt || '',
          platform: body.platform || 'api',
          agentSettings,
        },
        send,
        requestApproval,
        memory: { append: (fact) => sessions.appendMemory(fact) },
        signal: controller.signal,
      });
      if (session) {
        sessions.appendMessage(session.id, {
          role: 'assistant', content: result.text || '', reasoning: result.reasoning,
          usage: result.usage,
        });
      }
      send({ type: 'done', ...result });
    } catch (e) {
      if (e && e.name === 'AbortError') {
        result = { stopped: true, text: '', reasoning: '', steps: 0, usage: null };
        if (session) sessions.appendMessage(session.id, { role: 'assistant', content: 'Stopped.', stopped: true });
        send({ type: 'stopped', runId, sessionId: session && session.id });
      } else {
        error = e.message || String(e);
        log.error('Chat run failed', error);
        if (session) sessions.appendMessage(session.id, { role: 'assistant', content: 'Error: ' + error, error });
        send({ type: 'error', error, runId, sessionId: session && session.id });
      }
    } finally {
      if (heartbeat) clearInterval(heartbeat);
      this.activeRuns.delete(runId);
      for (const [id, ap] of this.pendingApprovals) {
        if (ap.runId === runId) { this.pendingApprovals.delete(id); try { ap.resolve(false); } catch {} }
      }
    }
    if (stream) {
      this.sseEnd(res);
    } else if (error) {
      this.sendJson(res, 500, { ok: false, error, runId, sessionId: session && session.id, events });
    } else {
      this.sendJson(res, 200, {
        ok: true, runId, sessionId: session && session.id,
        text: result ? result.text : '', reasoning: result ? result.reasoning : '',
        steps: result ? result.steps : 0, usage: result ? result.usage : null,
        stopped: !!(result && result.stopped), events,
      });
    }
  }
}

module.exports = { ZuzoServer };
