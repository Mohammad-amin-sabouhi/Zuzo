'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cfgmod = require('./config');

const SESSIONS_DIR = cfgmod.SESSIONS_DIR;
const MEMORY_DIR = cfgmod.MEMORY_DIR;

function uid(prefix = 's') {
  return prefix + '_' + Date.now().toString(36) + '_' + crypto.randomBytes(4).toString('hex');
}

function safeId(id) {
  const s = String(id || '');
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(s)) throw new Error('Invalid session id.');
  return s;
}

function sessionFile(id) {
  return path.join(SESSIONS_DIR, safeId(id) + '.json');
}

function ensure() {
  cfgmod.ensureDirs();
}

function normalizeSession(s) {
  if (!s || typeof s !== 'object') return null;
  return {
    id: s.id || uid(),
    title: s.title || 'New chat',
    createdAt: s.createdAt || Date.now(),
    updatedAt: s.updatedAt || Date.now(),
    platform: s.platform || 'api',
    userId: s.userId || '',
    chatId: s.chatId || '',
    provider: s.provider || '',
    model: s.model || '',
    workspace: s.workspace || '',
    messages: Array.isArray(s.messages) ? s.messages : [],
    meta: s.meta && typeof s.meta === 'object' ? s.meta : {},
  };
}

function listSessions() {
  ensure();
  const out = [];
  let files = [];
  try { files = fs.readdirSync(SESSIONS_DIR).filter(f => f.endsWith('.json')); } catch {}
  for (const f of files) {
    try {
      const s = normalizeSession(JSON.parse(fs.readFileSync(path.join(SESSIONS_DIR, f), 'utf8')));
      if (!s) continue;
      out.push({
        id: s.id, title: s.title, createdAt: s.createdAt, updatedAt: s.updatedAt,
        platform: s.platform, userId: s.userId, chatId: s.chatId,
        provider: s.provider, model: s.model, workspace: s.workspace,
        messageCount: s.messages.length,
        preview: (() => {
          const last = [...s.messages].reverse().find(m => m.role === 'assistant' || m.role === 'user');
          return last ? String(last.content || '').replace(/\s+/g, ' ').slice(0, 120) : '';
        })(),
      });
    } catch {}
  }
  out.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return out;
}

function getSession(id) {
  ensure();
  try {
    return normalizeSession(JSON.parse(fs.readFileSync(sessionFile(id), 'utf8')));
  } catch { return null; }
}

function saveSession(session) {
  ensure();
  const s = normalizeSession(session);
  if (!s) throw new Error('Invalid session.');
  s.updatedAt = Date.now();
  const file = sessionFile(s.id);
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2), 'utf8');
  fs.renameSync(tmp, file);
  return s;
}

function createSession(opts = {}) {
  ensure();
  const now = Date.now();
  const s = normalizeSession({
    id: uid(),
    title: opts.title || 'New chat',
    createdAt: now,
    updatedAt: now,
    platform: opts.platform || 'api',
    userId: opts.userId || '',
    chatId: opts.chatId || '',
    provider: opts.provider || '',
    model: opts.model || '',
    workspace: opts.workspace || '',
    messages: [],
    meta: opts.meta || {},
  });
  return saveSession(s);
}

function appendMessage(id, msg) {
  const s = getSession(id);
  if (!s) throw new Error('Session not found: ' + id);
  const m = {
    role: msg.role || 'user',
    content: msg.content == null ? '' : msg.content,
    ts: msg.ts || Date.now(),
  };
  if (msg.reasoning) m.reasoning = String(msg.reasoning);
  if (msg.tools) m.tools = msg.tools;
  if (msg.usage) m.usage = msg.usage;
  if (msg.stopped) m.stopped = true;
  if (msg.error) m.error = String(msg.error);
  s.messages.push(m);
  if (s.messages.length === 1 && m.role === 'user') {
    const t = String(m.content || '').replace(/\s+/g, ' ').trim();
    if (t) s.title = t.slice(0, 60) + (t.length > 60 ? '…' : '');
  }
  return saveSession(s);
}

function deleteSession(id) {
  ensure();
  try { fs.unlinkSync(sessionFile(id)); return true; } catch { return false; }
}

function clearSession(id) {
  const s = getSession(id);
  if (!s) throw new Error('Session not found: ' + id);
  s.messages = [];
  return saveSession(s);
}

function findSessionByChat(platform, chatId, userId) {
  const list = listSessions();
  const hit = list.find(s => s.platform === platform && String(s.chatId) === String(chatId) && String(s.userId) === String(userId));
  return hit ? getSession(hit.id) : null;
}

function searchSessions(query) {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return listSessions();
  const out = [];
  for (const item of listSessions()) {
    const s = getSession(item.id);
    if (!s) continue;
    const hay = (s.title + '\n' + s.messages.map(m => m.content).join('\n')).toLowerCase();
    if (hay.includes(q)) out.push(item);
  }
  return out;
}

/* ---------- memory ---------- */
const MEMORY_FILES = ['MEMORY.md', 'USER.md', 'SOUL.md'];

function memoryPath(name) {
  const safe = String(name || '').replace(/[^a-zA-Z0-9_.-]/g, '');
  if (!MEMORY_FILES.includes(safe)) throw new Error('Invalid memory file name.');
  return path.join(MEMORY_DIR, safe);
}

function readMemory(name) {
  ensure();
  try { return fs.readFileSync(memoryPath(name), 'utf8'); } catch { return ''; }
}

function readAllMemory() {
  const out = {};
  for (const n of MEMORY_FILES) out[n] = readMemory(n);
  return out;
}

function writeMemory(name, content) {
  ensure();
  fs.writeFileSync(memoryPath(name), String(content ?? ''), 'utf8');
  return true;
}

function appendMemory(text) {
  ensure();
  const p = memoryPath('MEMORY.md');
  const line = `- [${new Date().toISOString().slice(0, 10)}] ${String(text).replace(/\s+/g, ' ').trim()}\n`;
  fs.appendFileSync(p, line, 'utf8');
  return true;
}

/* ---------- skills ---------- */
const DEFAULT_SKILLS = [
  { id: 'sk_concise', name: 'Concise answers', description: 'Keep replies short and direct unless detail is requested.', instruction: 'Prefer short, direct answers. Use bullet points only when they improve clarity. Do not repeat the question.', enabled: true },
  { id: 'sk_code_review', name: 'Code review', description: 'Review code for correctness, security and edge cases.', instruction: 'When reviewing code, check correctness, security, error handling, edge cases and maintainability. Report concrete file/line findings and suggested fixes.', enabled: true },
  { id: 'sk_persian', name: 'Persian writing', description: 'Write natural Persian when the user writes in Persian.', instruction: 'If the user writes in Persian, answer in natural, clear Persian. Keep technical terms accurate and avoid stiff translation.', enabled: true },
];

function listSkills() {
  const cfg = cfgmod.loadConfig();
  if (!Array.isArray(cfg.skills) || !cfg.skills.length) {
    cfg.skills = DEFAULT_SKILLS.map(s => ({ ...s, createdAt: Date.now() }));
    cfgmod.saveConfig(cfg);
  }
  return cfg.skills;
}

function saveSkill(input) {
  const cfg = cfgmod.loadConfig();
  if (!Array.isArray(cfg.skills)) cfg.skills = [];
  const id = String(input.id || ('sk_' + crypto.randomBytes(4).toString('hex')));
  const existing = cfg.skills.find(s => s.id === id);
  const skill = {
    id,
    name: String(input.name || (existing && existing.name) || 'Skill').trim().slice(0, 80),
    description: String(input.description || (existing && existing.description) || '').trim().slice(0, 400),
    instruction: String(input.instruction || (existing && existing.instruction) || '').trim().slice(0, 8000),
    enabled: input.enabled !== undefined ? !!input.enabled : (existing ? existing.enabled !== false : true),
    createdAt: existing ? existing.createdAt : Date.now(),
  };
  if (!skill.name) throw new Error('Skill name is required.');
  if (!skill.instruction) throw new Error('Skill instruction is required.');
  const idx = cfg.skills.findIndex(s => s.id === id);
  if (idx >= 0) cfg.skills[idx] = skill; else cfg.skills.push(skill);
  cfgmod.saveConfig(cfg);
  return skill;
}

function deleteSkill(id) {
  const cfg = cfgmod.loadConfig();
  cfg.skills = (cfg.skills || []).filter(s => s.id !== id);
  cfgmod.saveConfig(cfg);
  return true;
}

/* ---------- cron ---------- */
function listCron() {
  const cfg = cfgmod.loadConfig();
  return Array.isArray(cfg.cron) ? cfg.cron : [];
}

function saveCron(input) {
  const cfg = cfgmod.loadConfig();
  if (!Array.isArray(cfg.cron)) cfg.cron = [];
  const id = String(input.id || ('cron_' + crypto.randomBytes(4).toString('hex')));
  const existing = cfg.cron.find(c => c.id === id);
  const interval = Math.max(1, Math.min(60 * 24 * 30, Number(input.intervalMinutes) || 60));
  const job = {
    id,
    name: String(input.name || (existing && existing.name) || 'Scheduled task').trim().slice(0, 100),
    prompt: String(input.prompt || (existing && existing.prompt) || '').trim(),
    intervalMinutes: interval,
    platform: String(input.platform || (existing && existing.platform) || 'api'),
    chatId: String(input.chatId || (existing && existing.chatId) || ''),
    userId: String(input.userId || (existing && existing.userId) || ''),
    enabled: input.enabled !== undefined ? !!input.enabled : (existing ? existing.enabled !== false : true),
    createdAt: existing ? existing.createdAt : Date.now(),
    lastRun: existing ? existing.lastRun || null : null,
    nextRun: input.nextRun || (existing && existing.nextRun) || Date.now() + interval * 60000,
    lastResult: existing ? existing.lastResult || '' : '',
  };
  if (!job.prompt) throw new Error('Cron prompt is required.');
  const idx = cfg.cron.findIndex(c => c.id === id);
  if (idx >= 0) cfg.cron[idx] = job; else cfg.cron.push(job);
  cfgmod.saveConfig(cfg);
  return job;
}

function deleteCron(id) {
  const cfg = cfgmod.loadConfig();
  cfg.cron = (cfg.cron || []).filter(c => c.id !== id);
  cfgmod.saveConfig(cfg);
  return true;
}

function updateCron(id, patch) {
  const cfg = cfgmod.loadConfig();
  const job = (cfg.cron || []).find(c => c.id === id);
  if (!job) throw new Error('Cron job not found.');
  Object.assign(job, patch || {});
  cfgmod.saveConfig(cfg);
  return job;
}

function stats() {
  return {
    sessions: listSessions().length,
    skills: listSkills().length,
    cron: listCron().length,
    memoryFiles: MEMORY_FILES.length,
  };
}

module.exports = {
  uid, listSessions, getSession, saveSession, createSession, appendMessage,
  deleteSession, clearSession, findSessionByChat, searchSessions,
  readMemory, readAllMemory, writeMemory, appendMemory, MEMORY_FILES,
  listSkills, saveSkill, deleteSkill, DEFAULT_SKILLS,
  listCron, saveCron, deleteCron, updateCron, stats,
};
