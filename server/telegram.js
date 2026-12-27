'use strict';
const { proxyFetch } = require('./http');
const crypto = require('crypto');
const cfgmod = require('./config');
const sessions = require('./sessions');
const providers = require('./providers');
const localmodels = require('./localmodels');
const { runAgent } = require('./agent');
const log = require('./logger');

const API_BASE = process.env.ZUZO_TELEGRAM_API_BASE || 'https://api.telegram.org/bot';

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function splitText(text, max = 3900) {
  const s = String(text || '');
  if (s.length <= max) return [s];
  const out = [];
  let rest = s;
  while (rest.length > max) {
    let cut = rest.lastIndexOf('\n', max);
    if (cut < max * 0.5) cut = rest.lastIndexOf(' ', max);
    if (cut < max * 0.5) cut = max;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^\s+/, '');
  }
  if (rest) out.push(rest);
  return out;
}

function escapeHtml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function telegramApi(token, method, params = {}, signal) {
  const url = API_BASE + encodeURIComponent(token) + '/' + method;
  const res = await proxyFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal,
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { throw new Error('Telegram API returned invalid JSON (HTTP ' + res.status + ')'); }
  if (!json.ok) throw new Error((json.description || 'Telegram API error') + (json.error_code ? ' (' + json.error_code + ')' : ''));
  return json.result;
}

async function validateToken(token) {
  const t = String(token || '').trim();
  if (!t) return { ok: false, error: 'Bot token is empty.' };
  if (!/^\d{6,}:[A-Za-z0-9_-]{20,}$/.test(t)) return { ok: false, error: 'That does not look like a Telegram bot token. It should look like 123456789:AA...' };
  try {
    const me = await telegramApi(t, 'getMe');
    return { ok: true, bot: { id: me.id, username: me.username, firstName: me.first_name, canJoinGroups: me.can_join_groups } };
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  }
}

async function detectUserFromToken(token, opts = {}) {
  const t = String(token || '').trim();
  const timeoutMs = Math.max(5000, Math.min(120000, Number(opts.timeoutMs) || 60000));
  const started = Date.now();
  let offset = 0;
  while (Date.now() - started < timeoutMs) {
    if (opts.signal && opts.signal.aborted) throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
    let updates = [];
    try { updates = await telegramApi(t, 'getUpdates', { timeout: 1, offset, allowed_updates: ['message'] }, opts.signal); }
    catch (e) { if (e.name === 'AbortError') throw e; if (opts.onStatus) opts.onStatus('Waiting for a message from your Telegram account…'); await sleep(1200); continue; }
    for (const u of updates || []) {
      offset = Math.max(offset, (u.update_id || 0) + 1);
      const msg = u.message || u.edited_message;
      if (!msg || !msg.from || msg.from.is_bot) continue;
      const text = String(msg.text || '');
      if (text.startsWith('/start') || text.startsWith('/id') || text.length > 0) {
        try { await telegramApi(t, 'getUpdates', { timeout: 0, offset, allowed_updates: ['message'] }); } catch {}
        return {
          ok: true,
          userId: msg.from.id,
          chatId: msg.chat.id,
          username: msg.from.username || '',
          firstName: msg.from.first_name || '',
          chatType: msg.chat.type || 'private',
          text,
        };
      }
    }
    if (opts.onStatus) opts.onStatus('Waiting for a message from your Telegram account…');
    await sleep(1200);
  }
  return { ok: false, error: 'No Telegram message received in time.' };
}

class TelegramBot {
  constructor(opts = {}) {
    this.token = String(opts.token || '').trim();
    this.running = false;
    this.startedAt = 0;
    this.lastError = '';
    this.botInfo = null;
    this.offset = 0;
    this.controller = null;
    this.pollPromise = null;
    this.activeRuns = new Map();
    this.pendingApprovals = new Map();
    this.approvalSeq = 0;
    this.onStatus = opts.onStatus || null;
  }

  api(method, params = {}, signal) {
    return telegramApi(this.token, method, params, signal);
  }

  async sendMessage(chatId, text, opts = {}) {
    const chunks = splitText(text, 3900);
    let last = null;
    for (const chunk of chunks) {
      last = await this.api('sendMessage', {
        chat_id: chatId,
        text: chunk,
        disable_web_page_preview: true,
        ...(opts.reply_markup ? { reply_markup: opts.reply_markup } : {}),
      }, opts.signal);
    }
    return last;
  }

  async editMessage(chatId, messageId, text) {
    try {
      return await this.api('editMessageText', { chat_id: chatId, message_id: messageId, text: String(text || '').slice(0, 4090), disable_web_page_preview: true });
    } catch { return null; }
  }

  async sendTyping(chatId) {
    try { await this.api('sendChatAction', { chat_id: chatId, action: 'typing' }); } catch {}
  }

  async start() {
    if (this.running) return { ok: true, already: true };
    if (!this.token) throw new Error('Telegram bot token is not configured.');
    const me = await this.api('getMe');
    this.botInfo = { id: me.id, username: me.username, firstName: me.first_name };
    this.running = true;
    this.startedAt = Date.now();
    this.lastError = '';
    this.controller = new AbortController();
    this.pollPromise = this.pollLoop();
    log.info(`Telegram bot started as @${me.username || me.id}`);
    return { ok: true, bot: this.botInfo };
  }

  async stop() {
    this.running = false;
    if (this.controller) { try { this.controller.abort(); } catch {} }
    for (const [, run] of this.activeRuns) { try { run.controller.abort(); } catch {} }
    this.activeRuns.clear();
    for (const [, ap] of this.pendingApprovals) { try { ap.resolve(false); } catch {} }
    this.pendingApprovals.clear();
    if (this.pollPromise) { try { await Promise.race([this.pollPromise, sleep(1500)]); } catch {} }
    this.pollPromise = null;
    this.controller = null;
    log.info('Telegram bot stopped');
    return { ok: true };
  }

  status() {
    const cfg = cfgmod.loadConfig();
    return {
      running: this.running,
      startedAt: this.startedAt,
      lastError: this.lastError,
      bot: this.botInfo,
      tokenConfigured: !!this.token,
      allowedUsers: cfg.telegram.allowedUsers || [],
      allowedChats: cfg.telegram.allowedChats || [],
      enabled: !!cfg.telegram.enabled,
    };
  }

  async pollLoop() {
    while (this.running) {
      try {
        const updates = await this.api('getUpdates', {
          timeout: 25,
          offset: this.offset,
          allowed_updates: ['message'],
        }, this.controller.signal);
        for (const u of updates || []) {
          this.offset = Math.max(this.offset, (u.update_id || 0) + 1);
          this.handleUpdate(u).catch(e => log.error('Telegram update failed', e.message || String(e)));
        }
        this.lastError = '';
      } catch (e) {
        if (!this.running || e.name === 'AbortError') break;
        this.lastError = e.message || String(e);
        log.warn('Telegram polling error: ' + this.lastError);
        await sleep(3000);
      }
    }
  }

  isAllowed(msg) {
    const cfg = cfgmod.loadConfig();
    const users = (cfg.telegram.allowedUsers || []).map(String);
    const chats = (cfg.telegram.allowedChats || []).map(String);
    const uid = String(msg.from && msg.from.id || '');
    const cid = String(msg.chat && msg.chat.id || '');
    if (!users.length) return false;
    if (!users.includes(uid)) return false;
    if (chats.length && !chats.includes(cid)) return false;
    return true;
  }

  async handleUpdate(update) {
    const msg = update.message || update.edited_message;
    if (!msg || !msg.from || msg.from.is_bot) return;
    const chat = msg.chat || {};
    const from = msg.from || {};
    const chatId = chat.id;
    const text = String(msg.text || msg.caption || '').trim();
    if (!text) return;
    if (!this.isAllowed(msg)) {
      const cfg = cfgmod.loadConfig();
      if (!(cfg.telegram.allowedUsers || []).length) {
        await this.sendMessage(chatId, `This bot is not paired yet.\nYour Telegram user ID: ${from.id}\nChat ID: ${chatId}\n\nAsk the server admin to add this ID in the Telegram setup wizard (or run "zuzo-server telegram").`);
      }
      return;
    }
    const isGroup = chat.type === 'group' || chat.type === 'supergroup';
    const cfg = cfgmod.loadConfig();
    let body = text;
    if (isGroup && cfg.telegram.requireMentionInGroups !== false && !text.startsWith('/')) {
      const uname = this.botInfo && this.botInfo.username;
      if (!uname || !text.toLowerCase().includes('@' + uname.toLowerCase())) return;
      body = text.replace(new RegExp('@' + uname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), '').trim();
    }
    if (body.startsWith('/')) {
      const handled = await this.handleCommand(body, msg, chatId, from);
      if (handled) return;
    }
    await this.handleChat(body, msg, chatId, from);
  }

  async handleCommand(text, msg, chatId, from) {
    const parts = text.split(/\s+/);
    const cmd = (parts.shift() || '').toLowerCase().replace(/@.*$/, '');
    const arg = parts.join(' ').trim();
    const cfg = cfgmod.loadConfig();
    if (cmd === '/start' || cmd === '/help') {
      await this.sendMessage(chatId, [
        'Zuzo Server bot is ready.',
        '',
        'Commands:',
        '/new — start a fresh conversation',
        '/reset — same as /new',
        '/status — current provider, model and session',
        '/model [provider:model] — show or switch model',
        '/provider [id] — list or switch provider',
        '/models [provider] — list models',
        '/stop — stop the current run',
        '/memory [add text] — view or add long-term memory',
        '/skills — list active skills',
        '/cron — list scheduled tasks',
        '/workspace — show the active workspace',
        '/approve <id> /deny <id> — answer a command approval request',
        '/id — show your Telegram IDs',
        '/help — this help',
        '',
        'Just send a message to talk to the agent.',
      ].join('\n'));
      return true;
    }
    if (cmd === '/id') {
      await this.sendMessage(chatId, `User ID: ${from.id}\nChat ID: ${chatId}\nUsername: ${from.username ? '@' + from.username : '(none)'}`);
      return true;
    }
    if (cmd === '/new' || cmd === '/reset') {
      const old = sessions.findSessionByChat('telegram', chatId, from.id);
      if (old) sessions.clearSession(old.id);
      const s = old || sessions.createSession({ platform: 'telegram', chatId, userId: from.id, provider: cfg.defaultProvider, model: cfg.defaultModel, workspace: cfg.workspace });
      await this.sendMessage(chatId, 'Started a fresh conversation. Session: ' + s.id);
      return true;
    }
    if (cmd === '/status') {
      const s = sessions.findSessionByChat('telegram', chatId, from.id);
      const pid = (s && s.provider) || cfg.defaultProvider;
      const model = (s && s.model) || cfg.defaultModel;
      await this.sendMessage(chatId, [
        'Zuzo Server status',
        `Provider: ${pid || '(not set)'}`,
        `Model: ${model || '(not set)'}`,
        `Session: ${s ? s.id + ' · ' + s.messages.length + ' messages' : '(none yet)'}`,
        `Workspace: ${cfg.workspace}`,
        `Telegram: @${this.botInfo && this.botInfo.username || 'unknown'}`,
        `Uptime: ${Math.floor((Date.now() - this.startedAt) / 1000)}s`,
      ].join('\n'));
      return true;
    }
    if (cmd === '/provider') {
      if (!arg) {
        const list = cfg.providers.map(p => `- ${p.id}: ${p.name} (${p.model || 'no model'})`).join('\n') || '(none configured)';
        await this.sendMessage(chatId, `Configured providers:\n${list}\n\nDefault: ${cfg.defaultProvider || '(none)'}\nUse /provider <id> to switch this chat.`);
        return true;
      }
      const p = cfg.providers.find(x => x.id === arg.toLowerCase());
      if (!p) { await this.sendMessage(chatId, 'Provider not found. Use /provider to list.'); return true; }
      let s = sessions.findSessionByChat('telegram', chatId, from.id);
      if (!s) s = sessions.createSession({ platform: 'telegram', chatId, userId: from.id, workspace: cfg.workspace });
      s.provider = p.id; s.model = p.model || ''; sessions.saveSession(s);
      await this.sendMessage(chatId, `Switched this chat to ${p.name} (${p.id})${p.model ? ' · ' + p.model : ''}.`);
      return true;
    }
    if (cmd === '/model') {
      if (!arg) {
        const s = sessions.findSessionByChat('telegram', chatId, from.id);
        const pid = (s && s.provider) || cfg.defaultProvider;
        const model = (s && s.model) || cfg.defaultModel;
        await this.sendMessage(chatId, `Current model: ${pid || '?'} : ${model || '?'}\nUse /model provider:model to switch, or /models to list.`);
        return true;
      }
      try {
        const p = cfgmod.resolveProvider(arg);
        let s = sessions.findSessionByChat('telegram', chatId, from.id);
        if (!s) s = sessions.createSession({ platform: 'telegram', chatId, userId: from.id, workspace: cfg.workspace });
        s.provider = p.id; s.model = p.model; sessions.saveSession(s);
        await this.sendMessage(chatId, `Model set to ${p.id} : ${p.model}`);
      } catch (e) { await this.sendMessage(chatId, 'Could not switch model: ' + e.message); }
      return true;
    }
    if (cmd === '/models') {
      try {
        if (!arg) {
          const local = await localmodels.detect({ ollamaUrl: cfg.local.ollamaUrl, lmStudioUrl: cfg.local.lmStudioUrl });
          const lines = [];
          for (const p of local.providers) {
            if (!p.models.length) continue;
            lines.push(`${p.name} (${p.id}):`);
            for (const m of p.models.slice(0, 20)) lines.push(`  ${m.id}${m.size ? ' · ' + m.size : ''}`);
          }
          await this.sendMessage(chatId, lines.length ? lines.join('\n') : 'No local models found. Use /models <provider> to query a configured provider.');
          return true;
        }
        const p = cfgmod.resolveProvider(arg);
        const models = await providers.listModels(p);
        await this.sendMessage(chatId, `${p.id} models:\n` + (models.slice(0, 60).join('\n') || '(none)'));
      } catch (e) { await this.sendMessage(chatId, 'Could not list models: ' + e.message); }
      return true;
    }
    if (cmd === '/stop') {
      const run = this.activeRuns.get(chatId);
      if (run) { try { run.controller.abort(); } catch {} await this.sendMessage(chatId, 'Stopping the current run…'); }
      else await this.sendMessage(chatId, 'Nothing is running in this chat.');
      return true;
    }
    if (cmd === '/memory') {
      if (!arg) {
        const mem = sessions.readMemory('MEMORY.md');
        await this.sendMessage(chatId, mem.slice(0, 3500) || '(memory is empty)');
        return true;
      }
      if (arg.toLowerCase().startsWith('add ')) {
        const fact = arg.slice(4).trim();
        if (fact) { sessions.appendMemory(fact); await this.sendMessage(chatId, 'Saved to long-term memory.'); }
        else await this.sendMessage(chatId, 'Usage: /memory add <fact>');
        return true;
      }
      await this.sendMessage(chatId, 'Usage: /memory or /memory add <fact>');
      return true;
    }
    if (cmd === '/skills') {
      const list = sessions.listSkills();
      await this.sendMessage(chatId, list.map(s => `- ${s.name}${s.enabled === false ? ' (off)' : ''}: ${s.description || ''}`).join('\n') || '(no skills)');
      return true;
    }
    if (cmd === '/cron') {
      const list = sessions.listCron();
      if (!arg) {
        await this.sendMessage(chatId, list.length ? list.map(c => `- ${c.id}: ${c.name} · every ${c.intervalMinutes}m · ${c.enabled ? 'on' : 'off'}\n  ${c.prompt.slice(0, 100)}`).join('\n') : 'No scheduled tasks.');
        return true;
      }
      const m = /^add\s+(\d+)\s+([\s\S]+)$/i.exec(arg);
      if (m) {
        const job = sessions.saveCron({ name: m[2].slice(0, 60), prompt: m[2], intervalMinutes: Number(m[1]), platform: 'telegram', chatId, userId: from.id });
        await this.sendMessage(chatId, `Scheduled task created: ${job.id} (every ${job.intervalMinutes} minutes).`);
        return true;
      }
      const del = /^del(?:ete)?\s+(\S+)$/i.exec(arg);
      if (del) { sessions.deleteCron(del[1]); await this.sendMessage(chatId, 'Scheduled task deleted.'); return true; }
      await this.sendMessage(chatId, 'Usage: /cron | /cron add <minutes> <prompt> | /cron del <id>');
      return true;
    }
    if (cmd === '/workspace') {
      const s = sessions.findSessionByChat('telegram', chatId, from.id);
      await this.sendMessage(chatId, `Workspace: ${(s && s.workspace) || cfg.workspace}`);
      return true;
    }
    if (cmd === '/approve' || cmd === '/deny') {
      const id = arg.trim();
      const ap = this.pendingApprovals.get(id);
      log.info('Telegram approval answer', { id, pending: [...this.pendingApprovals.keys()] });
      if (!ap) { await this.sendMessage(chatId, 'Approval request not found or already answered.'); return true; }
      this.pendingApprovals.delete(id);
      try { ap.resolve(cmd === '/approve'); } catch {}
      await this.sendMessage(chatId, cmd === '/approve' ? 'Approved.' : 'Denied.');
      return true;
    }
    return false;
  }

  async handleChat(text, msg, chatId, from) {
    const cfg = cfgmod.loadConfig();
    if (this.activeRuns.has(chatId)) {
      await this.sendMessage(chatId, 'A run is already active in this chat. Send /stop to cancel it first.');
      return;
    }
    let session = sessions.findSessionByChat('telegram', chatId, from.id);
    if (!session) {
      session = sessions.createSession({
        platform: 'telegram', chatId, userId: from.id,
        provider: cfg.defaultProvider, model: cfg.defaultModel, workspace: cfg.workspace,
      });
    }
    let provider;
    try {
      provider = cfgmod.resolveProvider(session.provider || cfg.defaultProvider, session.model || cfg.defaultModel);
    } catch (e) {
      await this.sendMessage(chatId, 'No model provider is configured yet. Ask the admin to run "zuzo-server setup" on the server.\n\n' + e.message);
      return;
    }
    session = sessions.appendMessage(session.id, { role: 'user', content: text });
    const controller = new AbortController();
    this.activeRuns.set(chatId, { controller, startedAt: Date.now() });
    const typingTimer = setInterval(() => { this.sendTyping(chatId); }, 4000);
    this.sendTyping(chatId);
    let statusMsg = null;
    let streamMsg = null;
    let lastEdit = 0;
    let streamText = '';
    const streaming = !!cfg.telegram.streaming;
    if (streaming) {
      try { streamMsg = await this.sendMessage(chatId, '⏳ Thinking…'); } catch {}
    }
    const send = (ev) => {
      if (!ev) return;
      if (ev.type === 'delta') {
        streamText += ev.text || '';
        if (streaming && streamMsg && Date.now() - lastEdit > 1400) {
          lastEdit = Date.now();
          this.editMessage(chatId, streamMsg.message_id, streamText.slice(0, 3900) || '…').catch(() => {});
        }
      } else if (ev.type === 'tool_start' && !streaming) {
        if (!statusMsg) {
          this.sendMessage(chatId, `🔧 Running ${ev.name}…`).then(m => { statusMsg = m; }).catch(() => {});
        }
      }
    };
    const requestApproval = (info) => new Promise((resolve) => {
      const approvalId = 'ap_' + (++this.approvalSeq) + '_' + crypto.randomBytes(2).toString('hex');
      const timer = setTimeout(() => {
        if (this.pendingApprovals.has(approvalId)) {
          this.pendingApprovals.delete(approvalId);
          resolve(false);
          this.sendMessage(chatId, `Approval request ${approvalId} timed out and was denied.`).catch(() => {});
        }
      }, 180000);
      this.pendingApprovals.set(approvalId, {
        resolve: (ok) => { clearTimeout(timer); resolve(!!ok); },
        chatId,
      });
      log.info('Telegram approval requested', { approvalId, chatId });
      this.sendMessage(chatId, `🔐 Approval required (${approvalId})\n\nCommand:\n${info.command}\n\nFolder: ${info.cwd || '.'} · timeout ${info.timeout || 60}s\n\nReply /approve ${approvalId} or /deny ${approvalId}`).catch(() => {});
    });
    let result;
    try {
      const memories = sessions.readAllMemory();
      const skills = sessions.listSkills();
      result = await runAgent({
        provider,
        messages: session.messages.map(m => ({ role: m.role, content: m.content })),
        workspace: session.workspace || cfg.workspace,
        config: {
          mode: cfg.agent.mode,
          memories,
          skills,
          mcpServers: cfg.mcpServers || [],
          platform: 'telegram',
          agentSettings: { ...cfg.agent },
        },
        send,
        requestApproval,
        memory: { append: (fact) => sessions.appendMemory(fact) },
        signal: controller.signal,
      });
      sessions.appendMessage(session.id, { role: 'assistant', content: result.text || '(empty reply)', reasoning: result.reasoning, usage: result.usage });
      if (statusMsg) { try { await this.api('deleteMessage', { chat_id: chatId, message_id: statusMsg.message_id }); } catch {} }
      if (streamMsg) {
        try { await this.editMessage(chatId, streamMsg.message_id, result.text || '(empty reply)'); }
        catch { await this.sendMessage(chatId, result.text || '(empty reply)'); }
      } else {
        await this.sendMessage(chatId, result.text || '(empty reply)');
      }
    } catch (e) {
      if (e && e.name === 'AbortError') {
        sessions.appendMessage(session.id, { role: 'assistant', content: 'Stopped.', stopped: true });
        if (streamMsg) { try { await this.editMessage(chatId, streamMsg.message_id, 'Stopped.'); } catch {} }
        else await this.sendMessage(chatId, 'Stopped.');
      } else {
        const err = e.message || String(e);
        log.error('Telegram agent error', err);
        sessions.appendMessage(session.id, { role: 'assistant', content: 'Error: ' + err, error: err });
        if (streamMsg) { try { await this.editMessage(chatId, streamMsg.message_id, '⚠️ Error: ' + err); } catch {} }
        else await this.sendMessage(chatId, '⚠️ Error: ' + err);
      }
    } finally {
      clearInterval(typingTimer);
      this.activeRuns.delete(chatId);
      for (const [id, ap] of this.pendingApprovals) {
        if (ap.chatId === chatId) { this.pendingApprovals.delete(id); try { ap.resolve(false); } catch {} }
      }
    }
  }
}

module.exports = { TelegramBot, validateToken, detectUserFromToken, telegramApi, splitText };
