/* Zuzo — desktop enhancements (loaded after the base UI script) */
(function () {
  'use strict';
  const Z = window.zuzo || null;
  const HASZ = !!Z;
  const MARK = '../assets/zuzo-mark-64.png';

  /* ============================================================
     icon + state
  ============================================================ */
  IC.grokLogo = `<img class="zz-av-img" src="${MARK}" alt="Zuzo">`;

  function defaultState() {
    return {
      theme: 'dark', mode: 'fast', sidebarCollapsed: false, privateMode: false,
      userName: 'admin', userAvatar: '', userBio: '', sidebarSection: 'chats',
      settings: {
        autoscroll: true, sound: false, lang: 'فارسی', defaultProvider: '',
        workspace: '', builtinModes: true, notifyWin: true,
        agent: { maxSteps: 12, autoApproveCommands: false, webEnabled: true, language: 'auto', persona: '', systemPrompt: '', fastChat: true, terminalEnabled: true },
        notifications: true, shortcuts: true,
      },
      appearance: { accent: '#1d9bf0', charColor: '#f5f2ef', iconStyle: 'default', chatBg: 'none', chatBgImage: '', chatBgDim: 0.34, themePreset: 'default', chatBgBlur: 0, chatBgFit: 'cover', chatBgFluted: false },
      plugins: { web: true, memory: true, voice: true, files: true },
      live: { companion: 'zuzo', conv: [], assistantName: '', voiceNames: {}, character: '1' },
      mouse: { endpoint: 'http://127.0.0.1:11434', kind: 'ollama', providerName: 'Ollama', model: '', task: '', chat: [] },
      sidePanel: { open: false, tab: 'files' },
      motion: { icons: true, menus: true, startup: true, thinking: true, blur: true },
      vision: { providerId: '', conv: [] },
      cronTasks: [], cronHistory: [],
      openTabs: [],
      chats: [], activeChatId: null,
      bots: [], rooms: [],
      projects: [], activeProjectId: null,
      library: [], libTab: 'all', libView: 'grid', libSort: 'new', libSearch: '',
      providers: [], skills: [], chatsExpanded: false, botsExpanded: false,
      desktop: { startup: false, tray: false },
      server: { url: 'http://127.0.0.1:8787', token: '', connected: false, autoConnect: false, name: '' },
      mcpServers: [],
    };
  }

  function safeStr(v, max) {
    const s = typeof v === 'string' ? v : (v == null ? '' : String(v));
    return max && s.length > max ? s.slice(0, max) : s;
  }
  function safeColor(c, fb) { return /^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c) : fb; }
  function safeId(id, prefix) {
    const s = String(id == null ? '' : id);
    return /^[A-Za-z0-9_-]{1,64}$/.test(s) ? s : (prefix || 'id_') + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }
  function safeImageUrl(u) {
    const s = String(u || '');
    if (!s) return '';
    if (/^data:image\/(png|jpe?g|gif|webp|bmp|svg\+xml)[;,]/i.test(s) && !/["'<>]/.test(s)) return s;
    if (/^zuzo-local:\/\/[A-Za-z0-9._%\-/]+$/i.test(s)) return s;
    if (/^\.\.\/assets\/(?:avatars\/)?[A-Za-z0-9._-]+$/i.test(s)) return s;
    return '';
  }
  function safeEmoji(e) { return (e && Object.prototype.hasOwnProperty.call(IC, e)) ? e : 'folder'; }
  function safeIdList(arr) { return Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(x)) : []; }
  function safeAtts(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(a => a && typeof a === 'object').map(a => ({
      name: safeStr(a.name, 300), path: safeStr(a.path, 1024), size: Number(a.size) || 0, mime: safeStr(a.mime, 100),
      isImage: !!a.isImage, isText: !!a.isText, dataUrl: safeImageUrl(a.dataUrl), text: typeof a.text === 'string' ? a.text.slice(0, 200000) : null,
    }));
  }
  function safeSteps(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(t => t && typeof t === 'object').map(t => ({
      id: safeStr(t.id, 100), name: safeStr(t.name, 60), args: (t.args && typeof t.args === 'object') ? t.args : {},
      running: !!t.running, ok: t.ok, result: t.result == null ? null : safeStr(t.result, 8000), ms: Number(t.ms) || 0,
    }));
  }
  function safeMsgs(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(m => m && typeof m === 'object').map(m => {
      const out = {
        role: ['user', 'assistant', 'grok', 'bot'].includes(m.role) ? m.role : 'user',
        text: safeStr(m.text, 200000),
      };
      if (m.id != null) out.id = safeStr(m.id, 100);
      if (m.createdAt != null) out.createdAt = Number(m.createdAt) || 0;
      if (m.senderName != null) out.senderName = safeStr(m.senderName, 100);
      if (m.who != null) out.who = safeStr(m.who, 100);
      if (m.botId != null) out.botId = safeStr(m.botId, 100);
      if (m.sys != null) out.sys = safeStr(m.sys, 2000);
      if (m.reasoning != null) out.reasoning = safeStr(m.reasoning, 200000);
      if (m.image != null) out.image = safeImageUrl(m.image);
      if (m.thinkingLabel != null) out.thinkingLabel = safeStr(m.thinkingLabel, 100);
      if (Array.isArray(m.thinking)) out.thinking = m.thinking.map(x => safeStr(x, 4000));
      if (Array.isArray(m.steps)) out.steps = safeSteps(m.steps);
      if (Array.isArray(m.notices)) out.notices = m.notices.map(x => safeStr(x, 1000));
      if (Array.isArray(m.atts)) out.atts = safeAtts(m.atts);
      if (m.usage && typeof m.usage === 'object') out.usage = { prompt_tokens: Number(m.usage.prompt_tokens) || 0, completion_tokens: Number(m.usage.completion_tokens) || 0, total_tokens: Number(m.usage.total_tokens) || 0 };
      if (m.vote === 'up' || m.vote === 'down') out.vote = m.vote;
      if (m.live) out.live = true;
      if (m.stopped) out.stopped = true;
      if (m.failed) out.failed = true;
      if (m.priv) out.priv = true;
      if (m.providerName != null) out.providerName = safeStr(m.providerName, 200);
      return out;
    });
  }
  function safeConv(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(l => l && typeof l === 'object').map(l => ({
      role: ['user', 'assistant', 'system'].includes(l.role) ? l.role : 'assistant',
      text: safeStr(l.text, 20000), at: Number(l.at) || 0,
    }));
  }
  function mergeState(raw) {
    const d = defaultState();
    if (!raw || typeof raw !== 'object') return d;
    const s = Object.assign({}, d, raw);
    s.settings = Object.assign({}, d.settings, raw.settings || {});
    s.settings.agent = Object.assign({}, d.settings.agent, (raw.settings && raw.settings.agent) || {});
    if (!s.settings.defaultProvider) s.settings.defaultProvider = s.mode || 'fast';
    s.settings.workspace = safeStr(s.settings.workspace, 1024);
    s.settings.persona = safeStr(s.settings.persona, 2000);
    s.settings.systemPrompt = safeStr(s.settings.systemPrompt, 8000);
    s.userName = safeStr(s.userName, 100);
    s.userBio = safeStr(s.userBio, 500);
    s.userAvatar = safeImageUrl(s.userAvatar);
    s.desktop = Object.assign(d.desktop, raw.desktop || {});
    s.server = Object.assign({ url: 'http://127.0.0.1:8787', token: '', connected: false, autoConnect: false, name: '' }, raw.server || {});
    s.server.url = safeStr(s.server.url, 500) || 'http://127.0.0.1:8787';
    s.server.token = safeStr(s.server.token, 500);
    s.server.name = safeStr(s.server.name, 120);
    s.server.connected = !!s.server.connected;
    s.server.autoConnect = !!s.server.autoConnect;
    s.mcpServers = (Array.isArray(raw.mcpServers) ? raw.mcpServers : []).filter(x => x && typeof x === 'object').map(x => {
      const transport = x.transport === 'stdio' ? 'stdio' : 'http';
      const rawId = safeStr(x.id, 64).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/^-+|-+$/g, '');
      const id = rawId || ('mcp_' + Math.random().toString(36).slice(2, 8));
      const out = { id, name: safeStr(x.name, 120) || id, transport, enabled: x.enabled !== false };
      if (transport === 'http') {
        out.url = safeStr(x.url, 1000);
        const h = {};
        if (x.headers && typeof x.headers === 'object') {
          for (const [k, v] of Object.entries(x.headers)) { const kk = safeStr(k, 100).trim(); if (kk) h[kk] = safeStr(v, 4000); }
        }
        out.headers = h;
      } else {
        out.command = safeStr(x.command, 1000);
        out.args = Array.isArray(x.args) ? x.args.map(a => safeStr(a, 500)) : [];
        const env = {};
        if (x.env && typeof x.env === 'object') {
          for (const [k, v] of Object.entries(x.env)) { const kk = safeStr(k, 100).trim(); if (kk) env[kk] = safeStr(v, 2000); }
        }
        out.env = env;
      }
      return out;
    });
    s.appearance = Object.assign({ accent: '#1d9bf0', charColor: '#f5f2ef', iconStyle: 'default', chatBg: 'none', chatBgImage: '', chatBgDim: 0.34, themePreset: 'default', chatBgBlur: 0, chatBgFit: 'cover', chatBgFluted: false }, raw.appearance || {});
    s.appearance.accent = safeColor(s.appearance.accent, '#1d9bf0');
    s.appearance.charColor = safeColor(s.appearance.charColor, '#f5f2ef');
    s.appearance.chatBgImage = safeImageUrl(s.appearance.chatBgImage);
    s.appearance.chatBg = safeStr(s.appearance.chatBg, 40);
    s.appearance.themePreset = safeStr(s.appearance.themePreset, 40);
    s.appearance.iconStyle = safeStr(s.appearance.iconStyle, 40);
    s.appearance.chatBgFit = safeStr(s.appearance.chatBgFit, 20);
    s.appearance.chatBgDim = Math.max(0.1, Math.min(0.85, Number(s.appearance.chatBgDim) || 0.34));
    s.appearance.chatBgBlur = Math.max(0, Math.min(20, Number(s.appearance.chatBgBlur) || 0));
    s.appearance.chatBgFluted = !!s.appearance.chatBgFluted;
    s.sidebarSection = safeStr(s.sidebarSection, 20) || 'chats';
    s.plugins = Object.assign({ web: true, memory: true, voice: true, files: true }, raw.plugins || {});
    s.live = Object.assign({ companion: 'zuzo', conv: [], lang: 'auto', voice: '' }, raw.live || {});
    s.live.conv = safeConv(s.live.conv);
    s.live.companion = safeStr(s.live.companion, 100);
    s.live.lang = safeStr(s.live.lang, 10);
    s.live.voice = safeStr(s.live.voice, 60);
    s.mouse = Object.assign({ endpoint: 'http://127.0.0.1:11434', kind: 'ollama', providerName: 'Ollama', model: '', task: '', chat: [] }, raw.mouse || {});
    s.mouse.endpoint = safeStr(s.mouse.endpoint, 500);
    s.mouse.kind = s.mouse.kind === 'openai-compat' ? 'openai-compat' : 'ollama';
    s.mouse.providerName = safeStr(s.mouse.providerName, 100);
    s.mouse.model = safeStr(s.mouse.model, 200);
    s.mouse.apiKey = safeStr(s.mouse.apiKey, 2000);
    s.mouse.task = safeStr(s.mouse.task, 8000);
    s.mouse.chat = safeConv(s.mouse.chat);
    s.sidePanel = Object.assign({ open: false, tab: 'files' }, raw.sidePanel || {});
    s.motion = Object.assign({ icons: true, menus: true, startup: true, thinking: true, blur: true }, raw.motion || {});
    s.vision = Object.assign({ providerId: '', conv: [] }, raw.vision || {});
    s.vision.providerId = safeStr(s.vision.providerId, 100);
    s.vision.conv = Array.isArray(s.vision.conv) ? s.vision.conv.filter(x => x && typeof x === 'object').slice(-40).map(x => ({ role: x.role === 'user' ? 'user' : 'assistant', text: safeStr(x.text, 20000), at: Number(x.at) || 0 })) : [];
    s.cronTasks = Array.isArray(raw.cronTasks) ? raw.cronTasks.filter(x => x && typeof x === 'object').map(x => ({
      id: safeId(x.id, 'cron_'), name: safeStr(x.name, 200), prompt: safeStr(x.prompt, 8000),
      type: ['once', 'daily', 'weekly', 'interval'].includes(x.type) ? x.type : 'daily',
      at: Number(x.at) || 0, time: safeStr(x.time, 10) || '09:00', days: Array.isArray(x.days) ? x.days.map(Number).filter(d => d >= 0 && d <= 6) : [],
      everyMinutes: Math.max(1, Math.min(10080, Number(x.everyMinutes) || 60)),
      model: safeStr(x.model, 100), workspace: safeStr(x.workspace, 1024), projectId: x.projectId ? safeStr(x.projectId, 64) : null,
      enabled: x.enabled !== false, notify: x.notify !== false, nextRunAt: Number(x.nextRunAt) || 0, lastRunAt: Number(x.lastRunAt) || 0,
      lastStatus: safeStr(x.lastStatus, 20), lastChatId: safeStr(x.lastChatId, 64), createdAt: Number(x.createdAt) || 0,
    })) : [];
    s.cronHistory = Array.isArray(raw.cronHistory) ? raw.cronHistory.filter(x => x && typeof x === 'object').slice(-100).map(x => ({
      id: safeId(x.id, 'cr_'), taskId: safeStr(x.taskId, 64), taskName: safeStr(x.taskName, 200), at: Number(x.at) || 0,
      status: ['running', 'done', 'error'].includes(x.status) ? x.status : 'done', chatId: safeStr(x.chatId, 64), error: safeStr(x.error, 500),
    })) : [];
    s.openTabs = safeIdList(raw.openTabs);
    if (!Array.isArray(s.chats)) s.chats = [];
    if (!Array.isArray(s.providers)) s.providers = [];
    if (!Array.isArray(s.skills)) s.skills = [];
    if (!Array.isArray(s.library)) s.library = [];
    if (!Array.isArray(s.projects)) s.projects = [];
    if (!Array.isArray(s.bots)) s.bots = [];
    if (!Array.isArray(s.rooms)) s.rooms = [];
    s.chats = s.chats.filter(c => c && typeof c === 'object').map(c => ({
      id: safeId(c.id, 'chat_'), title: safeStr(c.title, 500), projectId: c.projectId ? safeStr(c.projectId, 64) : null,
      workspace: safeStr(c.workspace, 1024), priv: !!c.priv, pinned: !!c.pinned, createdAt: Number(c.createdAt) || 0,
      provider: safeStr(c.provider, 100), msgs: safeMsgs(c.msgs),
    }));
    s.providers = s.providers.filter(p => p && typeof p === 'object').map(p => {
      const out = Object.assign({}, p, {
        id: safeId(p.id, 'pv_'), name: safeStr(p.name, 200), baseUrl: safeStr(p.baseUrl, 1000), apiKey: safeStr(p.apiKey, 2000),
        model: safeStr(p.model, 200), systemPrompt: safeStr(p.systemPrompt, 8000), sttModel: safeStr(p.sttModel, 100),
        ttsModel: safeStr(p.ttsModel, 100), voice: safeStr(p.voice, 60), live: !!p.live, local: !!p.local,
      });
      if (p.headers && typeof p.headers === 'object') {
        const h = {};
        for (const [k, v] of Object.entries(p.headers)) { const kk = safeStr(k, 100); if (kk) h[kk] = safeStr(v, 2000); }
        out.headers = h;
      } else delete out.headers;
      return out;
    });
    s.skills = s.skills.filter(k => k && typeof k === 'object').map(k => ({
      name: safeStr(k.name, 200), description: safeStr(k.description, 2000), instruction: safeStr(k.instruction, 8000), enabled: k.enabled !== false,
    }));
    s.library = s.library.filter(it => it && typeof it === 'object').map(it => ({
      id: safeId(it.id, 'lib_'), type: it.type === 'image' ? 'image' : 'file', name: safeStr(it.name, 500),
      file: safeStr(it.file, 300).split(/[\\/]/).pop() || '', mime: safeStr(it.mime, 100), size: Number(it.size) || 0,
      createdAt: Number(it.createdAt) || 0, svg: safeImageUrl(it.svg),
    }));
    s.projects = s.projects.filter(p => p && typeof p === 'object').map(p => ({
      id: safeId(p.id, 'proj_'), name: safeStr(p.name, 300), desc: safeStr(p.desc, 4000), color: safeColor(p.color, '#7c5cff'),
      emoji: safeEmoji(p.emoji), workspace: safeStr(p.workspace, 1024), instructions: safeStr(p.instructions, 8000),
      bots: safeIdList(p.bots), pinned: !!p.pinned, createdAt: Number(p.createdAt) || 0, updatedAt: Number(p.updatedAt) || Number(p.createdAt) || 0,
    }));
    s.bots = s.bots.filter(b => b && typeof b === 'object').map(b => ({
      id: safeId(b.id, 'bot_'), name: safeStr(b.name, 200), desc: safeStr(b.desc, 2000), color: safeColor(b.color, '#eb4699'),
      mood: safeStr(b.mood, 40), username: safeStr(b.username, 100), password: safeStr(b.password, 200),
      provider: safeStr(b.provider, 100), projects: safeIdList(b.projects), msgs: safeMsgs(b.msgs),
    }));
    s.rooms = s.rooms.filter(r => r && typeof r === 'object').map(r => ({
      id: safeId(r.id, 'room_'), name: safeStr(r.name, 300), bots: safeIdList(r.bots), msgs: safeMsgs(r.msgs),
      projectId: r.projectId ? safeStr(r.projectId, 64) : null, createdAt: Number(r.createdAt) || 0,
    }));
    if (s.activeChatId && !s.chats.some(c => c.id === s.activeChatId)) s.activeChatId = null;
    s.openTabs = s.openTabs.filter(id => s.chats.some(c => c.id === id)).slice(-12);
    if (s.activeProjectId && !s.projects.some(p => p.id === s.activeProjectId)) s.activeProjectId = null;
    if (s.activeBotId && !s.bots.some(b => b.id === s.activeBotId) && !s.rooms.some(r => r.id === s.activeBotId)) s.activeBotId = null;
    return s;
  }

  let saveTimer = null;
  function save() {
    if (!S) return;
    try {
      const ls = { ...S, chats: S.chats.filter(c => !c.priv) };
      if (HASZ) {
        ls.providers = (S.providers || []).map(p => ({ ...p, apiKey: '' }));
        if (ls.mouse) ls.mouse = { ...ls.mouse, apiKey: '' };
        if (Array.isArray(ls.mcpServers)) ls.mcpServers = ls.mcpServers.map(s => {
          const c = { ...s };
          if (c.headers && typeof c.headers === 'object') {
            const h = {};
            for (const [k, v] of Object.entries(c.headers)) h[k] = /authorization|token|key|secret|password/i.test(k) ? '' : v;
            c.headers = h;
          }
          return c;
        });
      }
      localStorage.setItem(LS_KEY, JSON.stringify(ls));
    } catch (e) {}
    if (!HASZ) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { Z.storeSet(JSON.parse(JSON.stringify({ ...S, chats: S.chats.filter(c => !c.priv) }))); } catch (e) {} }, 200);
  }

  async function load() {
    let raw = null;
    if (HASZ) { try { raw = await Z.storeGet(); } catch (e) { raw = null; } }
    if (!raw) { try { const ls = localStorage.getItem(LS_KEY); if (ls) raw = JSON.parse(ls); } catch (e) {} }
    S = mergeState(raw);
    try {
      S.projects.forEach(p => S.bots.forEach(b => { if ((p.bots || []).includes(b.id) || (b.projects || []).includes(p.id)) link(b, p, true); }));
    } catch (e) {}
  }

  window.defaultState = defaultState;
  window.load = load;
  window.save = save;

  /* ============================================================
     markdown
  ============================================================ */
  function zInline(t) {
    const codes = [];
    let s = esc(t).replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0001' + (codes.length - 1) + '\u0001'; });
    s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" data-ext="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/\[([^\]]+)\]\(#([A-Za-z0-9_\-\u0600-\u06FF]+)\)/g, '<a href="#$2" data-anchor="$2">$1</a>');
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" data-ext="$2" target="_blank" rel="noopener">$2</a>');
    s = s.replace(/(^|[\s(])(www\.[^\s<)]+)/g, '$1<a href="https://$2" data-ext="https://$2" target="_blank" rel="noopener">$2</a>');
    s = s.replace(/==([^=]+)==/g, '<mark>$1</mark>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<s>$1</s>');
    s = s.replace(/\u0001(\d+)\u0001/g, (m, i) => '<code dir="ltr">' + codes[+i] + '</code>');
    return s;
  }

  function zSlug(s) {
    return String(s || '').replace(/<[^>]+>/g, '').replace(/[^\w\u0600-\u06FF-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'section';
  }
  function zChartData(lang, code) {
    const raw = String(code || '').trim();
    let type = /line|curve/i.test(lang) ? 'line' : (/pie|donut/i.test(lang) ? 'pie' : 'bar');
    let title = '';
    let data = [];
    if (raw.startsWith('{')) {
      try {
        const j = JSON.parse(raw);
        if (j && typeof j === 'object') {
          if (j.type) type = String(j.type).toLowerCase();
          if (j.title) title = String(j.title);
          if (Array.isArray(j.data)) data = j.data.map((d, i) => (typeof d === 'number'
            ? { label: String(i + 1), value: d }
            : { label: String((d && (d.label ?? d.name)) ?? ''), value: Number((d && (d.value ?? d.y)) ?? 0) }));
          else if (Array.isArray(j.labels) && Array.isArray(j.values)) data = j.labels.map((l, i) => ({ label: String(l), value: Number(j.values[i]) || 0 }));
        }
      } catch (e) {}
    }
    if (!data.length) {
      raw.split('\n').forEach(ln => {
        const m = /^\s*([^:=,]+?)\s*[:=,]\s*(-?[\d.]+)\s*$/.exec(ln);
        if (m) data.push({ label: m[1].trim(), value: Number(m[2]) || 0 });
      });
    }
    data = data.filter(d => d.label && isFinite(d.value)).slice(0, 12);
    return { type, title, data };
  }
  function zChartHTML(lang, code) {
    const { type, title, data } = zChartData(lang, code);
    if (!data.length) return '<div class="zz-chart zz-chart-empty">' + esc(code) + '</div>';
    const max = Math.max(1, ...data.map(d => Math.abs(d.value)));
    const W = 440, H = (type === 'pie' || type === 'donut') ? Math.max(190, 34 + data.length * 22 + 10) : 190, padL = 34, padR = 14, padT = 18, padB = 38;
    const iw = W - padL - padR, ih = H - padT - padB;
    let svg = '';
    if (type === 'line') {
      const pts = data.map((d, i) => {
        const x = padL + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
        const y = padT + ih - (Math.abs(d.value) / max) * ih;
        return [x, y, d];
      });
      const poly = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
      const area = padL + ',' + (padT + ih) + ' ' + poly + ' ' + (padL + iw) + ',' + (padT + ih);
      svg += '<polygon class="zz-chart-area" points="' + area + '"/><polyline class="zz-chart-line" points="' + poly + '" fill="none"/>';
      pts.forEach(([x, y, d]) => {
        svg += '<circle class="zz-chart-dot" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4"/>';
        svg += '<text class="zz-chart-val" x="' + x.toFixed(1) + '" y="' + (y - 9).toFixed(1) + '" text-anchor="middle">' + esc(String(d.value)) + '</text>';
        svg += '<text class="zz-chart-label" x="' + x.toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle">' + esc(d.label.slice(0, 12)) + '</text>';
      });
    } else if (type === 'pie' || type === 'donut') {
      const total = data.reduce((a, d) => a + Math.abs(d.value), 0) || 1;
      let acc = 0;
      const cx = 110, cy = 96, r = 62, C = 2 * Math.PI * r;
      data.forEach((d, i) => {
        const frac = Math.abs(d.value) / total;
        const dash = frac * C;
        svg += '<circle class="zz-chart-slice zz-chart-slice-' + (i % 6) + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke-width="26" stroke-dasharray="' + dash.toFixed(1) + ' ' + (C - dash).toFixed(1) + '" stroke-dashoffset="' + (-acc * C).toFixed(1) + '" transform="rotate(-90 ' + cx + ' ' + cy + ')"/>';
        acc += frac;
      });
      data.forEach((d, i) => {
        const y = 34 + i * 22;
        svg += '<rect class="zz-chart-swatch zz-chart-slice-' + (i % 6) + '" x="210" y="' + (y - 9) + '" width="10" height="10" rx="3"/><text class="zz-chart-label" x="228" y="' + y + '" text-anchor="start">' + esc(d.label.slice(0, 16)) + ' · ' + esc(String(d.value)) + '</text>';
      });
    } else {
      const gap = 8;
      const bw = Math.max(10, (iw - gap * (data.length - 1)) / data.length);
      data.forEach((d, i) => {
        const h = Math.max(2, (Math.abs(d.value) / max) * ih);
        const x = padL + i * (bw + gap);
        const y = padT + ih - h;
        svg += '<rect class="zz-chart-bar" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5"/>';
        svg += '<text class="zz-chart-val" x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle">' + esc(String(d.value)) + '</text>';
        svg += '<text class="zz-chart-label" x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 14) + '" text-anchor="middle">' + esc(d.label.slice(0, 12)) + '</text>';
      });
    }
    const label = title || (typeof tr === 'function'
      ? tr(type === 'line' ? 'نمودار خطی' : (type === 'pie' || type === 'donut' ? 'نمودار دایره‌ای' : 'نمودار میله‌ای'))
      : (type === 'line' ? 'نمودار خطی' : (type === 'pie' || type === 'donut' ? 'نمودار دایره‌ای' : 'نمودار میله‌ای')));
    return '<div class="zz-chart"><div class="zz-chart-hd"><span class="zz-chart-ic">' + (IC.bolt || '') + '</span><span>' + esc(label) + '</span></div><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '">' + svg + '</svg></div>';
  }
  function zTableAlign(sep) {
    return sep.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => {
      const s = c.trim();
      if (/^:?-{2,}:?$/.test(s)) return s.startsWith(':') && s.endsWith(':') ? 'center' : (s.endsWith(':') ? 'right' : 'left');
      return '';
    });
  }
  function zTableHTML(header, sep, rows) {
    const aligns = zTableAlign(sep);
    const cells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
    const th = cells(header).map((c, i) => '<th' + (aligns[i] ? ' style="text-align:' + aligns[i] + '"' : '') + '>' + zInline(c) + '</th>').join('');
    const body = rows.map(r => '<tr>' + cells(r).map((c, i) => '<td' + (aligns[i] ? ' style="text-align:' + aligns[i] + '"' : '') + '>' + zInline(c) + '</td>').join('') + '</tr>').join('');
    return '<div class="zz-table-wrap"><table class="zz-table"><thead><tr>' + th + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  function zRenderLines(lines, blocks) {
    let out = '', list = null, listDir = null, para = [];
    const flushP = () => { if (para.length) { out += '<p dir="auto">' + para.map(zInline).join('<br>') + '</p>'; para = []; } };
    const closeList = () => { if (list) { out += '</' + list + '>'; list = null; listDir = null; } };
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      let m;
      if ((m = /^\u0000(\d+)\u0000$/.exec(ln.trim()))) {
        flushP(); closeList();
        const b = blocks[+m[1]];
        if (!b) continue;
        const lang = String(b.lang || '').toLowerCase();
        if (/^(chart|graph|bars|line|pie|donut)$/.test(lang)) { out += zChartHTML(lang, b.code); continue; }
        const codeText = String(b.code).replace(/\n$/, '');
        const lineCount = codeText.split('\n').length;
        const foldBtn = lineCount > 12 ? '<button type="button" class="zz-code-fold-btn">' + (typeof tr === 'function' ? tr('جمع کردن') : 'جمع کردن') + '</button>' : '';
        out += '<div class="zz-code' + (lineCount > 12 ? ' long' : '') + '"><div class="zz-code-hd"><span>' + esc(b.lang || 'code') + '</span><span class="zz-code-actions">' + foldBtn + '<button type="button" class="zz-cp">' + (typeof tr === 'function' ? tr('کپی') : 'کپی') + '</button></span></div><pre dir="ltr"><code>' + esc(codeText) + '</code></pre></div>';
        continue;
      }
      if (/^\s*$/.test(ln)) { flushP(); closeList(); continue; }
      if (/^\s*(---+|\*\*\*+)\s*$/.test(ln)) { flushP(); closeList(); out += '<hr>'; continue; }
      if ((m = /^:::(details|summary)\s*(.*)$/.exec(ln.trim()))) {
        flushP(); closeList();
        const title = m[2] || (typeof tr === 'function' ? tr('جزئیات') : 'جزئیات');
        const inner = [];
        let depth = 1;
        while (++i < lines.length) {
          const l2 = lines[i];
          if (/^:::[a-zA-Z]/.test(l2.trim())) depth++;
          if (/^:::\s*$/.test(l2.trim())) { depth--; if (!depth) break; }
          inner.push(l2);
        }
        out += '<details class="zz-fold"><summary>' + zInline(title) + '</summary><div class="zz-fold-body">' + zRenderLines(inner, blocks) + '</div></details>';
        continue;
      }
      if ((m = /^:::(note|tip|warning|danger|important)\s*(.*)$/.exec(ln.trim()))) {
        flushP(); closeList();
        const kind = m[1];
        const title = m[2] || (typeof tr === 'function' ? tr({ note: 'نکته', tip: 'راهنما', warning: 'هشدار', danger: 'خطر', important: 'مهم' }[kind] || kind) : ({ note: 'نکته', tip: 'راهنما', warning: 'هشدار', danger: 'خطر', important: 'مهم' }[kind] || kind));
        const inner = [];
        let depth = 1;
        while (++i < lines.length) {
          const l2 = lines[i];
          if (/^:::[a-zA-Z]/.test(l2.trim())) depth++;
          if (/^:::\s*$/.test(l2.trim())) { depth--; if (!depth) break; }
          inner.push(l2);
        }
        out += '<div class="zz-callout zz-callout-' + kind + '"><div class="zz-callout-hd">' + zInline(title) + '</div><div class="zz-callout-body">' + zRenderLines(inner, blocks) + '</div></div>';
        continue;
      }
      if (/^\s*\|?.*\|.*\|?\s*$/.test(ln) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
        flushP(); closeList();
        const header = ln, sep = lines[++i], rows = [];
        while (i + 1 < lines.length && /^\s*\|?.*\|.*\|?\s*$/.test(lines[i + 1])) rows.push(lines[++i]);
        out += zTableHTML(header, sep, rows);
        continue;
      }
      if ((m = /^\s{0,3}(#{1,4})\s+(.+)$/.exec(ln))) {
        flushP(); closeList();
        const lv = m[1].length;
        const id = 'zz-h-' + zSlug(m[2]);
        out += '<h' + lv + ' id="' + id + '" dir="auto">' + zInline(m[2]) + '<a class="zz-h-anchor" href="#' + id + '" data-anchor="' + id + '" aria-label="link">#</a></h' + lv + '>';
        continue;
      }
      if ((m = /^\s*>\s?(.*)$/.exec(ln))) {
        flushP(); closeList();
        const first = m[1];
        const cm = /^\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*(.*)$/i.exec(first);
        if (cm) {
          const kind = cm[1].toLowerCase();
          const labels = { note: 'نکته', tip: 'راهنما', warning: 'هشدار', important: 'مهم', caution: 'هشدار' };
          const label = typeof tr === 'function' ? tr(labels[kind] || kind) : (labels[kind] || kind);
          const inner = [];
          if (cm[2]) inner.push(cm[2]);
          while (i + 1 < lines.length && /^\s*>\s?/.test(lines[i + 1])) { i++; inner.push(lines[i].replace(/^\s*>\s?/, '')); }
          out += '<div class="zz-callout zz-callout-' + kind + '"><div class="zz-callout-hd">' + zInline(label) + '</div><div class="zz-callout-body">' + zRenderLines(inner, blocks) + '</div></div>';
        } else {
          const qlines = [first];
          while (i + 1 < lines.length && /^\s*>\s?/.test(lines[i + 1])) { i++; qlines.push(lines[i].replace(/^\s*>\s?/, '')); }
          out += '<blockquote dir="auto">' + qlines.map(zInline).join('<br>') + '</blockquote>';
        }
        continue;
      }
      if ((m = /^\s*[-*+]\s+(.+)$/.exec(ln))) {
        flushP();
        const d = zDir(m[1]);
        if (list !== 'ul' || listDir !== d) { closeList(); out += '<ul dir="' + d + '">'; list = 'ul'; listDir = d; }
        const task = /^\[([ xX])\]\s+(.+)$/.exec(m[1]);
        if (task) {
          const on = task[1].toLowerCase() === 'x';
          out += '<li class="zz-task" dir="auto"><span class="zz-check' + (on ? ' on' : '') + '">' + (on ? IC.check : '') + '</span><span>' + zInline(task[2]) + '</span></li>';
        } else out += '<li dir="auto">' + zInline(m[1]) + '</li>';
        continue;
      }
      if ((m = /^\s*\d+[.)]\s+(.+)$/.exec(ln))) {
        flushP();
        const d = zDir(m[1]);
        if (list !== 'ol' || listDir !== d) { closeList(); out += '<ol dir="' + d + '">'; list = 'ol'; listDir = d; }
        out += '<li dir="auto">' + zInline(m[1]) + '</li>';
        continue;
      }
      closeList(); para.push(ln);
    }
    flushP(); closeList();
    return out;
  }
  function zMd(src) {
    let s = String(src == null ? '' : src).replace(/\r\n/g, '\n');
    const blocks = [];
    s = s.replace(/```([\w+#.-]*)[ \t]*\n?([\s\S]*?)```/g, (m, lang, code) => {
      blocks.push({ lang: lang || '', code });
      return '\n\u0000' + (blocks.length - 1) + '\u0000\n';
    });
    return zRenderLines(s.split('\n'), blocks);
  }

  function bindRich(root) {
    $$('.zz-cp', root).forEach(b => {
      b.onclick = () => {
        const code = b.closest('.zz-code').querySelector('pre code');
        const doneLabel = typeof tr === 'function' ? tr('کپی شد') : 'کپی شد';
        const idleLabel = typeof tr === 'function' ? tr('کپی') : 'کپی';
        navigator.clipboard.writeText(code ? code.textContent : '').then(() => { b.textContent = doneLabel; setTimeout(() => { b.textContent = idleLabel; }, 1200); });
      };
    });
    $$('.zz-code-fold-btn', root).forEach(b => {
      b.onclick = () => {
        const box = b.closest('.zz-code'); if (!box) return;
        const collapsed = box.classList.toggle('collapsed');
        b.textContent = collapsed ? (typeof tr === 'function' ? tr('نمایش همه') : 'نمایش همه') : (typeof tr === 'function' ? tr('جمع کردن') : 'جمع کردن');
      };
    });
    $$('a[data-ext]', root).forEach(a => {
      a.onclick = e => { e.preventDefault(); const u = a.getAttribute('data-ext'); if (HASZ) Z.openExternal(u); else window.open(u, '_blank'); };
    });
    $$('a[data-anchor]', root).forEach(a => {
      a.onclick = e => {
        e.preventDefault();
        const id = a.getAttribute('data-anchor');
        const target = id ? document.getElementById(id) : null;
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
    });
  }

  /* ============================================================
     messages
  ============================================================ */
  const TOOL_LABEL = {
    list_files: 'لیست فایل‌ها', read_file: 'خواندن فایل', write_file: 'نوشتن فایل', edit_file: 'ویرایش فایل',
    search_files: 'جستجو در فایل‌ها', run_command: 'اجرای دستور', remember: 'ثبت در حافظه', fetch_url: 'دریافت صفحه وب',
  };
  const TOOL_IC = {
    list_files: IC.folder, read_file: IC.file, write_file: IC.pencil, edit_file: IC.pencil,
    search_files: IC.search, run_command: IC.bolt, remember: IC.brain, fetch_url: IC.globe,
  };
  function toolArg(t) {
    const a = t.args || {};
    return String(a.command || a.path || a.query || a.url || a.fact || a.file || '').slice(0, 120);
  }
  function toolCard(t) {
    const state = t.running ? 'run' : (t.ok === false ? 'err' : 'ok');
    const stText = t.running ? 'در حال اجرا…' : (t.ok === false ? 'خطا' : ('انجام شد' + (t.ms ? ' · ' + (t.ms / 1000).toFixed(1) + 'ث' : '')));
    return `<details class="zz-tool ${state}"><summary>
      <span class="zz-tool-ic">${Object.prototype.hasOwnProperty.call(TOOL_IC, t.name) ? TOOL_IC[t.name] : IC.tools}</span>
      <span class="zz-tool-nm">${esc(TOOL_LABEL[t.name] || t.name)}</span>
      <span class="zz-tool-arg" title="${esc(toolArg(t))}">${esc(toolArg(t))}</span>
      <span class="zz-tool-st">${stText}</span></summary>
      <div class="zz-tool-body">
        ${t.args && Object.keys(t.args).length ? `<div class="zz-tool-sec">ورودی</div><pre>${esc(JSON.stringify(t.args, null, 2).slice(0, 4000))}</pre>` : ''}
        ${t.result != null ? `<div class="zz-tool-sec">خروجی</div><pre>${esc(String(t.result).slice(0, 4000))}</pre>` : ''}
      </div></details>`;
  }

  const RTL_RE = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
  function zDir(text) {
    // Direction of the message container follows its first strong character.
    // Each markdown block gets dir="auto" too, so mixed lines stay correct.
    const m = String(text || '').match(/[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]|[A-Za-z]/);
    if (!m) return document.documentElement.dir === 'ltr' ? 'ltr' : 'rtl';
    return RTL_RE.test(m[0]) ? 'rtl' : 'ltr';
  }

  function userAvatarHTML(size) {
    const av = S && S.userAvatar;
    if (av) return `<img class="zz-user-av" src="${esc(av)}" alt="" style="width:${size || 30}px;height:${size || 30}px">`;
    return esc(((S && S.userName) || 'A')[0].toUpperCase());
  }
  window.zzUserAvatarHTML = userAvatarHTML;

  function zTr(s) { return typeof tr === 'function' ? tr(s) : s; }
  function statusKind(s) {
    const t = String(s || '').toLowerCase();
    if (/جستجو|search|fetch|دریافت صفحه|وب|web|اسکن|scan|list_files|لیست فایل/.test(t)) return 'search';
    if (/نوشتن|ویرایش|write|edit|تولید|code|کد/.test(t)) return 'write';
    return 'think';
  }
  function indicatorHTML(kind) {
    if (kind === 'search') return '<b class="zz-ind-sweep"></b><b class="zz-ind-blip"></b>';
    if (kind === 'write') return '<b></b><b></b><b></b>';
    return '<b></b><b></b><b></b><b></b>';
  }

  function renderMsg(msg, bot) {
    const div = document.createElement('div');
    const isUser = msg.role === 'user';
    const isBot = msg.role === 'bot';
    const botObj = isBot ? (bot || (S.bots || []).find(b => b.id === msg.botId) || null) : null;
    div.className = 'msg ' + (isUser ? 'user' : 'grok') + (isBot ? ' bot-msg' : '') + (msg.live ? ' streaming' : '') + (msg.failed ? ' failed' : '');
    if (msg.id) div.dataset.mid = msg.id;
    let avInner;
    if (isUser) avInner = (msg.senderName && msg.senderName !== S.userName) ? esc(msg.senderName[0].toUpperCase()) : userAvatarHTML(30);
    else if (botObj && typeof face === 'function') avInner = face(botObj.color || '#eb4699', 30);
    else avInner = IC.grokLogo;
    const av = `<div class="avatar"${isUser ? '' : (botObj ? ' style="background:none;padding:0"' : ' style="padding:4px;background:var(--bg-fill2)"')}>${avInner}</div>`;
    let inner = '';
    if (isUser && msg.senderName && msg.senderName !== S.userName) inner += `<div class="who-tag">${esc(msg.senderName)}</div>`;
    if (isBot && msg.who) inner += `<div class="who-tag">${esc(msg.who)}</div>`;
    if (isUser && Array.isArray(msg.atts) && msg.atts.length) {
      inner += `<div class="zz-msg-atts">` + msg.atts.map(a => `<div class="zz-msg-att">${a.isImage && a.dataUrl ? `<img src="${esc(a.dataUrl)}" alt="">` : IC.file}<span>${esc(a.name)}</span></div>`).join('') + `</div>`;
    }
    if (msg.reasoning) inner += `<details class="zz-reason"><summary>استدلال مدل</summary><div class="zz-reason-body">${esc(msg.reasoning)}</div></details>`;
    if (msg.text || msg.live) inner += `<div class="bub md" dir="${zDir(msg.text)}">${msg.text ? zMd(msg.text) : ''}</div>`;
    if (Array.isArray(msg.steps) && msg.steps.length) inner += `<div class="zz-tools">${msg.steps.map(toolCard).join('')}</div>`;
    if (Array.isArray(msg.notices) && msg.notices.length) inner += msg.notices.map(n => `<div class="zz-notice">${esc(n)}</div>`).join('');
    if (msg.live) { const sk = statusKind(msg.status); inner += `<div class="zz-status"><span class="zz-ind zz-ind-${sk}" aria-hidden="true">${indicatorHTML(sk)}</span><span class="zz-status-txt">${esc(msg.status || zTr('در حال فکر کردن…'))}</span></div>`; }
    if (msg.stopped) inner += `<div class="zz-stopped">توسط کاربر متوقف شد</div>`;
    if (msg.usage && msg.usage.total_tokens) inner += `<div class="zz-usage">${msg.usage.prompt_tokens || 0} in · ${msg.usage.completion_tokens || 0} out · ${msg.usage.total_tokens} tokens</div>`;
    if (isUser && (!msg.senderName || msg.senderName === S.userName)) {
      inner += `<div class="meta zz-user-meta">
        <button class="meta-btn" data-edit title="${zTr('ویرایش پیام')}">${IC.pencil} ${zTr('ویرایش')}</button>
        <button class="meta-btn" data-resend title="${zTr('ارسال مجدد پیام')}">${IC.refresh} ${zTr('ارسال مجدد')}</button>
      </div>`;
    }
    if (!isUser) {
      inner += `<div class="meta">
        <button class="meta-btn" data-copy title="کپی">${IC.copy} ${zTr('کپی')}</button>
        <button class="meta-btn" data-retry title="${zTr('تلاش دوباره')}">${IC.refresh} ${zTr('تلاش دوباره')}</button>
        <button class="meta-btn" data-vote="up">${IC.thumbup}</button>
        <button class="meta-btn" data-vote="down">${IC.thumbdown}</button>
        ${msg.providerName ? `<span class="zz-msg-prov" dir="ltr">${esc(msg.providerName)}</span>` : ''}
      </div>`;
    }
    div.innerHTML = `${av}<div class="body"${isUser ? ' dir="auto"' : ''}>${inner}</div>`;
    bindRich(div);
    const cp = div.querySelector('[data-copy]');
    if (cp) cp.onclick = () => { navigator.clipboard.writeText(msg.text || ''); toast('کپی شد'); };
    const votes = $$('[data-vote]', div), paint = () => votes.forEach(b => b.classList.toggle('done', msg.vote === b.dataset.vote));
    votes.forEach(b => b.onclick = () => { msg.vote = msg.vote === b.dataset.vote ? null : b.dataset.vote; paint(); save(); }); paint();
    const editB = div.querySelector('[data-edit]'); if (editB) editB.onclick = () => startEditUserMsg(div, msg);
    const resendB = div.querySelector('[data-resend]'); if (resendB) resendB.onclick = () => resendUserMsg(msg);
    const retryB = div.querySelector('[data-retry]'); if (retryB) retryB.onclick = () => retryAssistantMsg(msg);
    return div;
  }
  function startEditUserMsg(div, msg) {
    const bub = div.querySelector('.bub'); if (!bub) return;
    bub.innerHTML = `<div class="zz-edit-box"><textarea class="inp zz-edit-ta" dir="auto">${esc(msg.text || '')}</textarea><div class="zz-edit-actions"><button type="button" class="btn primary" data-edit-save>${zTr('ذخیره و ارسال')}</button><button type="button" class="btn ghost" data-edit-cancel>${zTr('انصراف')}</button></div></div>`;
    const ta = bub.querySelector('.zz-edit-ta');
    if (ta) { ta.focus(); try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) {} }
    const cancel = bub.querySelector('[data-edit-cancel]'); if (cancel) cancel.onclick = () => renderChat();
    const saveBtn = bub.querySelector('[data-edit-save]');
    if (saveBtn) saveBtn.onclick = () => {
      const val = (ta && ta.value || '').trim();
      if (!val) { toast(zTr('متن پیام خالی است')); return; }
      const chat = currentChat(); if (!chat) return;
      if (busy.has(chat.id)) { toast(zTr('تا رسیدن پاسخ یا توقف آن صبر کن')); return; }
      const idx = chat.msgs.indexOf(msg); if (idx < 0) return;
      msg.text = val;
      chat.msgs = chat.msgs.slice(0, idx + 1);
      save(); renderChat();
      sendChat(val, [], { regenerate: true });
    };
  }
  function resendUserMsg(msg) {
    const chat = currentChat(); if (!chat) return;
    if (busy.has(chat.id)) { toast(zTr('تا رسیدن پاسخ یا توقف آن صبر کن')); return; }
    const idx = chat.msgs.indexOf(msg); if (idx < 0) return;
    chat.msgs = chat.msgs.slice(0, idx + 1);
    save(); renderChat();
    sendChat(msg.text || '', [], { regenerate: true });
  }
  function retryAssistantMsg(msg) {
    const chat = currentChat(); if (!chat) return;
    if (busy.has(chat.id)) { toast(zTr('تا رسیدن پاسخ یا توقف آن صبر کن')); return; }
    const idx = chat.msgs.indexOf(msg); if (idx < 0) return;
    let ui = -1;
    for (let i = idx - 1; i >= 0; i--) { if (chat.msgs[i].role === 'user') { ui = i; break; } }
    if (ui < 0) { toast(zTr('پیام کاربری برای تلاش دوباره پیدا نشد')); return; }
    chat.msgs = chat.msgs.slice(0, ui + 1);
    save(); renderChat();
    sendChat(chat.msgs[ui].text || '', [], { regenerate: true });
  }
  window.renderMsg = renderMsg;

  function renderChat() {
    const chat = currentChat();
    if (!chat) { go('home'); return; }
    const st = $('#chat-stream');
    st.innerHTML = '';
    chat.msgs.forEach(m => st.appendChild(renderMsg(m)));
    if (busy.has(chat.id) && !chat.msgs.some(m => m.live)) st.appendChild(typingEl());
    try { window.__zzSyncStop && window.__zzSyncStop(); window.__zzTopRuns && window.__zzTopRuns(); } catch (e) {}
    if (S.settings.autoscroll) $('#chat-scroll').scrollTop = $('#chat-scroll').scrollHeight;
    const tb = $('#chat-title-btn'); if (tb) tb.textContent = chat.title;
    renderChatBanner();
  }
  window.renderChat = renderChat;

  function renderChatBanner() {
    const b = $('#chat-ctx-banner');
    const chat = currentChat();
    if (!b || !chat) return;
    const proj = S.projects.find(p => p.id === chat.projectId);
    const ws = chat.workspace || (proj && proj.workspace) || S.settings.workspace || '';
    b.style.display = 'flex';
    let html = '';
    if (chat.priv) html += `${IC.priv}<span>گفتگوی خصوصی — در تاریخچه ذخیره نمی‌شود</span>`;
    else if (proj) html += `${IC[proj.emoji] || IC.folder}<span>گفتگو در پروژه <b>${esc(proj.name)}</b></span>`;
    html += `<span class="zz-ws" title="${esc(ws || 'پوشه پیش‌فرض Zuzo')}">${IC.folder}<b>${esc(ws || 'workspace پیش‌فرض')}</b><button type="button" id="zz-ws-btn">${chat.workspace ? 'تغییر' : (proj && proj.workspace ? 'تغییر' : 'انتخاب')}</button></span>`;
    b.innerHTML = html;
    const btn = $('#zz-ws-btn', b);
    if (btn) btn.onclick = async () => {
      if (!HASZ) { toast('انتخاب پوشه فقط در نسخه دسکتاپ فعال است'); return; }
      const folder = await Z.pickFolder('انتخاب پوشه ورک‌اسپیس این گفتگو');
      if (!folder) return;
      chat.workspace = folder; save(); renderChatBanner(); toast('ورک‌اسپیس ذخیره شد');
    };
  }
  window.renderChatBanner = renderChatBanner;

  /* ============================================================
     attachments + composer
  ============================================================ */
  function fmtSize(n) { if (!n && n !== 0) return ''; if (n < 1024) return n + 'B'; if (n < 1048576) return (n / 1024).toFixed(0) + 'KB'; return (n / 1048576).toFixed(1) + 'MB'; }

  async function addAttachmentPath(key, p) {
    if (!HASZ || !p) return;
    if (atts[key].some(a => a.path === p)) return;
    const r = await Z.readAttachment(p);
    if (!r || !r.ok) { toast('خواندن فایل نشد: ' + ((r && r.error) || '')); return; }
    atts[key].push({ name: r.name, path: r.path, size: r.size, mime: r.mime, isImage: !!r.isImage, isText: !!r.isText, dataUrl: r.dataUrl || null, text: r.isText ? r.text : null });
    renderAtts(key); syncComposer(key);
  }

  function renderAtts(key) {
    const box = $('#' + key + '-atts'), list = atts[key] || [];
    box.style.display = list.length ? 'flex' : 'none';
    box.innerHTML = list.map((a, i) => `<div class="att-chip zz-att-chip">${a.isImage && a.dataUrl ? `<img src="${a.dataUrl}" alt="">` : IC.file}<span class="n" title="${esc(a.name)}">${esc(a.name)}${a.size ? ' · ' + fmtSize(a.size) : ''}</span><span class="x" data-rm="${i}">${IC.x}</span></div>`).join('');
    $$('[data-rm]', box).forEach(b => b.onclick = () => { list.splice(+b.dataset.rm, 1); renderAtts(key); syncComposer(key); });
  }
  window.renderAtts = renderAtts;

  async function triggerFileInput(page) {
    if (!HASZ) { toast('انتخاب فایل فقط در نسخه دسکتاپ فعال است'); return; }
    const paths = await Z.pickFiles();
    for (const p of (paths || [])) await addAttachmentPath(page, p);
  }
  window.triggerFileInput = triggerFileInput;

  function composerInit(key) {
    const cfg = COMP[key]; if (!cfg) return;
    const inp = $(cfg.input), send = $(cfg.send);
    if (!inp || inp.dataset.zzInit) { syncComposer(key); return; }
    inp.dataset.zzInit = '1';
    inp.addEventListener('input', () => syncComposer(key));
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send.click(); }
    });
    send.addEventListener('click', () => {
      const v = inp.value.trim();
      if (!v && !atts[key].length) return;
      if ((key === 'chat' && busy.has(S.activeChatId)) || (key === 'bot' && busy.has(S.activeBotId))) { toast('تا رسیدن پاسخ یا توقف آن صبر کن'); return; }
      const files = atts[key].slice();
      atts[key] = [];
      if (key === 'home') S.activeChatId = null;
      inp.value = ''; renderAtts(key); syncComposer(key);
      if (key === 'home' || key === 'chat') sendChat(v, files);
      if (key === 'bot') sendBotMsg([...files.map(f => 'فایل پیوست: ' + f.name), v].filter(Boolean).join('\n'));
    });
    // drag & drop real files
    const box = inp.closest('.input-box');
    if (box) {
      box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('zz-drop'); });
      box.addEventListener('dragleave', () => box.classList.remove('zz-drop'));
      box.addEventListener('drop', async e => {
        e.preventDefault(); box.classList.remove('zz-drop');
        const fs = [...(e.dataTransfer && e.dataTransfer.files || [])];
        if (!fs.length) return;
        if (!HASZ) { toast('افزودن فایل فقط در نسخه دسکتاپ فعال است'); return; }
        for (const f of fs) { const p = Z.getPathForFile(f); if (p) await addAttachmentPath(key, p); }
      });
    }
    // paste image from clipboard
    inp.addEventListener('paste', async e => {
      const items = [...((e.clipboardData && e.clipboardData.items) || [])];
      const img = items.find(it => it.kind === 'file' && it.type.startsWith('image/'));
      if (!img || !HASZ) return;
      const f = img.getAsFile(); if (!f) return;
      e.preventDefault();
      const dataUrl = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(f); });
      atts[key].push({ name: 'تصویر-کلیپ‌بورد-' + new Date().toLocaleTimeString('fa-IR').replace(/:/g, '') + '.png', path: null, size: f.size, mime: f.type, isImage: true, isText: false, dataUrl, text: null });
      renderAtts(key); syncComposer(key); toast('تصویر پیوست شد');
    });
    syncComposer(key);
  }
  window.composerInit = composerInit;

  /* ============================================================
     agent run (streaming)
  ============================================================ */
  const runs = new Map();
  if (HASZ) Z.onAgentEvent(ev => { const r = ev && runs.get(ev.runId); if (r) r.onEvent(ev); });

  function modeName(id) {
    const m = MODES.find(x => x.id === id);
    if (m) return m.name;
    if (id === 'build') return 'Build';
    return (S.settings.agent && S.settings.agent.mode) || 'Auto';
  }
  function resolveProvider(id) {
    const chatP = p => (p && !p.live ? p : null);
    const fallbackId = S.settings.defaultProvider || S.mode || 'auto';
    const chosen = chatP(getProvider(id));
    const def = chatP(getProvider(fallbackId));
    const p = chosen || def || S.providers.find(x => !x.live) || null;
    const modeId = MODES.some(m => m.id === id) ? id : (MODES.some(m => m.id === fallbackId) ? fallbackId : 'auto');
    const mode = modeName(modeId);
    return { provider: p, mode };
  }
  function buildUserContent(m) {
    const attsArr = Array.isArray(m.atts) ? m.atts : [];
    let text = m.text || '';
    for (const a of attsArr) {
      if (a.isText && a.text) text += `\n\n--- فایل پیوست: ${a.name} ---\n\`\`\`\n${String(a.text).slice(0, 30000)}\n\`\`\``;
      else if (!a.isImage) text += `\n\n[فایل پیوست: ${a.name}${a.path ? ' — مسیر: ' + a.path : ''}]`;
    }
    const imgs = attsArr.filter(a => a.isImage && a.dataUrl);
    if (imgs.length) {
      return [{ type: 'text', text: text || 'تصویر را بررسی کن.' }, ...imgs.map(a => ({ type: 'image_url', image_url: { url: a.dataUrl } }))];
    }
    return text;
  }
  function buildHistory(chat) {
    const out = [];
    for (const m of chat.msgs) {
      if (m.live || m.role === 'note') continue;
      if (m.role === 'user') {
        const c = buildUserContent(m);
        if (c && (!Array.isArray(c) || c.length)) out.push({ role: 'user', content: c });
      } else if (m.role === 'grok' && m.text && !m.failed) {
        out.push({ role: 'assistant', content: m.text });
      }
    }
    return out.slice(-30);
  }

  function liveRepaint(chat, msg) {
    if (S.activeChatId !== chat.id || document.body.dataset.page !== 'chat') return;
    const st = $('#chat-stream'); if (!st) return;
    let el = st.querySelector('.msg.streaming');
    if (!el) { el = renderMsg(msg); st.appendChild(el); }
    else {
      /* update only the parts that change while streaming (fast path) */
      const body = el.querySelector('.body');
      const bub = el.querySelector('.bub');
      if (bub) { bub.setAttribute('dir', zDir(msg.text || '')); if (msg.text) { bub.innerHTML = zMd(msg.text); bindRich(bub); } }
      if (msg.reasoning) {
        let rsn = el.querySelector('.zz-reason');
        if (!rsn && body) {
          const b = el.querySelector('.bub');
          if (b) b.insertAdjacentHTML('beforebegin', `<details class="zz-reason"><summary>${typeof tr === 'function' ? tr('استدلال مدل') : 'استدلال مدل'}</summary><div class="zz-reason-body"></div></details>`);
          rsn = el.querySelector('.zz-reason');
        }
        const rb = el.querySelector('.zz-reason-body'); if (rb) rb.textContent = msg.reasoning;
      }
      const stx = el.querySelector('.zz-status-txt'); if (stx) stx.textContent = msg.status || '';
      const ind = el.querySelector('.zz-status .zz-ind'); if (ind) { const sk = statusKind(msg.status); ind.className = 'zz-ind zz-ind-' + sk; ind.innerHTML = indicatorHTML(sk); }
      const tools = el.querySelector('.zz-tools');
      const toolsHtml = (msg.steps && msg.steps.length) ? msg.steps.map(toolCard).join('') : '';
      if (tools) { tools.style.display = toolsHtml ? '' : 'none'; if (toolsHtml) tools.innerHTML = toolsHtml; }
      else if (toolsHtml) { if (body) body.insertAdjacentHTML('beforeend', `<div class="zz-tools">${toolsHtml}</div>`); }
      if (Array.isArray(msg.notices) && msg.notices.length) {
        let nbox = el.querySelector('.zz-notices');
        if (!nbox && body) { body.insertAdjacentHTML('beforeend', '<div class="zz-notices"></div>'); nbox = el.querySelector('.zz-notices'); }
        if (nbox) nbox.innerHTML = msg.notices.map(n => `<div class="zz-notice">${esc(n)}</div>`).join('');
      }
    }
    if (S.settings.autoscroll) { const sc = $('#chat-scroll'); if (sc) sc.scrollTop = sc.scrollHeight; }
  }

  function setStopButton(show, runId) {
    const btn = $('#zz-stop');
    if (!btn) return;
    btn.classList.toggle('show', !!show);
    btn.dataset.run = runId || '';
  }

  window.zzNotify = function zzNotify(title, body, kind) {
    const soundOn = !!(S && S.settings && S.settings.sound);
    if (soundOn) { try { beep(false, kind || 'notify'); } catch (e) {} }
    if (HASZ && Z.notify) { try { Z.notify(title, body, { silent: soundOn }); } catch (e) {} }
  };

  window.sendChat = async function sendChat(text, files, opts) {
    opts = opts || {};
    text = (text || '').trim();
    files = Array.isArray(files) ? files : [];
    if (!opts.regenerate && !text && !files.length) return;
    const bg = !!opts.background;
    let chat = opts.chatId ? S.chats.find(c => c.id === opts.chatId) : currentChat();
    if (!chat) {
      if (opts.regenerate) return;
      const titleSrc = text || (files[0] && files[0].name) || 'گفتگوی جدید';
      chat = { id: uid(), title: titleSrc.slice(0, 40) + (titleSrc.length > 40 ? '…' : ''), pinned: false, projectId: S.pendingProject || null, priv: S.privateMode, createdAt: now(), msgs: [], provider: S.settings.defaultProvider || S.mode };
      S.chats.push(chat); S.activeChatId = chat.id; S.pendingProject = null;
      S.openTabs = Array.isArray(S.openTabs) ? S.openTabs : [];
      if (!S.openTabs.includes(chat.id)) S.openTabs.push(chat.id);
      renderSidebar();
    }
    const id = chat.id;
    if (busy.has(id)) return;
    let userMsg;
    if (opts.regenerate) {
      let ui = -1;
      for (let i = chat.msgs.length - 1; i >= 0; i--) { if (chat.msgs[i].role === 'user') { ui = i; break; } }
      if (ui < 0) return;
      userMsg = chat.msgs[ui];
      chat.msgs = chat.msgs.slice(0, ui + 1);
      if (text) userMsg.text = text;
      save();
    } else {
      userMsg = { role: 'user', text, atts: files.map(f => ({ name: f.name, size: f.size, mime: f.mime, isImage: !!f.isImage, isText: !!f.isText, dataUrl: f.isImage ? f.dataUrl : null, text: f.isText ? String(f.text || '').slice(0, 30000) : null, path: f.path || null })) };
      chat.msgs.push(userMsg);
      beep(false, 'send');
    }
    const proj = S.projects.find(p => p.id === chat.projectId);
    const useServer = !!(HASZ && S.server && S.server.connected && Z.serverChat);
    const rp = resolveProvider(chat.provider || S.settings.defaultProvider);
    const srvLabel = useServer ? ('Server' + (S.server.name ? ' · ' + S.server.name : '') + (S.server.model ? ' · ' + S.server.model : '')) : '';
    const msg = { role: 'grok', id: 'm_' + uid(), text: '', reasoning: '', steps: [], notices: [], status: 'در حال فکر کردن…', live: true, createdAt: now(), providerName: useServer ? srvLabel : (rp.provider ? rp.provider.name + (rp.provider.model ? ' · ' + rp.provider.model : '') : '') };
    busy.add(id);
    const runId = 'run_' + id + '_' + now();
    const chatMsgs = chat.msgs.slice(0, -0); // includes user msg; placeholder added after history build

    if (!useServer && (!rp.provider || !rp.provider.baseUrl)) {
      msg.live = false; msg.failed = true;
      msg.text = '⚠️ هنوز پرووایدری تنظیم نشده است.\n\nاز **تنظیمات ← چت ← پرووایدرها** یک سرویس سازگار با OpenAI اضافه کن (OpenAI، OpenRouter، Groq، Ollama یا LM Studio).';
      chat.msgs.push(msg); busy.delete(id); save();
      if (!bg) { go('chat'); renderChat(); } else if (S.activeChatId === id) renderChat();
      return;
    }
    chat.msgs.push(msg);
    save();
    if (!bg) { renderChat(); go('chat'); } else if (S.activeChatId === id) renderChat();
    const sc = $('#chat-scroll'); if (sc) sc.scrollTop = sc.scrollHeight;

    let raf = null, lastPaint = 0;
    const paint = () => { raf = null; lastPaint = performance.now(); liveRepaint(chat, msg); };
    const schedule = () => {
      if (raf) return;
      const wait = Math.max(0, 60 - (performance.now() - lastPaint));
      if (wait > 4) raf = setTimeout(paint, wait); else raf = requestAnimationFrame(paint);
    };
    const onEvent = ev => {
      if (ev.type === 'delta') { msg.text += ev.text || ''; schedule(); }
      else if (ev.type === 'reason') { msg.reasoning = (msg.reasoning || '') + (ev.text || ''); schedule(); }
      else if (ev.type === 'status') { msg.status = ev.text || msg.status; schedule(); }
      else if (ev.type === 'tool_start') { msg.steps.push({ id: ev.id, name: ev.name, args: ev.args || {}, running: true }); msg.status = (TOOL_LABEL[ev.name] || ev.name) + '…'; schedule(); }
      else if (ev.type === 'tool_end') {
        const t = msg.steps.find(s => s.id === ev.id) || msg.steps[msg.steps.length - 1];
        if (t) { t.running = false; t.ok = ev.ok; t.result = ev.result; t.ms = ev.ms; }
        schedule();
      } else if (ev.type === 'notice') { msg.notices.push(ev.text); schedule(); }
      else if (ev.type === 'usage') { msg.usage = ev.usage; schedule(); }
      else if (ev.type === 'start' && ev.sessionId) { chat.serverSessionId = ev.sessionId; }
    };
    runs.set(runId, { chatId: id, msg, onEvent, runId });
    setStopButton(true, runId);
    try { window.__zzTopRuns && window.__zzTopRuns(); } catch (e) {}
    if (!bg) { go('chat'); renderChat(); }

    const a = S.settings.agent || {};
    const workspace = chat.workspace || (proj && proj.workspace) || S.settings.workspace || undefined;
    const projectCtx = proj ? { name: proj.name || '', desc: proj.desc || '', instructions: proj.instructions || '', workspace: proj.workspace || '' } : null;
    let result = null;
    try {
      if (useServer) {
        result = await Z.serverChat({
          runId,
          sessionId: chat.serverSessionId || undefined,
          messages: buildHistory(chat),
          provider: S.server.provider || undefined,
          model: S.server.model || undefined,
          workspace,
          autoApproveCommands: !!a.autoApproveCommands,
          platform: 'desktop',
        });
      } else {
        result = await Z.agentRun({
          runId,
          provider: rp.provider,
          workspace,
          messages: buildHistory(chat),
          config: {
            mode: rp.mode,
            loadMemory: true,
            skills: S.skills || [],
            project: projectCtx,
            agentSettings: {
              maxSteps: Number(a.maxSteps) || 12,
              autoApproveCommands: !!a.autoApproveCommands,
              webEnabled: a.webEnabled !== false && S.plugins.web !== false,
              memoryEnabled: S.plugins.memory !== false,
              fileToolsEnabled: S.plugins.files !== false,
              terminalEnabled: a.terminalEnabled !== false,
              fastChat: a.fastChat !== false,
              language: a.language || 'auto',
              persona: a.persona || '',
              systemPrompt: a.systemPrompt || '',
            },
          },
        });
      }
    } catch (e) { result = { ok: false, error: e.message || String(e) }; }
    await new Promise(r => setTimeout(r, 100));
    runs.delete(runId);
    const am = $('#modal');
    if (am && am.dataset.approvalId && am.dataset.approvalRun === runId) closeModal();
    try { window.__zzSyncStop && window.__zzSyncStop(); window.__zzTopRuns && window.__zzTopRuns(); } catch (e) {}
    if (raf) { clearTimeout(raf); cancelAnimationFrame(raf); }
    msg.live = false;
    msg.status = '';
    msg.steps.forEach(t => { if (t.running) { t.running = false; t.ok = false; t.result = t.result || 'متوقف شد'; } });
    if (result && result.ok) {
      if (result.text) msg.text = result.text;
      if (result.reasoning) msg.reasoning = result.reasoning;
      if (result.usage) msg.usage = result.usage;
      msg.stopped = !!result.stopped;
      if (result.stopped && !msg.text) msg.text = '_توقف داده شد._';
    } else if (result && result.stopped) {
      msg.stopped = true; if (!msg.text) msg.text = '_توقف داده شد._';
    } else {
      msg.failed = true;
      const err = (result && result.error) || 'خطای ناشناخته';
      msg.text = (msg.text ? msg.text + '\n\n' : '') + '⚠️ خطا: ' + err;
    }
    busy.delete(id);
    save();
    const ok = !!(result && result.ok);
    if (ok) beep(false, msg.stopped ? 'warning' : 'reply');
    else if (result && result.stopped) beep(false, 'warning');
    else beep(false, 'error');
    if (S.activeChatId === id) renderChat();
    if (S.settings.notifyWin !== false && document.hidden && HASZ) {
      try {
        const title = chat.title || 'Zuzo';
        const preview = String(msg.text || '').replace(/\s+/g, ' ').trim().slice(0, 120);
        const body = preview || zTr('پاسخ آماده شد') || 'Reply ready';
        if (window.zzNotify) window.zzNotify(title, body, ok ? 'reply' : 'error');
        else Z.notify(title, body);
      } catch (e) {}
    }
  };

  function bindStopButton() {
    let btn = $('#zz-stop');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'zz-stop'; btn.type = 'button'; btn.innerHTML = '<i></i><span>توقف</span>';
      const inner = $('#page-chat .chat-comp .inner'); if (inner) inner.prepend(btn);
    }
    btn.onclick = () => {
      const rid = btn.dataset.run; if (!rid) return;
      if (HASZ) Z.agentAbort(rid);
      const am = $('#modal');
      if (am && am.dataset.approvalId && am.dataset.approvalRun === rid) closeModal();
      toast('در حال توقف…');
    };
  }

  /* approval modal */
  if (HASZ) Z.onApproval(info => {
    try { beep(false, 'approval'); } catch (e) {}
    if (document.hidden && S.settings.notifyWin !== false) { try { if (window.zzNotify) window.zzNotify('Zuzo', zTr('تأیید اجرای دستور لازم است'), 'approval'); } catch (e) {} }
    openModal(`
      <div class="m-hd"><h3>تأیید اجرای دستور</h3></div>
      <div class="m-bd">
        <p>Zuzo می‌خواهد این دستور را روی سیستم تو اجرا کند:</p>
        <div class="zz-cmd" dir="ltr">${esc(info.command || '')}</div>
        <div class="zz-approve-meta">cwd: ${esc(info.cwd || '')}${info.timeout ? ' · timeout: ' + info.timeout + 's' : ''}</div>
        <p class="zz-hint">اگر به این دستور اطمینان ندارید، آن را رد کنید.</p>
      </div>
      <div class="m-ft">
        <button class="btn ghost" id="zz-ap-no">رد کردن</button>
        <button class="btn primary" id="zz-ap-yes">اجرا کن</button>
      </div>`, m => {
      m.dataset.approvalId = info.approvalId;
      m.dataset.approvalRun = info.runId || '';
      const done = ok => { m.removeAttribute('data-approval-id'); m.removeAttribute('data-approval-run'); Z.approvalResult(info.approvalId, ok); closeModal(); };
      $('#zz-ap-no', m).onclick = () => done(false);
      $('#zz-ap-yes', m).onclick = () => done(true);
    });
  });

  /* topbar: stop button belongs to the active chat only (several chats can run at once) */
  window.__zzSyncStop = function () {
    const id = S.activeChatId;
    const r = id ? [...runs.values()].find(x => x.chatId === id) : null;
    setStopButton(!!r, r ? r.runId : '');
  };
  /* topbar: running chat tabs (click to switch) */
  window.__zzTopRuns = function () {
    const box = document.getElementById('tb-runs'); if (!box) return;
    const active = document.body.dataset.page === 'chat' ? S.activeChatId : null;
    const list = S.chats.filter(c => busy.has(c.id));
    const key = list.map(c => c.id + (c.id === active ? '*' : '')).join('|');
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.innerHTML = list.map(c => `<button type="button" class="tb-run ${c.id === active ? 'on' : ''}" data-run-chat="${esc(c.id)}" title="${esc(c.title)}"><i></i><span>${esc(c.title)}</span></button>`).join('');
    $$('[data-run-chat]', box).forEach(b => b.onclick = () => { if (typeof openChat === 'function') openChat(b.dataset.runChat); });
  };

  /* expose for the second part */
  window.ZZ = { HASZ, Z, MARK, defaultState, mergeState, save, load, zMd, renderMsg, renderChat, renderChatBanner, fmtSize, addAttachmentPath, renderAtts, triggerFileInput, composerInit, bindStopButton, resolveProvider, modeName };
})();
