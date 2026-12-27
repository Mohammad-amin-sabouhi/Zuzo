'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const VERSION = '1.0.0';
const HOME = process.env.ZUZO_SERVER_HOME || path.join(os.homedir(), '.zuzo-server');
const DATA_DIR = path.join(HOME, 'data');
const WORKSPACE_DIR = path.join(HOME, 'workspace');
const SESSIONS_DIR = path.join(DATA_DIR, 'sessions');
const MEMORY_DIR = path.join(DATA_DIR, 'memory');
const LOGS_DIR = path.join(DATA_DIR, 'logs');
const CONFIG_FILE = path.join(HOME, 'config.json');
const SECRETS_FILE = path.join(HOME, 'secrets.json');
const DESKTOP_CONNECT_FILE = path.join(HOME, 'desktop-connect.json');

const PROVIDER_PRESETS = [
  { id: 'openai', name: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-4o-mini', requiresKey: true, description: 'GPT models from OpenAI' },
  { id: 'openrouter', name: 'OpenRouter', kind: 'openai', baseUrl: 'https://openrouter.ai/api/v1', defaultModel: 'openai/gpt-4o-mini', requiresKey: true, description: 'One key for hundreds of models' },
  { id: 'anthropic', name: 'Anthropic', kind: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', defaultModel: 'claude-3-5-sonnet-latest', requiresKey: true, description: 'Claude models (native Messages API)' },
  { id: 'gemini', name: 'Google Gemini', kind: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-2.0-flash', requiresKey: true, description: 'Gemini via the OpenAI-compatible endpoint' },
  { id: 'deepseek', name: 'DeepSeek', kind: 'openai', baseUrl: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-chat', requiresKey: true, description: 'DeepSeek chat and reasoner models' },
  { id: 'groq', name: 'Groq', kind: 'openai', baseUrl: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile', requiresKey: true, description: 'Very fast hosted inference' },
  { id: 'mistral', name: 'Mistral AI', kind: 'openai', baseUrl: 'https://api.mistral.ai/v1', defaultModel: 'mistral-large-latest', requiresKey: true, description: 'Mistral hosted models' },
  { id: 'xai', name: 'xAI', kind: 'openai', baseUrl: 'https://api.x.ai/v1', defaultModel: 'grok-2-latest', requiresKey: true, description: 'Grok models from xAI' },
  { id: 'together', name: 'Together AI', kind: 'openai', baseUrl: 'https://api.together.xyz/v1', defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', requiresKey: true, description: 'Open models hosted by Together' },
  { id: 'fireworks', name: 'Fireworks AI', kind: 'openai', baseUrl: 'https://api.fireworks.ai/inference/v1', defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct', requiresKey: true, description: 'Fast open-model inference' },
  { id: 'perplexity', name: 'Perplexity', kind: 'openai', baseUrl: 'https://api.perplexity.ai', defaultModel: 'sonar', requiresKey: true, description: 'Search-grounded answers' },
  { id: 'ollama', name: 'Ollama (local)', kind: 'openai', baseUrl: 'http://127.0.0.1:11434/v1', defaultModel: 'llama3.2:3b', requiresKey: false, description: 'Local models served by Ollama' },
  { id: 'lmstudio', name: 'LM Studio (local)', kind: 'openai', baseUrl: 'http://127.0.0.1:1234/v1', defaultModel: '', requiresKey: false, description: 'Local models served by LM Studio' },
  { id: 'custom', name: 'Custom OpenAI-compatible', kind: 'openai', baseUrl: '', defaultModel: '', requiresKey: false, description: 'Any OpenAI-compatible endpoint' },
];

const DEFAULT_AGENT = {
  mode: 'Auto',
  maxSteps: 12,
  autoApproveCommands: false,
  terminalEnabled: true,
  fileToolsEnabled: true,
  webEnabled: true,
  memoryEnabled: true,
  fastChat: true,
  language: 'auto',
  persona: '',
  systemPrompt: '',
  commandTimeout: 60,
  maxContextChars: 90000,
  retryAttempts: 2,
  fallbackProvider: '',
};

const DEFAULT_CONFIG = {
  version: 1,
  serverName: 'Zuzo Server',
  host: '0.0.0.0',
  port: 8787,
  defaultProvider: '',
  defaultModel: '',
  workspace: WORKSPACE_DIR,
  providers: [],
  agent: { ...DEFAULT_AGENT },
  network: {
    autoDetect: true,
    publicUrl: '',
    proxy: 'auto',
  },
  local: {
    ollamaUrl: 'http://127.0.0.1:11434',
    lmStudioUrl: 'http://127.0.0.1:1234/v1',
    autoStartOllama: false,
  },
  telegram: {
    enabled: false,
    allowedUsers: [],
    allowedChats: [],
    requireMentionInGroups: true,
  },
  cron: [],
  skills: [],
  mcpServers: [],
  createdAt: null,
  updatedAt: null,
};

function ensureDirs() {
  for (const d of [HOME, DATA_DIR, WORKSPACE_DIR, SESSIONS_DIR, MEMORY_DIR, LOGS_DIR]) {
    fs.mkdirSync(d, { recursive: true });
  }
  const memoryDefaults = {
    'MEMORY.md': '# Zuzo Server Memory\n\nLong-term facts saved by the agent appear here.\n',
    'USER.md': '# User Profile\n\n- Name:\n- Language: auto\n- Preferences:\n',
    'SOUL.md': '# Agent Persona\n\nYou are Zuzo, a careful, capable AI agent running on a Zuzo server.\n',
  };
  for (const [name, body] of Object.entries(memoryDefaults)) {
    const p = path.join(MEMORY_DIR, name);
    if (!fs.existsSync(p)) fs.writeFileSync(p, body, 'utf8');
  }
}

function deepMerge(base, extra) {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return base;
  const out = Array.isArray(base) ? base.slice() : { ...base };
  for (const [k, v] of Object.entries(extra)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
      out[k] = deepMerge(out[k], v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function loadConfig() {
  ensureDirs();
  let raw = {};
  try { raw = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch {}
  const cfg = deepMerge({ ...DEFAULT_CONFIG, createdAt: new Date().toISOString() }, raw);
  if (!Array.isArray(cfg.providers)) cfg.providers = [];
  if (!Array.isArray(cfg.cron)) cfg.cron = [];
  if (!Array.isArray(cfg.skills)) cfg.skills = [];
  if (!Array.isArray(cfg.mcpServers)) cfg.mcpServers = [];
  cfg.agent = { ...DEFAULT_AGENT, ...(cfg.agent || {}) };
  cfg.network = { ...DEFAULT_CONFIG.network, ...(cfg.network || {}) };
  cfg.local = { ...DEFAULT_CONFIG.local, ...(cfg.local || {}) };
  cfg.telegram = { ...DEFAULT_CONFIG.telegram, ...(cfg.telegram || {}) };
  if (!cfg.workspace) cfg.workspace = WORKSPACE_DIR;
  return cfg;
}

function saveConfig(cfg) {
  ensureDirs();
  cfg.updatedAt = new Date().toISOString();
  const tmp = CONFIG_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2), 'utf8');
  fs.renameSync(tmp, CONFIG_FILE);
  try { fs.chmodSync(CONFIG_FILE, 0o600); } catch {}
  return cfg;
}

function loadSecrets() {
  ensureDirs();
  let s = {};
  try { s = JSON.parse(fs.readFileSync(SECRETS_FILE, 'utf8')); } catch {}
  if (!s || typeof s !== 'object') s = {};
  if (!s.providers || typeof s.providers !== 'object') s.providers = {};
  if (!s.telegram || typeof s.telegram !== 'object') s.telegram = {};
  if (!Array.isArray(s.pairingTokens)) s.pairingTokens = [];
  if (!s.serverToken) {
    s.serverToken = crypto.randomBytes(24).toString('hex');
    saveSecrets(s);
  }
  return s;
}

function saveSecrets(s) {
  ensureDirs();
  const tmp = SECRETS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2), 'utf8');
  fs.renameSync(tmp, SECRETS_FILE);
  try { fs.chmodSync(SECRETS_FILE, 0o600); } catch {}
  return s;
}

function getServerToken() {
  if (process.env.ZUZO_SERVER_TOKEN) return String(process.env.ZUZO_SERVER_TOKEN);
  return loadSecrets().serverToken;
}

function rotateServerToken() {
  const s = loadSecrets();
  s.serverToken = crypto.randomBytes(24).toString('hex');
  saveSecrets(s);
  return s.serverToken;
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  if (ba.length !== bb.length) return false;
  try { return crypto.timingSafeEqual(ba, bb); } catch { return false; }
}

function makeConnectCode(url, token, name) {
  const base = String(url || '').replace(/\/+$/, '');
  const q = new URLSearchParams({ v: '1', url: base, token: String(token || '') });
  if (name) q.set('name', String(name));
  return 'zuzo://connect?' + q.toString();
}

function createPairingToken(label, opts = {}) {
  const s = loadSecrets();
  const now = new Date().toISOString();
  const token = 'zuzo_pair_' + crypto.randomBytes(24).toString('hex');
  const item = {
    id: 'pair_' + crypto.randomBytes(5).toString('hex'),
    label: String(label || 'Desktop').trim().slice(0, 80) || 'Desktop',
    token,
    createdAt: now,
    lastUsedAt: null,
    expiresAt: opts.expiresAt || null,
  };
  s.pairingTokens.push(item);
  saveSecrets(s);
  return item;
}

function listPairingTokens() {
  const s = loadSecrets();
  const now = Date.now();
  return s.pairingTokens.map(t => ({
    id: t.id,
    label: t.label,
    prefix: String(t.token || '').slice(0, 16) + '…',
    createdAt: t.createdAt,
    lastUsedAt: t.lastUsedAt || null,
    expiresAt: t.expiresAt || null,
    expired: !!(t.expiresAt && Date.parse(t.expiresAt) <= now),
  }));
}

function verifyServerToken(got) {
  if (!got) return false;
  const s = loadSecrets();
  if (safeEqual(got, getServerToken())) return true;
  const now = Date.now();
  for (const t of s.pairingTokens) {
    if (!t || !t.token) continue;
    if (t.expiresAt && Date.parse(t.expiresAt) <= now) continue;
    if (safeEqual(got, t.token)) {
      const last = t.lastUsedAt ? Date.parse(t.lastUsedAt) : 0;
      if (!last || now - last > 300000) {
        t.lastUsedAt = new Date(now).toISOString();
        saveSecrets(s);
      }
      return true;
    }
  }
  return false;
}

function revokePairingToken(id) {
  const s = loadSecrets();
  const before = s.pairingTokens.length;
  s.pairingTokens = s.pairingTokens.filter(t => t.id !== String(id || ''));
  if (s.pairingTokens.length !== before) { saveSecrets(s); return true; }
  return false;
}

function revokeAllPairingTokens() {
  const s = loadSecrets();
  const n = s.pairingTokens.length;
  s.pairingTokens = [];
  saveSecrets(s);
  return n;
}

function getOrCreatePairingToken(label) {
  const name = String(label || 'Desktop').trim() || 'Desktop';
  const s = loadSecrets();
  const now = Date.now();
  let t = s.pairingTokens.find(x => x && x.label === name && x.token && (!x.expiresAt || Date.parse(x.expiresAt) > now));
  if (!t) t = createPairingToken(name);
  return t;
}

function getOrCreateLocalPairingToken() {
  return getOrCreatePairingToken('Local desktop');
}

function writeDesktopConnectFile(url, token, name) {
  ensureDirs();
  const body = {
    version: 1,
    url: String(url || '').replace(/\/+$/, ''),
    token: String(token || ''),
    name: String(name || 'Zuzo Server'),
    code: makeConnectCode(url, token, name),
    createdAt: new Date().toISOString(),
  };
  const tmp = DESKTOP_CONNECT_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(body, null, 2), 'utf8');
  fs.renameSync(tmp, DESKTOP_CONNECT_FILE);
  try { fs.chmodSync(DESKTOP_CONNECT_FILE, 0o600); } catch {}
  return body;
}

function removeDesktopConnectFile(token) {
  try {
    if (!fs.existsSync(DESKTOP_CONNECT_FILE)) return false;
    if (token) {
      const cur = JSON.parse(fs.readFileSync(DESKTOP_CONNECT_FILE, 'utf8'));
      if (cur && cur.token && cur.token !== token) return false;
    }
    fs.unlinkSync(DESKTOP_CONNECT_FILE);
    return true;
  } catch { return false; }
}

function getProviderSecret(id) {
  return loadSecrets().providers[id] || '';
}

function hydrateProvider(p) {
  if (!p) return null;
  const secrets = loadSecrets();
  return { ...p, apiKey: secrets.providers[p.id] || p.apiKey || '' };
}

function redactProvider(p) {
  const secrets = loadSecrets();
  const hasKey = !!(secrets.providers[p.id] || p.apiKey);
  const out = { ...p };
  delete out.apiKey;
  out.hasKey = hasKey;
  return out;
}

function normalizeProviderInput(input) {
  const id = String(input.id || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/^-+|-+$/g, '');
  if (!id) throw new Error('Provider id is required.');
  const preset = PROVIDER_PRESETS.find(x => x.id === id);
  const kind = ['openai', 'anthropic'].includes(input.kind) ? input.kind : (preset ? preset.kind : 'openai');
  const baseUrl = String(input.baseUrl || (preset && preset.baseUrl) || '').trim().replace(/\/+$/, '');
  if (!baseUrl) throw new Error('Base URL is required.');
  if (!/^https?:\/\//i.test(baseUrl)) throw new Error('Base URL must start with http:// or https://');
  const name = String(input.name || (preset && preset.name) || id).trim();
  const model = String(input.model || (preset && preset.defaultModel) || '').trim();
  const out = {
    id, name, kind, baseUrl, model,
    temperature: input.temperature === '' || input.temperature == null ? undefined : Number(input.temperature),
    maxTokens: input.maxTokens ? Number(input.maxTokens) : undefined,
    systemPrompt: input.systemPrompt ? String(input.systemPrompt) : undefined,
    headers: input.headers && typeof input.headers === 'object' ? input.headers : undefined,
    createdAt: input.createdAt || new Date().toISOString(),
  };
  if (out.temperature != null && !Number.isFinite(out.temperature)) delete out.temperature;
  if (out.maxTokens != null && !Number.isFinite(out.maxTokens)) delete out.maxTokens;
  return out;
}

function upsertProvider(input) {
  const cfg = loadConfig();
  const secrets = loadSecrets();
  const existing = cfg.providers.find(p => p.id === String(input.id || '').trim().toLowerCase());
  const mergedInput = { ...(existing || {}), ...input };
  const p = normalizeProviderInput(mergedInput);
  p.createdAt = existing ? existing.createdAt : p.createdAt;
  const idx = cfg.providers.findIndex(x => x.id === p.id);
  if (idx >= 0) cfg.providers[idx] = p; else cfg.providers.push(p);
  if (input.apiKey !== undefined) {
    const key = String(input.apiKey || '').trim();
    if (key) secrets.providers[p.id] = key; else delete secrets.providers[p.id];
    saveSecrets(secrets);
  }
  if (!cfg.defaultProvider) { cfg.defaultProvider = p.id; cfg.defaultModel = p.model || ''; }
  saveConfig(cfg);
  return redactProvider(p);
}

function removeProvider(id) {
  const cfg = loadConfig();
  const secrets = loadSecrets();
  const pid = String(id || '').trim().toLowerCase();
  cfg.providers = cfg.providers.filter(p => p.id !== pid);
  delete secrets.providers[pid];
  if (cfg.defaultProvider === pid) {
    cfg.defaultProvider = cfg.providers[0] ? cfg.providers[0].id : '';
    cfg.defaultModel = cfg.providers[0] ? (cfg.providers[0].model || '') : '';
  }
  saveConfig(cfg);
  saveSecrets(secrets);
  return true;
}

function setDefault(providerId, model) {
  const cfg = loadConfig();
  const pid = String(providerId || '').trim().toLowerCase();
  const p = cfg.providers.find(x => x.id === pid);
  if (!p) throw new Error('Provider not found: ' + pid);
  cfg.defaultProvider = pid;
  cfg.defaultModel = String(model || p.model || '').trim();
  if (cfg.defaultModel) p.model = cfg.defaultModel;
  saveConfig(cfg);
  return { provider: cfg.defaultProvider, model: cfg.defaultModel };
}

function resolveProvider(providerId, model) {
  const cfg = loadConfig();
  let pid = String(providerId || '').trim();
  let mid = String(model || '').trim();
  if (pid.includes(':')) {
    const i = pid.indexOf(':');
    mid = pid.slice(i + 1) || mid;
    pid = pid.slice(0, i);
  }
  if (!pid) pid = cfg.defaultProvider;
  if (!pid) throw new Error('No provider configured. Run "zuzo-server setup" or add one from the menu.');
  let raw = cfg.providers.find(p => p.id === pid);
  if (!raw && (pid === 'ollama' || pid === 'lmstudio')) {
    const local = cfg.local || {};
    raw = pid === 'ollama'
      ? { id: 'ollama', name: 'Ollama (local)', kind: 'openai', baseUrl: String(local.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '') + '/v1', model: mid || '' }
      : { id: 'lmstudio', name: 'LM Studio (local)', kind: 'openai', baseUrl: String(local.lmStudioUrl || 'http://127.0.0.1:1234/v1').replace(/\/+$/, ''), model: mid || '' };
  }
  if (!raw) throw new Error(`Provider "${pid}" is not configured.`);
  const p = hydrateProvider(raw);
  if (mid) p.model = mid;
  if (!p.model) throw new Error(`No model selected for provider "${pid}".`);
  return p;
}

function normalizeMcpServer(input) {
  const rawId = String(input.id || input.name || 'mcp').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/^-+|-+$/g, '');
  const id = rawId || 'mcp';
  const transport = input.transport === 'stdio' ? 'stdio' : 'http';
  const out = { id, name: String(input.name || id).trim().slice(0, 120) || id, transport, enabled: input.enabled !== false };
  if (transport === 'http') {
    const url = String(input.url || '').trim();
    if (!/^https?:\/\//i.test(url)) throw new Error('MCP URL must start with http:// or https://');
    out.url = url;
    const headers = {};
    if (input.headers && typeof input.headers === 'object') {
      for (const [k, v] of Object.entries(input.headers)) {
        const key = String(k || '').trim();
        if (!key) continue;
        const val = String(v == null ? '' : v).trim();
        if (val) headers[key] = val;
      }
    }
    out.headers = headers;
  } else {
    const command = String(input.command || '').trim();
    if (!command) throw new Error('MCP stdio command is required.');
    out.command = command;
    out.args = Array.isArray(input.args) ? input.args.map(String) : (String(input.args || '').match(/(?:[^\s"]+|"[^"]*")+/g) || []).map(a => a.replace(/^"|"$/g, ''));
    out.env = input.env && typeof input.env === 'object' ? input.env : {};
  }
  return out;
}

function redactMcpServer(s) {
  const out = Object.assign({}, s);
  if (out.headers && typeof out.headers === 'object') {
    const h = {};
    for (const [k, v] of Object.entries(out.headers)) h[k] = /authorization|token|key|secret|password/i.test(k) ? '••••••••' : v;
    out.headers = h;
  }
  return out;
}

function upsertMcpServer(input) {
  const cfg = loadConfig();
  const existing = cfg.mcpServers.find(x => x.id === String(input.id || '').trim().toLowerCase());
  const merged = Object.assign({}, existing || {}, input);
  if (existing && existing.headers && input.headers && typeof input.headers === 'object') {
    const h = Object.assign({}, existing.headers);
    for (const [k, v] of Object.entries(input.headers)) {
      if (String(v) === '••••••••' && existing.headers[k] != null) continue;
      h[k] = v;
    }
    merged.headers = h;
  }
  const p = normalizeMcpServer(merged);
  const idx = cfg.mcpServers.findIndex(x => x.id === p.id);
  if (idx >= 0) cfg.mcpServers[idx] = p; else cfg.mcpServers.push(p);
  saveConfig(cfg);
  return redactMcpServer(p);
}

function removeMcpServer(id) {
  const cfg = loadConfig();
  const pid = String(id || '').trim().toLowerCase();
  const before = cfg.mcpServers.length;
  cfg.mcpServers = cfg.mcpServers.filter(x => x.id !== pid);
  if (cfg.mcpServers.length !== before) saveConfig(cfg);
  return cfg.mcpServers.length !== before;
}

function getTelegramToken() {
  return loadSecrets().telegram.token || '';
}

function setTelegramToken(token) {
  const s = loadSecrets();
  s.telegram.token = String(token || '').trim();
  saveSecrets(s);
  return s.telegram.token;
}

function maskSecret(s) {
  s = String(s || '');
  if (!s) return '';
  if (s.length <= 8) return '••••';
  return s.slice(0, 4) + '••••' + s.slice(-4);
}

module.exports = {
  VERSION, HOME, DATA_DIR, WORKSPACE_DIR, SESSIONS_DIR, MEMORY_DIR, LOGS_DIR,
  CONFIG_FILE, SECRETS_FILE, DESKTOP_CONNECT_FILE, PROVIDER_PRESETS, DEFAULT_CONFIG, DEFAULT_AGENT,
  ensureDirs, loadConfig, saveConfig, loadSecrets, saveSecrets,
  getServerToken, rotateServerToken, getProviderSecret, hydrateProvider, redactProvider,
  normalizeProviderInput, upsertProvider, removeProvider, setDefault, resolveProvider,
  normalizeMcpServer, redactMcpServer, upsertMcpServer, removeMcpServer,
  getTelegramToken, setTelegramToken, maskSecret,
  makeConnectCode, createPairingToken, listPairingTokens, verifyServerToken, revokePairingToken, revokeAllPairingTokens,
  getOrCreatePairingToken, getOrCreateLocalPairingToken, writeDesktopConnectFile, removeDesktopConnectFile,
};
