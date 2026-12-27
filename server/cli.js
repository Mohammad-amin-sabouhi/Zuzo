'use strict';
const { proxyFetch } = require('./http');
const readline = require('readline');
const fs = require('fs');
const path = require('path');
const cfgmod = require('./config');
const sessions = require('./sessions');
const providers = require('./providers');
const localmodels = require('./localmodels');
const { TelegramBot, validateToken, detectUserFromToken } = require('./telegram');
const { ZuzoServer } = require('./server');
const { runAgent } = require('./agent');
const { getHelpText, CLI_COMMANDS, AGENT_COMMANDS } = require('./commands');
const log = require('./logger');
const network = require('./network');
const mcpmod = require('./mcp');

const useColor = !process.env.NO_COLOR && process.stdout.isTTY;
const C = useColor ? {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m', cyan: '\x1b[36m', green: '\x1b[32m',
  yellow: '\x1b[33m', red: '\x1b[31m', blue: '\x1b[34m', magenta: '\x1b[35m', gray: '\x1b[90m',
} : { reset: '', bold: '', dim: '', cyan: '', green: '', yellow: '', red: '', blue: '', magenta: '', gray: '' };

let rl = null;
function ensureRl() {
  if (!rl) {
    rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdout.isTTY });
    rl.on('close', () => { rl = null; });
  }
  return rl;
}
function ask(question, def = '') {
  const r = ensureRl();
  const suffix = def !== '' && def !== undefined ? ` ${C.dim}[${def}]${C.reset}` : '';
  return new Promise((resolve) => {
    r.question(`${question}${suffix}: `, (ans) => resolve(String(ans == null ? '' : ans).trim() || (def !== undefined ? String(def) : '')));
  });
}
function askYesNo(question, def = false) {
  return ask(`${question} ${def ? '(Y/n)' : '(y/N)'}`, def ? 'y' : 'n').then(a => /^y/i.test(a));
}
function closeRl() { if (rl) { try { rl.close(); } catch {} rl = null; } }
function line(s = '') { console.log(s); }
function hr() { line(C.gray + '─'.repeat(64) + C.reset); }
function title(s) { line('\n' + C.bold + C.cyan + s + C.reset); }
function ok(s) { line(C.green + '✓ ' + s + C.reset); }
function warn(s) { line(C.yellow + '! ' + s + C.reset); }
function err(s) { line(C.red + '✗ ' + s + C.reset); }
function info(s) { line(C.dim + s + C.reset); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function banner() {
  line('');
  line(C.cyan + C.bold + '  ╔══════════════════════════════════════════════════════════╗' + C.reset);
  line(C.cyan + C.bold + '  ║                    Z U Z O   S E R V E R                 ║' + C.reset);
  line(C.cyan + C.bold + '  ╚══════════════════════════════════════════════════════════╝' + C.reset);
  line(C.dim + `  v${cfgmod.VERSION} · AI agent gateway · providers · Telegram · local models` + C.reset);
  line(C.dim + `  Data: ${cfgmod.HOME}` + C.reset);
  line('');
}

function providerSummary(p) {
  const key = p.hasKey ? 'key set' : 'no key';
  return `${p.id} · ${p.name} · ${p.model || 'no model'} · ${p.baseUrl} · ${key}`;
}

function printProviders() {
  const cfg = cfgmod.loadConfig();
  if (!cfg.providers.length) { info('No providers configured yet.'); return; }
  for (const p of cfg.providers) {
    const r = cfgmod.redactProvider(p);
    const mark = cfg.defaultProvider === p.id ? C.green + ' *' + C.reset : '';
    line(`  ${C.bold}${r.id}${C.reset}${mark}  ${r.name}  ${C.dim}${r.model || '(no model)'}${C.reset}`);
    line(`      ${C.dim}${r.baseUrl} · ${r.hasKey ? 'API key set' : 'no API key'}${C.reset}`);
  }
}

async function addProviderWizard() {
  const cfg = cfgmod.loadConfig();
  title('Add or update a provider');
  line('Available presets:');
  cfgmod.PROVIDER_PRESETS.forEach((p, i) => {
    line(`  ${String(i + 1).padStart(2)}. ${C.bold}${p.id.padEnd(12)}${C.reset} ${p.name}${p.requiresKey ? '' : ' (no key)'} ${C.dim}${p.description}${C.reset}`);
  });
  line('');
  const choice = await ask('Preset id or number (or custom id)', 'openai');
  let preset = cfgmod.PROVIDER_PRESETS.find(p => p.id === choice.toLowerCase());
  if (!preset && /^\d+$/.test(choice)) preset = cfgmod.PROVIDER_PRESETS[Number(choice) - 1];
  const id = preset ? preset.id : choice.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  if (!id) { err('Provider id is required.'); return null; }
  const existing = cfg.providers.find(p => p.id === id);
  const baseUrl = await ask('Base URL', (existing && existing.baseUrl) || (preset && preset.baseUrl) || '');
  if (!baseUrl) { err('Base URL is required.'); return null; }
  const model = await ask('Default model', (existing && existing.model) || (preset && preset.defaultModel) || '');
  let apiKey = '';
  if (!preset || preset.requiresKey || existing) {
    const hint = existing ? 'Leave blank to keep the existing key' : 'Paste API key (leave blank for local/no-key endpoints)';
    apiKey = await ask(hint, '');
  }
  const input = { id, name: (preset && preset.name) || (existing && existing.name) || id, kind: (preset && preset.kind) || (existing && existing.kind) || 'openai', baseUrl, model };
  if (apiKey) input.apiKey = apiKey;
  if (existing && !apiKey) input.apiKey = undefined;
  try {
    const saved = cfgmod.upsertProvider(input);
    ok(`Saved provider ${saved.id} (${saved.name}).`);
    const testNow = await askYesNo('Test the connection now?', true);
    if (testNow) {
      const p = cfgmod.resolveProvider(saved.id);
      info('Testing…');
      const r = await providers.testProvider(p);
      if (r.ok) ok(`Connection works (${r.ms} ms): ${String(r.text || '').slice(0, 80)}`);
      else err('Test failed: ' + r.error);
    }
    const setDef = await askYesNo('Use this provider as the default?', !cfg.defaultProvider);
    if (setDef) { cfgmod.setDefault(saved.id, model); ok(`Default set to ${saved.id} : ${model || '(no model)'}`); }
    return saved;
  } catch (e) { err('Could not save provider: ' + e.message); return null; }
}

async function providersMenu() {
  while (true) {
    const cfg = cfgmod.loadConfig();
    title('Providers & models');
    printProviders();
    line('');
    line(`  Default: ${C.bold}${cfg.defaultProvider || '(none)'}${C.reset} : ${cfg.defaultModel || '(no model)'}`);
    line('');
    line('  1. Add / update provider');
    line('  2. Test a provider');
    line('  3. Set default provider / model');
    line('  4. List models from a provider');
    line('  5. Remove a provider');
    line('  0. Back');
    const ch = await ask('Choose', '0');
    if (ch === '0' || ch === '') return;
    if (ch === '1') { await addProviderWizard(); }
    else if (ch === '2') {
      const id = await ask('Provider id', cfg.defaultProvider || '');
      if (!id) continue;
      try { const p = cfgmod.resolveProvider(id); info('Testing…'); const r = await providers.testProvider(p); if (r.ok) ok(`OK (${r.ms} ms): ${String(r.text || '').slice(0, 100)}`); else err('Failed: ' + r.error); }
      catch (e) { err(e.message); }
    } else if (ch === '3') {
      const id = await ask('Provider id', cfg.defaultProvider || '');
      if (!id) continue;
      const p = cfg.providers.find(x => x.id === id);
      if (!p) { err('Provider not found.'); continue; }
      const model = await ask('Model', p.model || '');
      try { const r = cfgmod.setDefault(id, model); ok(`Default set to ${r.provider} : ${r.model}`); } catch (e) { err(e.message); }
    } else if (ch === '4') {
      const id = await ask('Provider id', cfg.defaultProvider || '');
      if (!id) continue;
      try { const p = cfgmod.resolveProvider(id); info('Fetching models…'); const list = await providers.listModels(p); line(list.length ? list.slice(0, 80).join('\n') : '(no models returned)'); }
      catch (e) { err(e.message); }
    } else if (ch === '5') {
      const id = await ask('Provider id to remove', '');
      if (!id) continue;
      if (await askYesNo(`Remove provider "${id}"?`, false)) { cfgmod.removeProvider(id); ok('Removed.'); }
    }
  }
}

async function pullModelInteractive(defaultModel = '') {
  const cfg = cfgmod.loadConfig();
  const model = await ask('Ollama model to pull (e.g. llama3.2:3b)', defaultModel || 'llama3.2:3b');
  if (!model) return;
  info(`Pulling ${model} from ${cfg.local.ollamaUrl} …`);
  let lastLine = '';
  try {
    const r = await localmodels.pullOllamaModel(model, {
      endpoint: cfg.local.ollamaUrl,
      onProgress: (p) => {
        const pct = p.total ? Math.round((p.completed / p.total) * 100) : null;
        const text = `${p.status}${pct != null ? ' ' + pct + '%' : ''}${p.total ? ' · ' + localmodels.formatBytes(p.completed) + '/' + localmodels.formatBytes(p.total) : ''}`;
        if (text !== lastLine) { lastLine = text; process.stdout.write('\r' + C.dim + text.padEnd(70).slice(0, 70) + C.reset); }
      },
    });
    process.stdout.write('\n');
    ok(`Model ready: ${model}${r.status ? ' (' + r.status + ')' : ''}`);
  } catch (e) {
    process.stdout.write('\n');
    err('Pull failed: ' + e.message);
  }
}

async function modelsMenu() {
  while (true) {
    const cfg = cfgmod.loadConfig();
    title('Local models (Ollama / LM Studio)');
    info('Checking local services…');
    const d = await localmodels.detect({ ollamaUrl: cfg.local.ollamaUrl, lmStudioUrl: cfg.local.lmStudioUrl });
    for (const p of d.providers) {
      line(`  ${C.bold}${p.name}${C.reset} ${C.dim}${p.endpoint}${C.reset} — ${p.running ? C.green + 'running' + C.reset + (p.version ? ' v' + p.version : '') : C.red + 'not running' + C.reset}${p.installed ? ' · binary found' : ''}`);
      if (p.models.length) p.models.forEach(m => line(`      - ${m.id}${m.size ? ' ' + C.dim + '(' + m.size + ')' + C.reset : ''}`));
      else info('      (no models)');
    }
    line('');
    line('  1. Refresh');
    line('  2. Pull an Ollama model');
    line('  3. Delete an Ollama model');
    line('  4. Hardware check & recommendations');
    line('  5. Use a local model as default');
    line('  0. Back');
    const ch = await ask('Choose', '0');
    if (ch === '0' || ch === '') return;
    if (ch === '2') await pullModelInteractive();
    else if (ch === '3') {
      const model = await ask('Model id to delete', '');
      if (!model) continue;
      if (await askYesNo(`Delete ${model}?`, false)) {
        try { await localmodels.deleteOllamaModel(model, { endpoint: cfg.local.ollamaUrl }); ok('Deleted.'); } catch (e) { err(e.message); }
      }
    } else if (ch === '4') {
      const hw = await localmodels.getHardware();
      if (!hw.ok) { err(hw.error || 'Hardware check failed.'); continue; }
      line(`  CPU: ${hw.cpu} (${hw.cores} cores, ${hw.arch})`);
      line(`  RAM: ${hw.ramGB} GB (${hw.freeRamGB} GB free) · tier: ${hw.tier}`);
      line(`  GPU: ${hw.gpus.length ? hw.gpus.map(g => g.name + (g.vramMB ? ' · ' + (g.vramMB / 1024).toFixed(1) + ' GB' : '')).join(' / ') : 'none detected'}`);
      line('');
      for (const [key, list] of Object.entries(hw.recommendations || {})) {
        line(`  ${C.bold}${key}${C.reset}`);
        for (const m of list) line(`    - ${m.id} (${m.size}) — ${m.noteEn || m.noteFa || ''}`);
      }
    } else if (ch === '5') {
      const model = await ask('Local model id', '');
      if (!model) continue;
      const providerId = await ask('Local provider (ollama/lmstudio)', 'ollama');
      try { cfgmod.upsertProvider({ id: providerId, name: providerId === 'lmstudio' ? 'LM Studio (local)' : 'Ollama (local)', kind: 'openai', baseUrl: providerId === 'lmstudio' ? cfg.local.lmStudioUrl : cfg.local.ollamaUrl.replace(/\/+$/, '') + '/v1', model, apiKey: '' }); cfgmod.setDefault(providerId, model); ok(`Default local model: ${providerId} : ${model}`); }
      catch (e) { err(e.message); }
    }
  }
}

async function telegramWizard() {
  title('Telegram bot setup wizard');
  line('Step 1 — Create a bot with @BotFather:');
  line('  1. Open Telegram and search for @BotFather.');
  line('  2. Send /newbot, choose a name and a username ending in "bot".');
  line('  3. Copy the token BotFather gives you (looks like 123456789:AA...).');
  line('');
  const token = await ask('Step 2 — Paste the bot token', cfgmod.getTelegramToken() || '');
  if (!token) { warn('Cancelled.'); return; }
  info('Validating token…');
  const v = await validateToken(token);
  if (!v.ok) { err('Token validation failed: ' + v.error); return; }
  ok(`Token is valid. Bot: @${v.bot.username || v.bot.id} (${v.bot.firstName || 'bot'})`);
  cfgmod.setTelegramToken(token);
  let allowedUsers = [];
  const cfg = cfgmod.loadConfig();
  const auto = await askYesNo('Step 3 — Detect your Telegram account automatically? (send /start to the bot)', true);
  if (auto) {
    line(`  Open Telegram, open @${v.bot.username || 'your bot'} and send /start. Waiting up to 60 seconds…`);
    try {
      const d = await detectUserFromToken(token, { timeoutMs: 60000, onStatus: (s) => { process.stdout.write('\r' + C.dim + s.padEnd(70).slice(0, 70) + C.reset); } });
      process.stdout.write('\n');
      if (d.ok) {
        allowedUsers = [String(d.userId)];
        ok(`Detected Telegram user: ${d.firstName || ''} ${d.username ? '@' + d.username : ''} (ID ${d.userId}, chat ${d.chatId})`);
        try { await telegramApiSend(token, d.chatId, '✅ Zuzo Server is connected to this chat. Send /help to see commands.'); ok('Sent a test message to your chat.'); } catch (e) { warn('Could not send test message: ' + e.message); }
      } else warn(d.error || 'No message detected.');
    } catch (e) { process.stdout.write('\n'); warn('Detection failed: ' + e.message); }
  }
  if (!allowedUsers.length) {
    const manual = await ask('Telegram user ID (numeric; leave blank to allow any user)', '');
    if (manual) allowedUsers = manual.split(/[,\s]+/).map(s => s.trim()).filter(Boolean);
  }
  const chats = await ask('Allowed chat IDs (optional, comma-separated)', '');
  const allowedChats = chats ? chats.split(/[,\s]+/).map(s => s.trim()).filter(Boolean) : [];
  const c = cfgmod.loadConfig();
  c.telegram.allowedUsers = allowedUsers;
  c.telegram.allowedChats = allowedChats;
  c.telegram.enabled = true;
  cfgmod.saveConfig(c);
  ok('Telegram settings saved.');
  line('');
  line('Step 4 — Start the server so the bot can receive messages:');
  line('  Run: ' + C.bold + 'zuzo-server serve' + C.reset + '  (or choose "Start server" from the menu)');
  line('  Then send /help or any message to @' + (v.bot.username || 'your bot') + '.');
  if (await askYesNo('Start the server now?', false)) await serveCommand({});
}

async function telegramApiSend(token, chatId, text) {
  const base = process.env.ZUZO_TELEGRAM_API_BASE || 'https://api.telegram.org/bot';
  const res = await proxyFetch(`${base}${encodeURIComponent(token)}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
  });
  const j = await res.json().catch(() => ({}));
  if (!j.ok) throw new Error(j.description || 'Telegram send failed');
  return j.result;
}

async function telegramMenu() {
  while (true) {
    const cfg = cfgmod.loadConfig();
    const token = cfgmod.getTelegramToken();
    title('Telegram bot');
    line(`  Token: ${token ? C.green + 'configured' + C.reset + ' ' + C.dim + cfgmod.maskSecret(token) + C.reset : C.yellow + 'not configured' + C.reset}`);
    line(`  Enabled: ${cfg.telegram.enabled ? C.green + 'yes' + C.reset : 'no'}`);
    line(`  Allowed users: ${(cfg.telegram.allowedUsers || []).join(', ') || '(any / not paired)'}`);
    line(`  Allowed chats: ${(cfg.telegram.allowedChats || []).join(', ') || '(any)'}`);
    line('');
    line('  1. Run step-by-step setup wizard');
    line('  2. Test token / send test message');
    line('  3. Start bot in this process (for testing)');
    line('  4. Stop bot in this process');
    line('  0. Back');
    const ch = await ask('Choose', '0');
    if (ch === '0' || ch === '') return;
    if (ch === '1') await telegramWizard();
    else if (ch === '2') {
      const t = await ask('Token', token || '');
      if (!t) continue;
      const v = await validateToken(t);
      if (!v.ok) { err(v.error); continue; }
      ok(`Valid bot: @${v.bot.username || v.bot.id}`);
      const chatId = await ask('Chat ID for test message (optional)', '');
      if (chatId) { try { await telegramApiSend(t, chatId, 'Zuzo Server test message ✅'); ok('Test message sent.'); } catch (e) { err(e.message); } }
    } else if (ch === '3') {
      if (!token) { err('Run the setup wizard first.'); continue; }
      const bot = new TelegramBot({ token });
      try { await bot.start(); ok(`Bot @${bot.botInfo.username || bot.botInfo.id} is running in this process. Press Ctrl+C or choose Stop.`); }
      catch (e) { err(e.message); }
      global.__zzCliBot = bot;
    } else if (ch === '4') {
      if (global.__zzCliBot) { await global.__zzCliBot.stop(); global.__zzCliBot = null; ok('Bot stopped.'); }
      else info('No bot is running in this process.');
    }
  }
}

async function setupWizard() {
  banner();
  title('Setup wizard');
  line('This wizard configures a provider, workspace, Telegram bot and local models.');
  line('');
  const cfg = cfgmod.loadConfig();
  if (await askYesNo('Step 1 — Configure a model provider now?', true)) {
    await addProviderWizard();
  }
  const c1 = cfgmod.loadConfig();
  const ws = await ask('Step 2 — Workspace folder for agent files and commands', c1.workspace || cfgmod.WORKSPACE_DIR);
  if (ws) {
    try { fs.mkdirSync(ws, { recursive: true }); c1.workspace = ws; cfgmod.saveConfig(c1); ok('Workspace saved: ' + ws); }
    catch (e) { err('Could not create workspace: ' + e.message); }
  }
  if (await askYesNo('Step 3 — Set up a Telegram bot now?', false)) {
    await telegramWizard();
  }
  if (await askYesNo('Step 4 — Check local models and hardware now?', true)) {
    const hw = await localmodels.getHardware();
    if (hw.ok) {
      line(`  CPU: ${hw.cpu} (${hw.cores} cores) · RAM: ${hw.ramGB} GB · GPU: ${hw.gpus.length ? hw.gpus.map(g => g.name).join(' / ') : 'none'}`);
      const rec = (hw.recommendations && hw.recommendations.chat) || [];
      if (rec.length) {
        line('  Recommended chat models:');
        rec.forEach(m => line(`    - ${m.id} (${m.size}) — ${m.noteEn || ''}`));
        if (await askYesNo('Pull one of these Ollama models now?', false)) await pullModelInteractive(rec[0].id);
      }
    }
    const d = await localmodels.detect({ ollamaUrl: c1.local.ollamaUrl, lmStudioUrl: c1.local.lmStudioUrl });
    for (const p of d.providers) line(`  ${p.name}: ${p.running ? 'running' : 'not running'} · ${p.models.length} model(s)`);
  }
  line('');
  title('Setup complete');
  const c2 = cfgmod.loadConfig();
  line(`  Default provider: ${c2.defaultProvider || '(none)'} : ${c2.defaultModel || '(no model)'}`);
  line(`  Workspace: ${c2.workspace}`);
  line(`  Telegram: ${c2.telegram.enabled ? 'enabled' : 'disabled'}`);
  line(`  API token: ${cfgmod.maskSecret(cfgmod.getServerToken())} (run "zuzo-server token" to view)`);
  line('');
  if (await askYesNo('Start the server now?', true)) await serveCommand({});
}

async function pairCommand(opts = {}) {
  if (opts.list) {
    const list = cfgmod.listPairingTokens();
    if (!list.length) { info('No desktop connection tokens yet. Run "zuzo-server pair" to create one.'); return; }
    title('Desktop connection tokens');
    for (const t of list) {
      line(`  ${C.bold}${t.id}${C.reset}  ${t.label}  ${C.dim}${t.prefix}${C.reset}${t.expired ? C.red + ' · expired' + C.reset : ''}`);
      line(`      ${C.dim}created ${t.createdAt}${t.lastUsedAt ? ' · last used ' + t.lastUsedAt : ''}${C.reset}`);
    }
    return;
  }
  if (opts.revoke) {
    const okRevoked = cfgmod.revokePairingToken(opts.revoke);
    if (okRevoked) ok('Desktop token revoked: ' + opts.revoke);
    else err('Token not found: ' + opts.revoke);
    return;
  }
  if (opts.revokeAll) {
    const n = cfgmod.revokeAllPairingTokens();
    ok(`Revoked ${n} desktop token(s).`);
    return;
  }
  const cfg = cfgmod.loadConfig();
  const label = String(opts.label || 'Windows desktop').trim() || 'Windows desktop';
  const item = cfgmod.createPairingToken(label);
  let url = String(opts.url || '').replace(/\/+$/, '');
  let net = null;
  if (!url) {
    if (opts.local) url = `http://127.0.0.1:${cfg.port}`;
    else {
      net = await network.detectNetwork({ port: cfg.port, host: cfg.host, publicUrl: cfg.network && cfg.network.publicUrl, timeoutMs: 1800 });
      url = net.recommendedUrl;
    }
  }
  const code = cfgmod.makeConnectCode(url, item.token, cfg.serverName);
  line('');
  ok('Desktop connection token created.');
  line(`  Label:   ${item.label}`);
  line(`  Token:   ${item.token}`);
  line(`  Server:  ${url}`);
  if (net) {
    line(`  Public IP: ${net.publicIps.join(', ') || '(not detected)'} · Local IPs: ${net.localIps.join(', ') || '(none)'}`);
    if (net.proxy.active) line(`  Proxy:   ${net.proxy.https || net.proxy.http || net.proxy.all}`);
    else if (net.localProxies.length) line(`  Local proxy ports: ${net.localProxies.map(p => p.port).join(', ')}`);
  }
  line('');
  line(C.bold + 'Connection code (copy this):' + C.reset);
  line(C.cyan + code + C.reset);
  line('');
  line(C.dim + 'Paste it in Zuzo desktop → Settings → Zuzo Server → Quick connect.' + C.reset);
  line(C.dim + 'Behind a domain/reverse proxy? Run: zuzo-server pair --url https://your-domain' + C.reset);
  return item;
}

async function setupAuto(opts = {}) {
  const cfg = cfgmod.loadConfig();
  cfg.host = opts.host || '0.0.0.0';
  if (opts.port) cfg.port = Number(opts.port);
  if (!cfg.workspace) cfg.workspace = cfgmod.WORKSPACE_DIR;
  cfgmod.saveConfig(cfg);
  const net = await network.detectNetwork({ port: cfg.port, host: cfg.host, publicUrl: cfg.network && cfg.network.publicUrl, timeoutMs: 2200 });
  const pair = cfgmod.getOrCreatePairingToken('Desktop');
  const code = cfgmod.makeConnectCode(net.recommendedUrl, pair.token, cfg.serverName);
  line('');
  ok('Auto setup complete.');
  line(`  Bind:       ${cfg.host}:${cfg.port}`);
  line(`  Public IP:  ${net.publicIps.join(', ') || '(not detected)'}`);
  line(`  Local IPs:  ${net.localIps.join(', ') || '(none)'}`);
  line(`  Proxy:      ${net.proxy.active ? (net.proxy.https || net.proxy.http || net.proxy.all) : (net.localProxies.length ? 'local proxy port(s): ' + net.localProxies.map(p => p.port).join(', ') : 'none detected')}`);
  line(`  URL:        ${net.recommendedUrl}`);
  line('');
  line(C.bold + 'Desktop connection code:' + C.reset);
  line(C.cyan + code + C.reset);
  line('');
  line(C.dim + 'Paste it in Zuzo desktop → Settings → Zuzo Server → Quick connect.' + C.reset);
  return { cfg, net, code };
}

async function networkCommand(opts = {}) {
  const cfg = cfgmod.loadConfig();
  if (opts.expose) { cfg.host = '0.0.0.0'; cfgmod.saveConfig(cfg); ok('Server host set to 0.0.0.0 (all interfaces).'); }
  if (opts.localOnly) { cfg.host = '127.0.0.1'; cfgmod.saveConfig(cfg); ok('Server host set to 127.0.0.1 (loopback only).'); }
  if (opts.publicUrl !== undefined) { cfg.network.publicUrl = String(opts.publicUrl || '').replace(/\/+$/, ''); cfgmod.saveConfig(cfg); ok('Public URL saved: ' + (cfg.network.publicUrl || '(auto)')); }
  const net = await network.detectNetwork({ port: cfg.port, host: cfg.host, publicUrl: cfg.network && cfg.network.publicUrl, timeoutMs: 2200 });
  if (opts.json) { console.log(JSON.stringify({ config: { host: cfg.host, port: cfg.port, publicUrl: cfg.network.publicUrl }, network: net }, null, 2)); return net; }
  title('Network & public address');
  line(`  Bind:          ${cfg.host}:${cfg.port} (${net.exposed ? 'exposed' : 'loopback only'})`);
  line(`  Hostname:      ${net.hostname}`);
  line(`  Local IPs:     ${net.localIps.join(', ') || '(none)'}`);
  line(`  Public IPs:    ${net.publicIps.join(', ') || '(not detected)'}`);
  line(`  Proxy env:     ${net.proxy.active ? JSON.stringify({ http: net.proxy.http, https: net.proxy.https, all: net.proxy.all, noProxy: net.proxy.noProxy }) : 'none'}`);
  line(`  Local proxies: ${net.localProxies.length ? net.localProxies.map(p => p.type + '://127.0.0.1:' + p.port).join(', ') : 'none detected'}`);
  line(`  Local URL:     ${net.localUrl}`);
  line(`  LAN URLs:      ${net.lanUrls.join(', ') || '(none)'}`);
  line(`  Public URL:    ${net.publicUrl}`);
  line(`  Recommended:   ${net.recommendedUrl}`);
  if (!net.exposed) warn('Server is bound to loopback. Run "zuzo-server network --expose" to allow remote desktop connections.');
  return net;
}

async function serveCommand(opts = {}) {
  const cfg = cfgmod.loadConfig();
  if (!cfg.providers.length) warn('No provider configured yet. Open the dashboard → Providers or run "zuzo-server setup".');
  const server = new ZuzoServer({ host: opts.host, port: opts.port, exitOnShutdown: true });
  try {
    const infoRes = await server.start();
    if (opts.open) {
      try {
        const { spawn } = require('child_process');
        const url = infoRes.url + '/';
        if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { windowsHide: true, stdio: 'ignore', detached: true }).unref();
        else if (process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
        else spawn('xdg-open', [url], { stdio: 'ignore', detached: true }).unref();
      } catch {}
    }
    line('');
    line(C.green + C.bold + '  Zuzo Server is running' + C.reset);
    line(`  Dashboard:  ${C.cyan}${infoRes.url}/${C.reset}`);
    if (infoRes.publicUrl && infoRes.publicUrl !== infoRes.url) line(`  Public:     ${C.cyan}${infoRes.publicUrl}/${C.reset}`);
    line(`  API:        ${C.cyan}${infoRes.url}/api${C.reset}`);
    line(`  Health:     ${C.cyan}${infoRes.url}/api/health${C.reset}`);
    line(`  Token:      ${C.bold}${infoRes.token}${C.reset}`);
    line(`  Data:       ${cfgmod.HOME}`);
    if (infoRes.network) {
      line(`  Bind:       ${infoRes.network.bindHost}:${infoRes.network.port} (${infoRes.network.exposed ? 'exposed' : 'loopback only'})`);
      line(`  Public IP:  ${infoRes.network.publicIps.join(', ') || '(not detected)'} · Local IPs: ${infoRes.network.localIps.join(', ') || '(none)'}`);
      if (infoRes.network.proxy && infoRes.network.proxy.active) line(`  Proxy:      ${infoRes.network.proxy.https || infoRes.network.proxy.http || infoRes.network.proxy.all}`);
    }
    if (infoRes.connectCode) {
      line('');
      line(C.bold + '  Desktop connection code:' + C.reset);
      line('  ' + C.cyan + infoRes.connectCode + C.reset);
      line(C.dim + '  Paste it in Zuzo desktop → Settings → Zuzo Server → Quick connect.' + C.reset);
    }
    line('');
    line(C.dim + '  Desktop app: Settings → Zuzo Server → Quick connect (local server is auto-detected).' + C.reset);
    line(C.dim + '  Remote code: zuzo-server pair --url https://your-domain' + C.reset);
    line(C.dim + '  Commands:    zuzo-server help · zuzo-server agent · zuzo-server telegram' + C.reset);
    line(C.dim + '  Press Ctrl+C to stop the server.' + C.reset);
    line('');
    let stopping = false;
    const shutdown = async () => {
      if (stopping) return;
      stopping = true;
      line('\nStopping Zuzo Server…');
      await server.stop();
      closeRl();
      process.exit(0);
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    await new Promise(() => {});
  } catch (e) {
    err('Could not start server: ' + (e.message || String(e)));
    if (e.code === 'EADDRINUSE') info('Port is already in use. Change it with: zuzo-server config  (or --port 8788)');
    throw e;
  }
}

const ENV_PROVIDER_KEYS = [
  ['openai', 'OPENAI_API_KEY'],
  ['openrouter', 'OPENROUTER_API_KEY'],
  ['anthropic', 'ANTHROPIC_API_KEY'],
  ['gemini', 'GEMINI_API_KEY'],
  ['gemini', 'GOOGLE_API_KEY'],
  ['deepseek', 'DEEPSEEK_API_KEY'],
  ['groq', 'GROQ_API_KEY'],
  ['mistral', 'MISTRAL_API_KEY'],
  ['xai', 'XAI_API_KEY'],
  ['together', 'TOGETHER_API_KEY'],
  ['fireworks', 'FIREWORKS_API_KEY'],
  ['perplexity', 'PERPLEXITY_API_KEY'],
];

async function ensureProvider() {
  const cfg = cfgmod.loadConfig();
  if (cfg.defaultProvider && cfg.providers.some(p => p.id === cfg.defaultProvider)) {
    const p = cfg.providers.find(x => x.id === cfg.defaultProvider);
    if (!cfg.defaultModel && p.model) cfgmod.setDefault(p.id, p.model);
    return true;
  }
  if (cfg.providers.length) {
    const p = cfg.providers[0];
    cfgmod.setDefault(p.id, p.model || cfg.defaultModel || '');
    ok(`Using provider ${p.id}${p.model ? ' : ' + p.model : ''}.`);
    return true;
  }
  for (const [id, envName] of ENV_PROVIDER_KEYS) {
    const key = String(process.env[envName] || '').trim();
    if (!key) continue;
    const preset = cfgmod.PROVIDER_PRESETS.find(x => x.id === id);
    if (!preset) continue;
    try {
      const saved = cfgmod.upsertProvider({ id, name: preset.name, kind: preset.kind, baseUrl: preset.baseUrl, model: preset.defaultModel, apiKey: key });
      cfgmod.setDefault(saved.id, preset.defaultModel);
      ok(`Configured ${preset.name} from ${envName}.`);
      return true;
    } catch (e) { warn(`Could not configure ${id} from ${envName}: ${e.message}`); }
  }
  try {
    const d = await localmodels.detect({ ollamaUrl: cfg.local.ollamaUrl, lmStudioUrl: cfg.local.lmStudioUrl });
    const oll = d.providers.find(p => p.id === 'ollama' && p.running && p.models && p.models.length);
    if (oll) {
      const model = oll.models[0].id;
      const saved = cfgmod.upsertProvider({ id: 'ollama', name: 'Ollama (local)', kind: 'openai', baseUrl: cfg.local.ollamaUrl.replace(/\/+$/, '') + '/v1', model, apiKey: '' });
      cfgmod.setDefault(saved.id, model);
      ok(`Configured local Ollama with model ${model}.`);
      return true;
    }
  } catch {}
  warn('No provider configured yet.');
  info('Add one now (or set OPENAI_API_KEY / OPENROUTER_API_KEY / ANTHROPIC_API_KEY and run again).');
  if (!process.stdin.isTTY) {
    info('Run "zuzo-server setup" or "zuzo-server providers" to add a provider, then run "zuzo-server agent" again.');
    return false;
  }
  const saved = await addProviderWizard();
  if (saved) return true;
  info('Run "zuzo-server setup" or "zuzo-server providers" to add a provider, then run "zuzo-server agent" again.');
  return false;
}

async function agentChat(opts = {}) {
  const cfg = cfgmod.loadConfig();
  if (!(await ensureProvider())) return;
  let provider;
  try { provider = cfgmod.resolveProvider(cfg.defaultProvider, cfg.defaultModel); }
  catch (e) { err('No provider configured. Run setup first.'); info(e.message); return; }
  let webServer = null;
  let webUrl = '';
  if (opts.withServer !== false) {
    try {
      webServer = new ZuzoServer({ host: opts.host, port: opts.port, exitOnShutdown: false });
      const infoRes = await webServer.start();
      webUrl = infoRes.url;
      ok(`Web dashboard: ${infoRes.url}/`);
      if (infoRes.publicUrl && infoRes.publicUrl !== infoRes.url) info(`Public: ${infoRes.publicUrl}/`);
      info('The dashboard stays available while you chat here. Use /web to show the address.');
    } catch (e) {
      warn('Web dashboard could not start: ' + (e.message || String(e)));
      webServer = null;
    }
  }
  title(`Agent chat — ${provider.id} : ${provider.model}`);
  info('Type /help for commands, /exit to leave. Ctrl+C stops the current run.');
  let session = sessions.createSession({ title: 'Terminal chat', platform: 'cli', provider: provider.id, model: provider.model, workspace: cfg.workspace });
  let currentProvider = provider;
  try {
  while (true) {
    const input = await ask(C.cyan + 'You' + C.reset);
    if (!input) continue;
    if (input === '/exit' || input === '/quit') break;
    if (input === '/help') { line(getHelpText()); continue; }
    if (input === '/web') { line(webUrl ? `Dashboard: ${webUrl}/` : 'Web dashboard is not running. Start it with "zuzo-server serve".'); continue; }
    if (input === '/new' || input === '/reset') { session = sessions.createSession({ title: 'Terminal chat', platform: 'cli', provider: currentProvider.id, model: currentProvider.model, workspace: cfg.workspace }); ok('New session: ' + session.id); continue; }
    if (input === '/status') { line(`Provider: ${currentProvider.id} : ${currentProvider.model}\nSession: ${session.id} (${session.messages.length} messages)\nWorkspace: ${session.workspace || cfg.workspace}`); continue; }
    if (input.startsWith('/model')) {
      const arg = input.slice(6).trim();
      if (!arg) { line(`Current: ${currentProvider.id} : ${currentProvider.model}`); continue; }
      try { currentProvider = cfgmod.resolveProvider(arg); session.provider = currentProvider.id; session.model = currentProvider.model; sessions.saveSession(session); ok(`Model: ${currentProvider.id} : ${currentProvider.model}`); }
      catch (e) { err(e.message); }
      continue;
    }
    if (input.startsWith('/provider')) {
      const arg = input.slice(9).trim();
      if (!arg) { printProviders(); continue; }
      try { currentProvider = cfgmod.resolveProvider(arg); session.provider = currentProvider.id; session.model = currentProvider.model; sessions.saveSession(session); ok(`Provider: ${currentProvider.id} : ${currentProvider.model}`); }
      catch (e) { err(e.message); }
      continue;
    }
    if (input === '/memory') { line(sessions.readMemory('MEMORY.md').slice(0, 3500)); continue; }
    if (input.startsWith('/memory add ')) { sessions.appendMemory(input.slice(12)); ok('Saved to memory.'); continue; }
    if (input === '/skills') { line(sessions.listSkills().map(s => `- ${s.name}${s.enabled === false ? ' (off)' : ''}: ${s.description || ''}`).join('\n')); continue; }
    if (input === '/cron') { const list = sessions.listCron(); line(list.length ? list.map(c => `- ${c.id}: ${c.name} every ${c.intervalMinutes}m`).join('\n') : 'No scheduled tasks.'); continue; }
    session = sessions.appendMessage(session.id, { role: 'user', content: input });
    const ctrl = new AbortController();
    const onSig = () => { try { ctrl.abort(); } catch {} };
    process.once('SIGINT', onSig);
    let wrote = false;
    const send = (ev) => {
      if (ev.type === 'delta') { process.stdout.write(ev.text || ''); wrote = true; }
      else if (ev.type === 'reason') { /* reasoning hidden in terminal */ }
      else if (ev.type === 'tool_start') { if (wrote) { process.stdout.write('\n'); wrote = false; } process.stdout.write(C.dim + `[tool] ${ev.name}…` + C.reset); }
      else if (ev.type === 'tool_end') { process.stdout.write(C.dim + ` ${ev.ok ? 'ok' : 'failed'} (${ev.ms || 0}ms)` + C.reset + '\n'); }
      else if (ev.type === 'notice') { if (wrote) { process.stdout.write('\n'); wrote = false; } line(C.yellow + '! ' + ev.text + C.reset); }
      else if (ev.type === 'status') { /* keep terminal clean */ }
    };
    const requestApproval = async (info) => {
      if (wrote) { process.stdout.write('\n'); wrote = false; }
      line(C.yellow + 'Approval required' + C.reset);
      line('  Command: ' + info.command);
      line('  Folder:  ' + (info.cwd || '.') + ' · timeout ' + (info.timeout || 60) + 's');
      return await askYesNo('Run this command?', false);
    };
    try {
      const result = await runAgent({
        provider: currentProvider,
        messages: session.messages.map(m => ({ role: m.role, content: m.content })),
        workspace: session.workspace || cfg.workspace,
        config: { mode: cfg.agent.mode, memories: sessions.readAllMemory(), skills: sessions.listSkills(), mcpServers: cfg.mcpServers || [], platform: 'cli', agentSettings: { ...cfg.agent } },
        send, requestApproval, memory: { append: (fact) => sessions.appendMemory(fact) }, signal: ctrl.signal,
      });
      if (wrote) process.stdout.write('\n');
      session = sessions.appendMessage(session.id, { role: 'assistant', content: result.text || '', reasoning: result.reasoning, usage: result.usage });
      if (!result.text) line(C.dim + '(empty reply)' + C.reset);
    } catch (e) {
      if (wrote) process.stdout.write('\n');
      if (e && e.name === 'AbortError') { warn('Stopped.'); session = sessions.appendMessage(session.id, { role: 'assistant', content: 'Stopped.', stopped: true }); }
      else { err(e.message || String(e)); session = sessions.appendMessage(session.id, { role: 'assistant', content: 'Error: ' + (e.message || String(e)), error: e.message || String(e) }); }
    } finally {
      process.removeListener('SIGINT', onSig);
    }
  }
  } finally {
    closeRl();
    if (webServer) { try { await webServer.stop(); } catch {} }
  }
}

async function configMenu() {
  while (true) {
    const cfg = cfgmod.loadConfig();
    title('Server settings');
    line(`  1. Server name        ${C.dim}${cfg.serverName}${C.reset}`);
    line(`  2. Host               ${C.dim}${cfg.host}${C.reset}`);
    line(`  3. Port               ${C.dim}${cfg.port}${C.reset}`);
    line(`  4. Workspace          ${C.dim}${cfg.workspace}${C.reset}`);
    line(`  5. Default provider   ${C.dim}${cfg.defaultProvider || '(none)'} : ${cfg.defaultModel || '(no model)'}${C.reset}`);
    line(`  6. Agent mode         ${C.dim}${cfg.agent.mode} · maxSteps ${cfg.agent.maxSteps} · autoApprove ${cfg.agent.autoApproveCommands ? 'on' : 'off'}${C.reset}`);
    line(`  7. Agent features     ${C.dim}terminal ${cfg.agent.terminalEnabled ? 'on' : 'off'} · files ${cfg.agent.fileToolsEnabled ? 'on' : 'off'} · web ${cfg.agent.webEnabled ? 'on' : 'off'} · memory ${cfg.agent.memoryEnabled ? 'on' : 'off'} · fastChat ${cfg.agent.fastChat ? 'on' : 'off'}${C.reset}`);
    line(`  8. Fallback provider  ${C.dim}${cfg.agent.fallbackProvider || '(none)'}${C.reset}`);
    line(`  9. Local endpoints    ${C.dim}Ollama ${cfg.local.ollamaUrl} · LM Studio ${cfg.local.lmStudioUrl}${C.reset}`);
    line(` 10. Rotate API token`);
    line('  0. Back');
    const ch = await ask('Choose', '0');
    if (ch === '0' || ch === '') return;
    const c = cfgmod.loadConfig();
    if (ch === '1') { c.serverName = await ask('Server name', c.serverName); cfgmod.saveConfig(c); }
    else if (ch === '2') { c.host = await ask('Host (127.0.0.1 for local only, 0.0.0.0 for LAN)', c.host); cfgmod.saveConfig(c); }
    else if (ch === '3') { const p = Number(await ask('Port', String(c.port))); if (p > 0 && p < 65536) { c.port = p; cfgmod.saveConfig(c); } else err('Invalid port.'); }
    else if (ch === '4') { const ws = await ask('Workspace folder', c.workspace); if (ws) { try { fs.mkdirSync(ws, { recursive: true }); c.workspace = ws; cfgmod.saveConfig(c); ok('Saved.'); } catch (e) { err(e.message); } } }
    else if (ch === '5') {
      const id = await ask('Provider id', c.defaultProvider || '');
      if (!id) continue;
      const p = c.providers.find(x => x.id === id);
      if (!p) { err('Provider not found.'); continue; }
      const model = await ask('Model', p.model || '');
      try { cfgmod.setDefault(id, model); ok('Saved.'); } catch (e) { err(e.message); }
    } else if (ch === '6') {
      c.agent.mode = await ask('Mode (Auto/Fast/Expert/Build)', c.agent.mode);
      c.agent.maxSteps = Number(await ask('Max steps (1-30)', String(c.agent.maxSteps))) || c.agent.maxSteps;
      c.agent.autoApproveCommands = await askYesNo('Auto-approve shell commands? (only on trusted servers)', !!c.agent.autoApproveCommands);
      cfgmod.saveConfig(c);
    } else if (ch === '7') {
      c.agent.terminalEnabled = await askYesNo('Enable terminal tool?', c.agent.terminalEnabled !== false);
      c.agent.fileToolsEnabled = await askYesNo('Enable file tools?', c.agent.fileToolsEnabled !== false);
      c.agent.webEnabled = await askYesNo('Enable web tools?', c.agent.webEnabled !== false);
      c.agent.memoryEnabled = await askYesNo('Enable memory tool?', c.agent.memoryEnabled !== false);
      c.agent.fastChat = await askYesNo('Enable fast chat (skip tools for short messages)?', c.agent.fastChat !== false);
      c.agent.language = await ask('Default language (auto/fa/en)', c.agent.language || 'auto');
      c.agent.persona = await ask('Persona/tone (optional)', c.agent.persona || '');
      c.agent.systemPrompt = await ask('Extra system prompt (optional)', c.agent.systemPrompt || '');
      cfgmod.saveConfig(c);
    } else if (ch === '8') {
      const fb = await ask('Fallback provider id (blank to disable)', c.agent.fallbackProvider || '');
      c.agent.fallbackProvider = fb;
      cfgmod.saveConfig(c);
    } else if (ch === '9') {
      c.local.ollamaUrl = await ask('Ollama URL', c.local.ollamaUrl);
      c.local.lmStudioUrl = await ask('LM Studio URL', c.local.lmStudioUrl);
      cfgmod.saveConfig(c);
    } else if (ch === '10') {
      if (await askYesNo('Rotate API token? Existing desktop connections will need the new token.', false)) {
        const t = cfgmod.rotateServerToken();
        ok('New token: ' + t);
      }
    }
  }
}

async function doctor() {
  title('Doctor');
  const cfg = cfgmod.loadConfig();
  let issues = 0;
  const check = (name, good, detail) => {
    if (good) ok(`${name}${detail ? ' — ' + detail : ''}`);
    else { err(`${name}${detail ? ' — ' + detail : ''}`); issues++; }
  };
  check('Data directory', fs.existsSync(cfgmod.HOME), cfgmod.HOME);
  check('Workspace', fs.existsSync(cfg.workspace), cfg.workspace);
  check('Provider configured', cfg.providers.length > 0, `${cfg.providers.length} provider(s)`);
  check('Default provider', !!cfg.defaultProvider && cfg.providers.some(p => p.id === cfg.defaultProvider), `${cfg.defaultProvider || '(none)'} : ${cfg.defaultModel || '(no model)'}`);
  if (cfg.defaultProvider) {
    try {
      const p = cfgmod.resolveProvider(cfg.defaultProvider, cfg.defaultModel);
      const r = await providers.testProvider(p);
      check('Default provider test', r.ok, r.ok ? `${r.ms} ms` : r.error);
    } catch (e) { check('Default provider test', false, e.message); }
  }
  const net = await network.detectNetwork({ port: cfg.port, host: cfg.host, publicUrl: cfg.network && cfg.network.publicUrl, timeoutMs: 1500 });
  check('Network bind', net.exposed, `${cfg.host}:${cfg.port}${net.exposed ? '' : ' (loopback only; run zuzo-server network --expose)'}`);
  check('Public IP detected', net.publicIps.length > 0, net.publicIps.join(', ') || 'not detected (NAT/firewall or offline)');
  info(`Network: local ${net.localIps.join(', ') || '(none)'} · proxy ${net.proxy.active ? (net.proxy.https || net.proxy.http || net.proxy.all) : (net.localProxies.length ? 'local ports ' + net.localProxies.map(p => p.port).join(', ') : 'none')} · recommended ${net.recommendedUrl}`);
  const d = await localmodels.detect({ ollamaUrl: cfg.local.ollamaUrl, lmStudioUrl: cfg.local.lmStudioUrl });
  for (const p of d.providers) check(`Local ${p.name}`, p.running, p.running ? `${p.models.length} model(s)` : (p.error || 'not running'));
  const token = cfgmod.getTelegramToken();
  if (token) {
    const v = await validateToken(token);
    check('Telegram token', v.ok, v.ok ? '@' + (v.bot.username || v.bot.id) : v.error);
    check('Telegram allowed users', (cfg.telegram.allowedUsers || []).length > 0, (cfg.telegram.allowedUsers || []).join(', ') || 'not paired (run telegram wizard)');
  } else info('Telegram: not configured (optional).');
  line('');
  if (issues) warn(`${issues} issue(s) found. Run "zuzo-server setup" or fix the items above.`);
  else ok('All checks passed.');
}

async function statusCommand() {
  const cfg = cfgmod.loadConfig();
  title('Zuzo Server status');
  line(`  Name: ${cfg.serverName} · v${cfgmod.VERSION}`);
  line(`  Listen: http://${cfg.host}:${cfg.port}`);
  line(`  Default: ${cfg.defaultProvider || '(none)'} : ${cfg.defaultModel || '(no model)'}`);
  line(`  Workspace: ${cfg.workspace}`);
  line(`  Providers: ${cfg.providers.length}`);
  printProviders();
  const d = await localmodels.detect({ ollamaUrl: cfg.local.ollamaUrl, lmStudioUrl: cfg.local.lmStudioUrl });
  for (const p of d.providers) line(`  Local ${p.name}: ${p.running ? 'running' : 'not running'} · ${p.models.length} model(s)`);
  const token = cfgmod.getTelegramToken();
  line(`  Telegram: ${token ? 'token configured' : 'not configured'} · ${cfg.telegram.enabled ? 'enabled' : 'disabled'} · users: ${(cfg.telegram.allowedUsers || []).join(', ') || '(none)'}`);
  const st = sessions.stats();
  line(`  Sessions: ${st.sessions} · Skills: ${st.skills} · Cron: ${st.cron}`);
  const net = await network.detectNetwork({ port: cfg.port, host: cfg.host, publicUrl: cfg.network && cfg.network.publicUrl, timeoutMs: 1500 });
  line(`  Bind: ${cfg.host}:${cfg.port} (${net.exposed ? 'exposed' : 'loopback only'})`);
  line(`  Public IP: ${net.publicIps.join(', ') || '(not detected)'} · Local IPs: ${net.localIps.join(', ') || '(none)'}`);
  line(`  Proxy: ${net.proxy.active ? (net.proxy.https || net.proxy.http || net.proxy.all) : (net.localProxies.length ? 'local ports ' + net.localProxies.map(p => p.port).join(', ') : 'none detected')}`);
  line(`  Recommended URL: ${net.recommendedUrl}`);
  line(`  API token: ${cfgmod.maskSecret(cfgmod.getServerToken())} (use "zuzo-server token" to show)`);
}

async function mcpMenu() {
  while (true) {
    const cfg = cfgmod.loadConfig();
    title('MCP servers');
    const list = cfg.mcpServers || [];
    if (!list.length) info('No MCP servers configured.');
    else list.forEach((s, i) => line(`  ${i + 1}. ${s.name || s.id} [${s.id}] ${s.enabled === false ? '(off)' : ''} — ${s.transport === 'stdio' ? ((s.command || '') + ' ' + (s.args || []).join(' ')) : (s.url || '')}`));
    line('');
    line('  1. Add HTTP server (Streamable)');
    line('  2. Add Box by Simular preset');
    line('  3. Add stdio server');
    line('  4. Test a server');
    line('  5. Enable/disable a server');
    line('  6. Remove a server');
    line('  0. Back');
    const ch = await ask('Choose', '0');
    if (ch === '0' || ch === 'q' || ch === 'exit') break;
    if (ch === '1' || ch === '2' || ch === '3') {
      const isBox = ch === '2';
      const isStdio = ch === '3';
      const id = await ask('Server id', isBox ? 'box' : '');
      if (!id) { err('Server id is required.'); continue; }
      const name = await ask('Name', isBox ? 'Box by Simular' : id);
      if (isStdio) {
        const command = await ask('Command', 'npx');
        const args = await ask('Arguments (space separated)', '');
        cfgmod.upsertMcpServer({ id, name, transport: 'stdio', command, args: (args.match(/(?:[^\s"]+|"[^"]*")+/g) || []).map(a => a.replace(/^"|"$/g, '')), enabled: true });
      } else {
        const url = await ask('URL', isBox ? 'https://mcp.box.simular.ai/mcp' : '');
        const token = await ask(isBox ? 'Personal key from https://box.simular.ai/access (optional)' : 'Bearer token (optional)', '');
        const headers = {};
        if (token) headers.Authorization = /^Bearer\s+/i.test(token) ? token : 'Bearer ' + token;
        cfgmod.upsertMcpServer({ id, name, transport: 'http', url, headers, enabled: true });
      }
      ok('MCP server saved.');
    } else if (ch === '4') {
      const id = await ask('Server id', '');
      const s = (cfg.mcpServers || []).find(x => x.id === id);
      if (!s) { err('Not found.'); continue; }
      info('Testing…');
      const r = await mcpmod.testServer(s, { fetch: proxyFetch });
      if (r.ok) ok(`OK — ${r.tools.length} tool(s): ${r.tools.map(t => t.name).join(', ')}`);
      else err('Failed: ' + r.error);
    } else if (ch === '5') {
      const id = await ask('Server id', '');
      const s = (cfg.mcpServers || []).find(x => x.id === id);
      if (!s) { err('Not found.'); continue; }
      cfgmod.upsertMcpServer({ ...s, enabled: s.enabled === false });
      ok('Updated.');
    } else if (ch === '6') {
      const id = await ask('Server id', '');
      const removed = cfgmod.removeMcpServer(id);
      if (removed) ok('Removed.'); else err('Not found.');
    }
  }
}

async function mainMenu() {
  banner();
  while (true) {
    line(C.bold + '  Main menu' + C.reset);
    line('  1. Start server (API + dashboard + Telegram gateway)');
    line('  2. Setup wizard');
    line('  3. Providers & models');
    line('  4. Telegram bot');
    line('  5. Local models (Ollama / LM Studio)');
    line('  6. Agent chat (terminal)');
    line('  7. Server settings');
    line('  8. Status & doctor');
    line('  9. Commands & help');
    line(' 10. Desktop connection (create code)');
    line(' 11. Network & public address');
    line(' 12. MCP servers');
    line('  0. Exit');
    line('');
    const ch = await ask('Choose', '0');
    try {
      if (ch === '0' || ch === 'q' || ch === 'exit') break;
      else if (ch === '1') await serveCommand({});
      else if (ch === '2') await setupWizard();
      else if (ch === '3') await providersMenu();
      else if (ch === '4') await telegramMenu();
      else if (ch === '5') await modelsMenu();
      else if (ch === '6') await agentChat();
      else if (ch === '7') await configMenu();
      else if (ch === '8') { await statusCommand(); await doctor(); }
      else if (ch === '9') { line(getHelpText()); }
      else if (ch === '10') { await pairCommand({}); }
      else if (ch === '11') { await networkCommand({}); }
      else if (ch === '12') await mcpMenu();
      else warn('Unknown option.');
    } catch (e) {
      if (e && e.name === 'AbortError') warn('Cancelled.');
      else err(e.message || String(e));
    }
    line('');
  }
  closeRl();
}

module.exports = {
  banner, mainMenu, serveCommand, setupWizard, providersMenu, addProviderWizard, ensureProvider,
  modelsMenu, telegramMenu, telegramWizard, agentChat, configMenu, doctor,
  statusCommand, printProviders, pairCommand, setupAuto, networkCommand, mcpMenu, ask, askYesNo, closeRl,
};
