(function () {
  'use strict';

  /* ============================================================
     ICONS + SMALL HELPERS
  ============================================================ */
  const svg = (d, extra) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${extra || ''}>${d}</svg>`;
  const IC = {
    chat: svg('<path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 1 1 21 11.5z"/>'),
    live: svg('<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5 10.5v1a7 7 0 0 0 14 0v-1M12 18.5v3M8.5 21.5h7"/>'),
    studio: svg('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>'),
    settings: svg('<path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.36a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.64 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.64 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.64h.09A1.7 1.7 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.36 9v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>'),
    history: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
    send: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'),
    stop: svg('<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none"/>'),
    copy: svg('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    share: svg('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'),
    trash: svg('<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>'),
    edit: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>'),
    check: svg('<path d="M20 6 9 17l-5-5"/>'),
    chevron: svg('<path d="m6 9 6 6 6-6"/>'),
    image: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>'),
    camera: svg('<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="4"/>'),
    gallery: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="8" cy="9" r="1.3"/>'),
    wand: svg('<path d="m15 4 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2zM4 20l9-9M14 7l3 3"/><path d="M6 4v3M4.5 5.5h3M18 17v3M16.5 18.5h3"/>'),
    book: svg('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'),
    key: svg('<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 8.8-8.8M17 6l2.5 2.5M14 9l2 2"/>'),
    eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: svg('<path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.1 6.1A17.4 17.4 0 0 0 2 12s3.6 7 10 7a10.5 10.5 0 0 0 4.3-.9"/>'),
    refresh: svg('<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12A9 9 0 0 1 18.5 5.8L21 8"/><path d="M3 21v-5h5M21 3v5h-5"/>'),
    speaker: svg('<path d="M11 5 6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
    speakerOff: svg('<path d="M11 5 6 9H2v6h4l5 4V5zM22 9l-6 6M16 9l6 6"/>'),
    keyboard: svg('<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M9 13h6M7 16h10"/>'),
    phoneOff: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9z"/><path d="M2 2l20 20"/>'),
    bolt: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>'),
    code: svg('<path d="m8 6-6 6 6 6M16 6l6 6-6 6M14 4l-4 16"/>'),
    palette: svg('<path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4.5 4H16a2 2 0 0 0-1.5 3.3c.5.6.8 1.3.8 1.9 0 .9-.7 1.8-3.3 1.8z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16.5" cy="10.5" r="1"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    lock: svg('<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    monitor: svg('<rect x="2" y="3" width="20" height="14" rx="3"/><path d="M8 21h8M12 17v4"/>'),
    volume: svg('<path d="M11 5 6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7"/>'),
    activity: svg('<path d="M22 12h-4l-3 8-6-16-3 8H2"/>'),
    heart: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z"/>'),
    layers: svg('<path d="m12 2 9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5"/>'),
    arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    download: svg('<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>'),
    globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
    sparkle: svg('<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3zM19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14z"/>'),
    pin: svg('<path d="M12 17v5M8 3h8l-1 6 3 3H6l3-3-1-6z"/>'),
    play: svg('<path d="m7 4 12 8-12 8V4z"/>'),
    more: svg('<circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.2" fill="currentColor" stroke="none"/>')
  };

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const native = () => window.ZuzoNative || null;
  const isNative = () => !!window.ZuzoNative;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  function toast(msg, ms) {
    const root = $('#toast-root'); if (!root) return;
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; el.style.transition = '.25s'; setTimeout(() => el.remove(), 280); }, ms || 2300);
  }
  function haptic(ms) {
    try { if (STATE.settings.haptics && native() && native().vibrate) native().vibrate(ms || 12); } catch (e) {}
  }
  function copyText(text) {
    haptic(10);
    try {
      if (native() && native().copyText) { native().copyText(String(text || '')); return; }
    } catch (e) {}
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(String(text || '')).then(() => toast(t('کپی شد', 'Copied'))).catch(() => toast(t('کپی ناموفق بود', 'Copy failed')));
    else toast(t('کپی ناموفق بود', 'Copy failed'));
  }
  function shareText(text, title) {
    haptic(10);
    try { if (native() && native().shareText) { native().shareText(String(text || '')); return; } } catch (e) {}
    if (navigator.share) navigator.share({ title: title || 'Zuzo', text: String(text || '') }).catch(() => {});
    else copyText(text);
  }
  function shareImage(dataUrl, text) {
    haptic(10);
    try { if (native() && native().shareImage && dataUrl && dataUrl.startsWith('data:')) { native().shareImage(dataUrl, text || ''); return; } } catch (e) {}
    shareText((text ? text + '\n' : '') + (dataUrl || ''), 'Zuzo');
  }

  /* ============================================================
     STATE
  ============================================================ */
  const STORE_KEY = 'zuzo.mobile.v1';
  const ACCENTS = {
    violet: { a: '#A78BFA', b: '#F472B6', rgb: '167,139,250', fa: 'بنفش', en: 'Violet' },
    rose: { a: '#FB7185', b: '#F59E0B', rgb: '251,113,133', fa: 'رز', en: 'Rose' },
    ocean: { a: '#60A5FA', b: '#A78BFA', rgb: '96,165,250', fa: 'اقیانوس', en: 'Ocean' },
    teal: { a: '#2DD4BF', b: '#60A5FA', rgb: '45,212,191', fa: 'فیروزه', en: 'Teal' },
    amber: { a: '#FBBF24', b: '#FB7185', rgb: '251,191,36', fa: 'کهربا', en: 'Amber' },
    lime: { a: '#A3E635', b: '#34D399', rgb: '163,230,53', fa: 'لیمویی', en: 'Lime' }
  };
  const AVATARS = ['avatar-01', 'avatar-02', 'avatar-03', 'avatar-04'];
  const PROVIDER_PRESETS = [
    { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', imageModel: 'gpt-image-1', color: '#10A37F', letter: 'O' },
    { id: 'openrouter', name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini', color: '#6366F1', letter: 'R' },
    { id: 'groq', name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', color: '#F55036', letter: 'G' },
    { id: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', color: '#4D6BFE', letter: 'D' },
    { id: 'ollama', name: 'Ollama (LAN)', baseUrl: 'http://192.168.1.10:11434/v1', model: 'qwen3.5:0.8b', apiKey: 'ollama', local: true, color: '#94A3B8', letter: 'L' },
    { id: 'custom', name: 'سفارشی', baseUrl: '', model: '', color: '#A78BFA', letter: '+' }
  ];

  function freshState() {
    return {
      version: 1,
      settings: {
        userName: '', name: '', avatar: 'avatar-01', accent: 'violet', theme: 'dark', uiLang: 'fa', replyLang: 'auto',
        persona: '', memory: '', autoSpeak: false, ttsRate: 1.0, haptics: true, onboarded: false,
        defaultProviderId: '', visionProviderId: '', liveProviderId: '', imageProviderId: '', imageModel: ''
      },
      providers: [],
      chats: [{ id: 'main', title: 'گفتگوی اصلی', createdAt: Date.now(), updatedAt: Date.now(), messages: [] }],
      activeChatId: 'main',
      artifacts: [],
      live: { lang: 'auto', autoListen: true, speaker: true },
      studio: { tab: 'vision', createPrompt: '', createStyle: 'cinematic', createRatio: '1:1' }
    };
  }
  let STATE = freshState();
  const RUNTIME = {
    tab: 'chat', busy: false, streamingMsgId: null, attach: null, dictating: false, dictMode: '',
    live: { active: false, state: 'idle', partial: '', level: 0, thinking: false, speaking: false, stream: null, ttsQueue: 0, spokenLen: 0, liveAnswer: '', textOpen: false, viz: 0 },
    studioImage: '', visionBusy: false, visionResult: '', visionError: '', createBusy: false, createImage: '', createError: '', createText: '',
    sheets: [], activeStream: null
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      const base = freshState();
      STATE = Object.assign(base, parsed);
      STATE.settings = Object.assign(base.settings, parsed.settings || {});
      STATE.live = Object.assign(base.live, parsed.live || {});
      STATE.studio = Object.assign(base.studio, parsed.studio || {});
      STATE.providers = Array.isArray(parsed.providers) ? parsed.providers : [];
      STATE.artifacts = Array.isArray(parsed.artifacts) ? parsed.artifacts : [];
      STATE.chats = Array.isArray(parsed.chats) && parsed.chats.length ? parsed.chats : base.chats;
      if (!STATE.chats.some(c => c.id === STATE.activeChatId)) STATE.activeChatId = STATE.chats[0].id;
      if (!AVATARS.includes(STATE.settings.avatar)) STATE.settings.avatar = 'avatar-01';
      if (!ACCENTS[STATE.settings.accent]) STATE.settings.accent = 'violet';
    } catch (e) { STATE = freshState(); }
  }
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(STATE)); }
    catch (e) {
      try {
        const slim = JSON.parse(JSON.stringify(STATE));
        slim.chats.forEach(c => c.messages.forEach(m => { if (m.image) m.image = ''; }));
        localStorage.setItem(STORE_KEY, JSON.stringify(slim));
      } catch (e2) {}
    }
  }

  /* ============================================================
     I18N / THEME / AVATAR
  ============================================================ */
  function isFa() { return STATE.settings.uiLang !== 'en'; }
  function t(fa, en) { return isFa() ? fa : en; }
  function assistantName() { return (STATE.settings.name || '').trim() || 'Zuzo'; }
  function avatarSrc(av) { return 'assets/avatars/' + (AVATARS.includes(av) ? av : 'avatar-01') + '.jpg'; }
  function accentDef() { return ACCENTS[STATE.settings.accent] || ACCENTS.violet; }
  function resolvedTheme() {
    if (STATE.settings.theme === 'system') {
      try { return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; } catch (e) { return 'dark'; }
    }
    return STATE.settings.theme === 'light' ? 'light' : 'dark';
  }
  function applyTheme() {
    const th = resolvedTheme();
    document.body.dataset.theme = th;
    const ac = accentDef();
    document.body.style.setProperty('--accent', ac.a);
    document.body.style.setProperty('--accent-2', ac.b);
    document.body.style.setProperty('--accent-rgb', ac.rgb);
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', th === 'light' ? '#F6F1E8' : '#09080D');
    try { if (native() && native().setSystemBars) native().setSystemBars(th === 'light' ? '#F6F1E8' : '#09080D', th === 'light'); } catch (e) {}
  }
  function applyLang() {
    document.documentElement.lang = isFa() ? 'fa' : 'en';
    document.documentElement.dir = isFa() ? 'rtl' : 'ltr';
  }
  function greetingText() {
    const h = new Date().getHours();
    const fa = h < 5 ? 'شب بخیر' : h < 12 ? 'صبح بخیر' : h < 17 ? 'ظهر بخیر' : h < 21 ? 'عصر بخیر' : 'شب بخیر';
    const en = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    return isFa() ? fa : en;
  }
  function timeAgo(ts) {
    const d = Date.now() - (ts || 0);
    if (d < 60000) return t('همین حالا', 'just now');
    if (d < 3600000) return t(Math.floor(d / 60000) + ' دقیقه پیش', Math.floor(d / 60000) + 'm ago');
    if (d < 86400000) return t(Math.floor(d / 3600000) + ' ساعت پیش', Math.floor(d / 3600000) + 'h ago');
    return new Date(ts).toLocaleDateString(isFa() ? 'fa-IR' : 'en-US', { month: 'short', day: 'numeric' });
  }

  /* ============================================================
     PROVIDERS + CAPABILITIES
  ============================================================ */
  function modelCaps(p) {
    const raw = p || {};
    const text = ((raw.model || '') + ' ' + (raw.name || '') + ' ' + (raw.baseUrl || '')).toLowerCase();
    const vision = /(gpt-4o|gpt-4\.1|gpt-4-turbo|gpt-4-vision|claude-3|claude-4|claude-sonnet|claude-opus|gemini|vision|llava|qwen[^ ]*vl|vl-|pixtral|llama[^ ]*vision|moondream|minicpm-v|gemma[^ ]*3|internvl)/.test(text);
    const audio = /(whisper|tts|audio|speech|voice|realtime|transcribe)/.test(text) || !!(raw.sttModel || raw.ttsModel);
    const coding = /(code|coder|deepseek|devstral|starcoder)/.test(text);
    const image = !!(raw.imageModel && String(raw.imageModel).trim()) || /(dall-e|gpt-image|flux|imagen|stable|sdxl)/.test(text);
    return { vision, audio, coding, image, chat: true };
  }
  function usableProviders() { return (STATE.providers || []).filter(p => p && p.baseUrl && p.model); }
  function providerById(id) { return STATE.providers.find(p => p.id === id) || null; }
  function resolveProvider(mode) {
    const list = usableProviders();
    if (!list.length) return null;
    if (mode === 'vision') {
      const picked = providerById(STATE.settings.visionProviderId);
      if (picked && picked.baseUrl && picked.model) return picked;
      const def = providerById(STATE.settings.defaultProviderId);
      if (def && modelCaps(def).vision) return def;
      return list.find(p => modelCaps(p).vision) || def || list[0];
    }
    if (mode === 'live') {
      const picked = providerById(STATE.settings.liveProviderId);
      if (picked && picked.baseUrl && picked.model) return picked;
      const def = providerById(STATE.settings.defaultProviderId);
      if (def) return def;
      return list.find(p => modelCaps(p).audio) || list[0];
    }
    if (mode === 'image') {
      const picked = providerById(STATE.settings.imageProviderId);
      if (picked && modelCaps(picked).image) return picked;
      const withImg = list.find(p => modelCaps(p).image);
      if (withImg) return withImg;
      return providerById(STATE.settings.defaultProviderId) || list[0];
    }
    const picked = providerById(STATE.settings.defaultProviderId);
    return picked || list[0];
  }
  function providerLabel(p) {
    if (!p) return t('افزودن پرووایدر', 'Add provider');
    return (p.name || 'Provider') + (p.model ? ' · ' + p.model : '');
  }
  function endpoint(base, path) {
    let b = String(base || '').trim().replace(/\/+$/, '');
    if (!b) return '';
    return b + path;
  }
  function authHeaders(p, json) {
    const h = {};
    if (json) h['Content-Type'] = 'application/json';
    if (p && p.apiKey) h['Authorization'] = 'Bearer ' + p.apiKey;
    if (p && /openrouter\.ai/i.test(p.baseUrl || '')) { h['HTTP-Referer'] = 'https://zuzo.app'; h['X-Title'] = 'Zuzo Mobile'; }
    return h;
  }

  /* ============================================================
     HTTP BRIDGE (native + browser fallback) + STREAMING
  ============================================================ */
  let httpSeq = 0;
  const pendingReq = new Map();
  const pendingStreams = new Map();

  function httpRequest(method, url, headers, body) {
    return new Promise((resolve, reject) => {
      const id = 'r' + (++httpSeq);
      const bodyStr = body == null ? null : (typeof body === 'string' ? body : JSON.stringify(body));
      if (native() && native().httpRequest) {
        pendingReq.set(id, { resolve, reject });
        try { native().httpRequest(id, method, url, JSON.stringify(headers || {}), bodyStr); }
        catch (e) { pendingReq.delete(id); reject(e); }
      } else {
        fetch(url, { method, headers: headers || {}, body: method === 'GET' ? undefined : bodyStr })
          .then(async r => resolve({ status: r.status, body: await r.text() }))
          .catch(e => reject(e));
      }
    });
  }
  window.__nativeHttpDone = (id, status, body) => {
    const p = pendingReq.get(id);
    if (p) { pendingReq.delete(id); p.resolve({ status, body }); }
  };
  window.__nativeHttpError = (id, msg) => {
    const p = pendingReq.get(id);
    if (p) { pendingReq.delete(id); p.reject(new Error(msg || 'network error')); }
  };
  window.__nativeHttpChunk = (id, chunk) => {
    const s = pendingStreams.get(id);
    if (s) s.onChunk(chunk);
  };
  window.__nativeHttpDoneStream = null;

  function streamChat(provider, messages, opts, onDelta) {
    opts = opts || {};
    return new Promise((resolve) => {
      const id = 's' + (++httpSeq);
      const url = endpoint(provider.baseUrl, '/chat/completions');
      const headers = authHeaders(provider, true);
      const payload = {
        model: provider.model,
        messages,
        stream: true,
        temperature: opts.temperature == null ? 0.75 : opts.temperature,
        max_tokens: opts.maxTokens || 1400
      };
      const bodyStr = JSON.stringify(payload);
      let buffer = '', answer = '', finished = false, aborted = false;
      let controller = null;
      const stream = {
        id, aborted: false,
        abort() {
          if (stream.aborted) return;
          stream.aborted = true; aborted = true;
          if (native() && native().httpAbort) { try { native().httpAbort(id); } catch (e) {} }
          if (controller) { try { controller.abort(); } catch (e) {} }
          finish({ ok: true, text: answer, aborted: true });
        }
      };
      function finish(res) {
        if (finished) return; finished = true;
        pendingStreams.delete(id);
        if (RUNTIME.activeStream === stream) RUNTIME.activeStream = null;
        resolve(res);
      }
      function handleLine(line) {
        if (!line) return;
        if (!line.startsWith('data:')) return;
        const data = line.slice(5).trim();
        if (!data) return;
        if (data === '[DONE]') { finish({ ok: true, text: answer }); return; }
        try {
          const j = JSON.parse(data);
          if (j.error) {
            const msg = typeof j.error === 'string' ? j.error : (j.error.message || JSON.stringify(j.error));
            finish({ ok: false, error: msg });
            return;
          }
          const choice = j.choices && j.choices[0];
          const delta = choice && (choice.delta || choice.message);
          let content = delta && delta.content;
          if (Array.isArray(content)) content = content.map(x => x && x.text ? x.text : '').join('');
          if (content) { answer += content; if (onDelta) { try { onDelta(content, answer); } catch (e) {} } }
        } catch (e) {}
      }
      function feed(text) {
        if (!text) return;
        buffer += text;
        let idx;
        while ((idx = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, idx).replace(/\r$/, '');
          buffer = buffer.slice(idx + 1);
          handleLine(line);
          if (finished) return;
        }
      }
      RUNTIME.activeStream = stream;
      pendingStreams.set(id, {
        onChunk(chunk) { if (!aborted) feed(chunk); },
        onDone() { if (!finished) finish({ ok: true, text: answer }); },
        onError(msg) { if (!finished) finish({ ok: false, error: formatError(msg) }); }
      });
      // override native done/error for streams
      const prevDone = window.__nativeHttpDone;
      const prevErr = window.__nativeHttpError;
      if (native() && native().httpStream) {
        // route stream callbacks via dedicated wrappers stored on window
        window.__nativeStreamDone = (sid, status, body) => {
          const s = pendingStreams.get(sid);
          if (!s) return;
          if (!s._doneWrapped) {
            if (!aborted) feed(buffer ? '\n' : '');
            if (!finished) finish({ ok: true, text: answer });
          }
        };
        window.__nativeStreamError = (sid, msg) => {
          const s = pendingStreams.get(sid);
          if (!s || finished) return;
          finish({ ok: false, error: formatError(msg) });
        };
        // Native bridge calls __nativeHttpChunk/__nativeHttpDone/__nativeHttpError; make those stream-aware:
        const originalDone = window.__nativeHttpDone;
        const originalError = window.__nativeHttpError;
        window.__nativeHttpDone = function (sid, status, body) {
          if (pendingStreams.has(sid)) {
            const s = pendingStreams.get(sid);
            if (!aborted) { if (buffer) feed('\n'); }
            if (!finished) finish({ ok: true, text: answer });
            return;
          }
          originalDone(sid, status, body);
        };
        window.__nativeHttpError = function (sid, msg) {
          if (pendingStreams.has(sid)) {
            if (!finished) finish({ ok: false, error: formatError(msg) });
            return;
          }
          originalError(sid, msg);
        };
        try { native().httpStream(id, url, JSON.stringify(headers), bodyStr); }
        catch (e) { finish({ ok: false, error: String(e && e.message || e) }); }
      } else {
        controller = new AbortController();
        fetch(url, { method: 'POST', headers, body: bodyStr, signal: controller.signal })
          .then(async res => {
            if (!res.ok) {
              const text = await res.text().catch(() => '');
              finish({ ok: false, error: formatError('HTTP ' + res.status + ': ' + text) });
              return;
            }
            const reader = res.body && res.body.getReader ? res.body.getReader() : null;
            if (!reader) {
              const text = await res.text();
              finish({ ok: false, error: formatError('Streaming is not supported: ' + text.slice(0, 120)) });
              return;
            }
            const dec = new TextDecoder();
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              if (aborted) break;
              feed(dec.decode(value, { stream: true }));
              if (finished) break;
            }
            if (!finished) finish({ ok: true, text: answer });
          })
          .catch(err => {
            if (aborted) finish({ ok: true, text: answer, aborted: true });
            else finish({ ok: false, error: formatError(err && err.message || String(err)) });
          });
      }
    });
  }
  function formatError(raw) {
    let s = String(raw == null ? '' : raw);
    try {
      const m = s.match(/\{[\s\S]*\}$/);
      if (m) {
        const j = JSON.parse(m[0]);
        if (j.error) s = typeof j.error === 'string' ? j.error : (j.error.message || s);
        else if (j.message) s = j.message;
      }
    } catch (e) {}
    return s.replace(/^HTTP \d+:\s*/, '').trim() || t('خطای نامشخص', 'Unknown error');
  }

  async function testProvider(p) {
    if (!p || !p.baseUrl) return { ok: false, error: t('آدرس Base URL را وارد کن', 'Enter a Base URL') };
    try {
      const r = await httpRequest('GET', endpoint(p.baseUrl, '/models'), authHeaders(p, false), null);
      if (r.status >= 200 && r.status < 300) return { ok: true };
      if (r.status === 404) return { ok: true, warning: t('پاسخ /models نداشت ولی آدرس در دسترس است', '/models not found, but the server responded') };
      return { ok: false, error: 'HTTP ' + r.status + ' · ' + formatError(r.body) };
    } catch (e) {
      return { ok: false, error: formatError(e && e.message || e) };
    }
  }

  /* ============================================================
     MARKDOWN
  ============================================================ */
  function renderMarkdown(raw) {
    let src = String(raw || '');
    const blocks = [];
    src = src.replace(/```([\w+-]*)\n?([\s\S]*?)```/g, (m, lang, code) => {
      const idx = blocks.length;
      blocks.push(`<div class="code-wrap"><pre>${esc(code.replace(/\n$/, ''))}</pre><button type="button" class="code-copy" data-copy-code="${idx}">${t('کپی', 'Copy')}</button></div>`);
      return `@@CODEBLOCK${idx}@@`;
    });
    src = esc(src);
    src = src.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    src = src.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    src = src.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    src = src.replace(/^###\s+(.+)$/gm, '<h3>$1</h3>');
    src = src.replace(/^##\s+(.+)$/gm, '<h2>$1</h2>');
    src = src.replace(/^#\s+(.+)$/gm, '<h1>$1</h1>');
    src = src.replace(/^&gt;\s?(.+)$/gm, '<blockquote>$1</blockquote>');
    const lines = src.split('\n');
    let out = '', listType = null;
    function closeList() { if (listType) { out += '</' + listType + '>'; listType = null; } }
    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      if (/^\s*@@CODEBLOCK\d+@@\s*$/.test(line)) { closeList(); out += line.trim(); continue; }
      if (/^<h[123]>/.test(line) || /^<blockquote>/.test(line)) { closeList(); out += line; continue; }
      let m = line.match(/^\s*[-*•]\s+(.+)$/);
      if (m) { if (listType !== 'ul') { closeList(); out += '<ul>'; listType = 'ul'; } out += '<li>' + m[1] + '</li>'; continue; }
      m = line.match(/^\s*\d+[.)]\s+(.+)$/);
      if (m) { if (listType !== 'ol') { closeList(); out += '<ol>'; listType = 'ol'; } out += '<li>' + m[1] + '</li>'; continue; }
      closeList();
      if (!line.trim()) continue;
      out += '<p>' + line + '</p>';
    }
    closeList();
    out = out.replace(/@@CODEBLOCK(\d+)@@/g, (m, i) => blocks[Number(i)] || '');
    return out;
  }
  function plainTextForSpeech(raw) {
    return String(raw || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[*_#>~]/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ============================================================
     CHAT
  ============================================================ */
  function currentChat() {
    let c = STATE.chats.find(x => x.id === STATE.activeChatId);
    if (!c) { c = STATE.chats[0]; STATE.activeChatId = c.id; }
    return c;
  }
  function buildSystemPrompt() {
    const s = STATE.settings;
    const lang = s.replyLang === 'auto' ? (isFa() ? 'Persian (Farsi)' : 'English') : (s.replyLang === 'fa' ? 'Persian (Farsi)' : 'English');
    const parts = [
      `You are ${assistantName()}, a warm, brilliant personal AI companion inside Zuzo on Android.`,
      `Always reply in ${lang}. Match the user's language if they clearly switch.`,
      'Give complete, helpful, well-structured answers. Use short paragraphs and lists when useful. Use fenced code blocks for code. No filler or robotic disclaimers.',
      'You are talking to a real person on a phone: be clear, thoughtful, concise but complete.'
    ];
    if (s.persona && s.persona.trim()) parts.push('Persona and tone: ' + s.persona.trim());
    if (s.memory && s.memory.trim()) parts.push('Things to remember about the user: ' + s.memory.trim());
    if (s.userName && s.userName.trim()) parts.push('The user’s name is ' + s.userName.trim() + '.');
    return parts.join('\n');
  }
  function buildApiMessages(chat, provider, extraUser) {
    const caps = modelCaps(provider);
    const msgs = [{ role: 'system', content: buildSystemPrompt() }];
    const src = chat.messages.filter(m => m && !m.error && (m.role === 'user' || m.role === 'assistant') && (m.text || m.image));
    const recent = src.slice(-16);
    for (const m of recent) {
      if (m.role === 'assistant') {
        if (m.text) msgs.push({ role: 'assistant', content: m.text });
        continue;
      }
      if (m.image && caps.vision) {
        msgs.push({ role: 'user', content: [
          { type: 'text', text: m.text || t('این تصویر را تحلیل کن.', 'Analyze this image.') },
          { type: 'image_url', image_url: { url: m.image } }
        ] });
      } else {
        msgs.push({ role: 'user', content: m.text || (m.image ? t('(تصویر پیوست شد)', '(image attached)') : '') });
      }
    }
    if (extraUser) {
      if (extraUser.image && caps.vision) {
        msgs.push({ role: 'user', content: [
          { type: 'text', text: extraUser.text || t('این تصویر را تحلیل کن.', 'Analyze this image.') },
          { type: 'image_url', image_url: { url: extraUser.image } }
        ] });
      } else msgs.push({ role: 'user', content: extraUser.text || '' });
    }
    return msgs;
  }
  function renderHero() {
    const hero = $('#chat-hero'); if (!hero) return;
    const name = (STATE.settings.userName || '').trim();
    const greet = greetingText() + (name ? (isFa() ? '، ' + name : ', ' + name) : '');
    const suggestions = [
      { icon: IC.sparkle, t: t('برنامه امروز', 'Plan my day'), d: t('یک روز منظم و واقع‌بینانه', 'A calm, realistic plan'), prompt: t('برای امروز یک برنامه کوتاه و واقع‌بینانه بچین؛ اولویت‌ها را هم مشخص کن.', 'Make me a short, realistic plan for today with clear priorities.') },
      { icon: IC.edit, t: t('ایده و نوشتن', 'Ideas & writing'), d: t('متن، کپشن، ایمیل یا داستان', 'Posts, emails or stories'), prompt: t('سه ایده خلاقانه برای یک پست کوتاه به من بده و یکی را کامل بنویس.', 'Give me three creative ideas for a short post and write one of them fully.') },
      { icon: IC.image, t: t('تحلیل عکس', 'Analyze a photo'), d: t('دوربین یا گالری', 'Camera or gallery'), action: 'vision' },
      { icon: IC.code, t: t('کد و فنی', 'Code & tech'), d: t('توضیح، دیباگ یا ساخت', 'Explain, debug or build'), prompt: t('یک تابع جاوااسکریپت برای مرتب‌سازی آرایه بر اساس تاریخ بنویس و توضیح بده.', 'Write a JavaScript function that sorts an array by date and explain it.') }
    ];
    hero.innerHTML = `
      <div class="hero-orb">
        <span class="hero-ring"></span><span class="hero-ring r2"></span><span class="hero-ring r3"></span>
        <div class="orb xl"><img src="${avatarSrc(STATE.settings.avatar)}" alt="${esc(assistantName())}"></div>
      </div>
      <div class="hero-eyebrow eyebrow">Zuzo · ${isFa() ? 'همراه هوشمند' : 'Personal AI'}</div>
      <div class="hero-greeting">${esc(greet)}</div>
      <h1 class="hero-title">${isFa() ? 'امروز چه چیزی را با هم <em>بسازیم</em>؟' : 'What shall we <em>create</em> today?'}</h1>
      <p class="hero-sub">${isFa() ? 'بنویس، حرف بزن یا عکس بفرست؛ من برای شنیدن و کمک کردن اینجام.' : 'Write, speak or send a photo. I am here to listen and help.'}</p>
      <div class="suggest-grid">
        ${suggestions.map((s, i) => `<button type="button" class="suggest-card" data-suggest="${i}"><span class="suggest-ic">${s.icon}</span><span class="suggest-t">${esc(s.t)}</span><span class="suggest-d">${esc(s.d)}</span></button>`).join('')}
      </div>`;
    $$('.suggest-card', hero).forEach(btn => {
      btn.onclick = () => {
        haptic();
        const s = suggestions[Number(btn.dataset.suggest)];
        if (s.action === 'vision') { switchTab('studio'); setStudioTab('vision'); return; }
        sendMessage(s.prompt);
      };
    });
  }
  function renderChat() {
    const chat = currentChat();
    const stream = $('#chat-stream'); if (!stream) return;
    const hasMsgs = chat.messages.length > 0;
    const hero = $('#chat-hero'); if (hero) hero.style.display = hasMsgs ? 'none' : '';
    if (!hasMsgs) renderHero();
    if (!hasMsgs) { stream.innerHTML = ''; return; }
    const html = chat.messages.map(m => renderMessageHTML(m, chat)).join('');
    stream.innerHTML = html;
    bindMessageActions(stream, chat);
    if (RUNTIME.busy) scrollChatBottom();
    updateTopbar();
    updateComposer();
  }
  function renderMessageHTML(m, chat) {
    if (m.role === 'user') {
      return `<div class="msg user" data-mid="${esc(m.id)}">
        <div class="msg-body">
          ${m.image ? `<img class="msg-img" src="${esc(m.image)}" alt="">` : ''}
          ${m.text ? `<div class="bubble" dir="auto">${esc(m.text).replace(/\n/g, '<br>')}</div>` : ''}
          <div class="msg-actions">
            <button type="button" class="act-btn" data-act="copy" title="${t('کپی', 'Copy')}">${IC.copy}</button>
            <button type="button" class="act-btn" data-act="share" title="${t('اشتراک', 'Share')}">${IC.share}</button>
          </div>
        </div>
      </div>`;
    }
    const isStreaming = m.id === RUNTIME.streamingMsgId;
    let body = '';
    if (m.status === 'thinking' && !m.text) {
      body = `<div class="typing"><span class="typing-dots"><i></i><i></i><i></i></span><span class="typing-text">${esc(t('در حال فکر کردن…', 'Thinking…'))}</span></div>`;
    } else if (m.error) {
      body = `<div class="error-card"><b>${esc(t('خطا', 'Error'))}:</b> ${esc(m.error)}</div>`;
    } else {
      const md = renderMarkdown(m.text || '');
      body = `<div class="bubble" dir="auto">${md}${isStreaming ? '<span class="stream-caret"></span>' : ''}</div>`;
    }
    const showActions = !isStreaming && m.status !== 'thinking' && m.text;
    return `<div class="msg assistant" data-mid="${esc(m.id)}">
      <div class="msg-avatar orb sm"><img src="${avatarSrc(STATE.settings.avatar)}" alt=""></div>
      <div class="msg-body">
        <div class="msg-name">${esc(assistantName())}${m.model ? `<span class="badge gray">${esc(m.model)}</span>` : ''}</div>
        ${body}
        ${showActions ? `<div class="msg-actions">
          <button type="button" class="act-btn" data-act="copy" title="${t('کپی', 'Copy')}">${IC.copy}</button>
          <button type="button" class="act-btn" data-act="speak" title="${t('خواندن', 'Speak')}">${IC.speaker}</button>
          <button type="button" class="act-btn" data-act="share" title="${t('اشتراک', 'Share')}">${IC.share}</button>
          <button type="button" class="act-btn" data-act="save" title="${t('ذخیره در آرتیفکت‌ها', 'Save to artifacts')}">${IC.book}</button>
          <button type="button" class="act-btn" data-act="regen" title="${t('پاسخ دوباره', 'Regenerate')}">${IC.refresh}</button>
        </div>` : ''}
      </div>
    </div>`;
  }
  function bindMessageActions(stream, chat) {
    $$('.code-copy', stream).forEach(btn => {
      btn.onclick = () => {
        const wrap = btn.closest('.code-wrap'); const pre = wrap && wrap.querySelector('pre');
        if (pre) copyText(pre.textContent || '');
      };
    });
    $$('[data-act]', stream).forEach(btn => {
      btn.onclick = () => {
        const msgEl = btn.closest('.msg'); const mid = msgEl && msgEl.dataset.mid;
        const m = chat.messages.find(x => x.id === mid); if (!m) return;
        const act = btn.dataset.act;
        haptic();
        if (act === 'copy') copyText(m.text || '');
        else if (act === 'share') shareText(m.text || '', assistantName());
        else if (act === 'speak') { if (RUNTIME.live.speaking) stopTts(); else speakStandalone(m.text || ''); }
        else if (act === 'save') { saveArtifact({ type: 'text', title: (m.text || '').trim().slice(0, 46) || 'Artifact', text: m.text || '' }); toast(t('در آرتیفکت‌ها ذخیره شد', 'Saved to artifacts')); }
        else if (act === 'regen') regenerateLast(chat);
      };
    });
  }
  function scrollChatBottom() {
    const sc = $('#chat-scroll'); if (!sc) return;
    requestAnimationFrame(() => { sc.scrollTop = sc.scrollHeight; });
  }
  function updateStreamingBubble(m) {
    const chat = currentChat();
    const el = $(`.msg[data-mid="${m.id}"]`);
    if (!el) { renderChat(); return; }
    const body = el.querySelector('.msg-body');
    const actions = el.querySelector('.msg-actions');
    if (actions) actions.remove();
    let bubble = el.querySelector('.bubble');
    const typing = el.querySelector('.typing');
    if (typing) typing.remove();
    if (!bubble) {
      const nameEl = el.querySelector('.msg-name');
      bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.setAttribute('dir', 'auto');
      if (nameEl && nameEl.nextSibling) el.insertBefore(bubble, nameEl.nextSibling); else body.appendChild(bubble);
    }
    bubble.innerHTML = renderMarkdown(m.text || '') + '<span class="stream-caret"></span>';
    const sc = $('#chat-scroll');
    if (sc && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 180) scrollChatBottom();
  }
  function updateComposer() {
    const send = $('#send-btn'); if (!send) return;
    const input = $('#chat-input');
    const busy = RUNTIME.busy;
    send.classList.toggle('stop', busy);
    send.innerHTML = busy ? IC.stop : IC.send;
    send.disabled = !busy && !((input && input.value.trim()) || RUNTIME.attach);
    const chip = $('#model-chip');
    if (chip) {
      const p = resolveProvider('chat');
      if (p) {
        const caps = modelCaps(p);
        const tags = [caps.vision ? t('بینایی', 'Vision') : '', caps.audio ? t('صدا', 'Audio') : '', caps.coding ? t('کد', 'Code') : ''].filter(Boolean);
        chip.classList.remove('off');
        chip.innerHTML = `<span class="cap-dot"></span><b>${esc(p.name)}</b><span>${esc(p.model)}</span>${tags.length ? `<span class="badge gray">${esc(tags.join(' · '))}</span>` : ''}${IC.chevron}`;
      } else {
        chip.classList.add('off');
        chip.innerHTML = `<span class="cap-dot"></span><b>${esc(t('افزودن پرووایدر', 'Add provider'))}</b>${IC.chevron}`;
      }
    }
    const hint = $('#composer-hint');
    if (hint) hint.textContent = isFa() ? 'Zuzo ممکن است اشتباه کند؛ اطلاعات مهم را بررسی کن.' : 'Zuzo can make mistakes. Check important info.';
    const clear = $('#chat-clear-mini');
    if (clear) { clear.innerHTML = `${IC.plus}<span>${t('گفتگوی جدید', 'New chat')}</span>`; clear.onclick = () => { haptic(); startNewChat(); }; }
    const attach = $('#attach-btn'); if (attach) attach.innerHTML = IC.image;
    const mic = $('#mic-btn'); if (mic) { mic.innerHTML = IC.live; mic.classList.toggle('rec', RUNTIME.dictating); }
  }
  function updateAttachPreview() {
    const box = $('#attach-preview'); if (!box) return;
    if (!RUNTIME.attach) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = `<img src="${esc(RUNTIME.attach.dataUrl)}" alt=""><div class="ap-text"><b>${t('تصویر پیوست شد', 'Image attached')}</b>${t('با ارسال، مدل بینایی آن را تحلیل می‌کند', 'The vision model will analyze it when you send')}</div><button type="button" id="attach-remove">${IC.close}</button>`;
    $('#attach-remove').onclick = () => { RUNTIME.attach = null; updateAttachPreview(); updateComposer(); };
  }
  async function sendMessage(textArg) {
    if (RUNTIME.busy) return;
    const input = $('#chat-input');
    let text = (textArg != null ? String(textArg) : (input ? input.value : '')).trim();
    const attach = RUNTIME.attach;
    if (!text && !attach) return;
    let provider = resolveProvider('chat');
    if (!provider) { toast(t('اول یک پرووایدر اضافه کن', 'Add a provider first')); openProviderSheet(); return; }
    if (attach && !modelCaps(provider).vision) {
      const vp = resolveProvider('vision');
      if (vp && modelCaps(vp).vision) { provider = vp; toast(t('برای تحلیل تصویر از مدل بینایی استفاده شد', 'Using the vision model for this image')); }
      else { toast(t('پرووایدر فعلی از تصویر پشتیبانی نمی‌کند', 'Current provider does not support images')); return; }
    }
    const chat = currentChat();
    if (chat.title === 'گفتگوی اصلی' || chat.title === 'Main chat') chat.title = text ? text.slice(0, 42) : (t('تحلیل تصویر', 'Image analysis'));
    const userMsg = { id: uid(), role: 'user', text, image: attach ? attach.dataUrl : null, createdAt: Date.now() };
    chat.messages.push(userMsg);
    if (input) { input.value = ''; input.style.height = 'auto'; }
    RUNTIME.attach = null; updateAttachPreview();
    const assistantMsg = { id: uid(), role: 'assistant', text: '', status: 'thinking', model: provider.model, providerId: provider.id, createdAt: Date.now() };
    chat.messages.push(assistantMsg);
    chat.updatedAt = Date.now();
    RUNTIME.busy = true; RUNTIME.streamingMsgId = assistantMsg.id;
    persist(); renderChat(); scrollChatBottom(); haptic(14);
    const apiMessages = buildApiMessages(chat, provider, null);
    const res = await streamChat(provider, apiMessages, { maxTokens: 1600 }, (delta, full) => {
      assistantMsg.text = full; assistantMsg.status = 'streaming';
      updateStreamingBubble(assistantMsg);
      if (RUNTIME.tab === 'chat') updateTopbar();
    });
    RUNTIME.busy = false; RUNTIME.streamingMsgId = null;
    if (res.ok) {
      assistantMsg.text = (res.text || assistantMsg.text || '').trim();
      assistantMsg.status = res.aborted ? 'stopped' : 'done';
      if (!assistantMsg.text && res.aborted) assistantMsg.text = t('متوقف شد.', 'Stopped.');
    } else {
      assistantMsg.status = 'error'; assistantMsg.error = res.error || t('خطای ناشناخته', 'Unknown error');
    }
    chat.updatedAt = Date.now(); persist(); renderChat(); scrollChatBottom();
    if (res.ok && !res.aborted && assistantMsg.text) {
      if (STATE.settings.autoSpeak) speakStandalone(assistantMsg.text);
    }
  }
  async function regenerateLast(chat) {
    if (RUNTIME.busy) return;
    chat = chat || currentChat();
    if (!chat.messages.length) return;
    while (chat.messages.length && chat.messages[chat.messages.length - 1].role === 'assistant') chat.messages.pop();
    if (!chat.messages.length) { renderChat(); return; }
    const lastUser = [...chat.messages].reverse().find(m => m.role === 'user');
    if (!lastUser) { renderChat(); return; }
    const provider = resolveProvider('chat');
    if (!provider) { toast(t('اول یک پرووایدر اضافه کن', 'Add a provider first')); openProviderSheet(); return; }
    // remove last user, re-send it so history isn't duplicated
    const idx = chat.messages.lastIndexOf(lastUser);
    if (idx >= 0) chat.messages.splice(idx, 1);
    RUNTIME.attach = lastUser.image ? { dataUrl: lastUser.image, name: 'image.jpg' } : null;
    if (lastUser.image) updateAttachPreview();
    await sendMessage(lastUser.text || '');
  }
  function startNewChat() {
    if (RUNTIME.busy) { stopCurrentStream(); }
    const chat = { id: uid(), title: t('گفتگوی جدید', 'New chat'), createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
    STATE.chats.unshift(chat); STATE.activeChatId = chat.id;
    if (STATE.chats.length > 30) STATE.chats = STATE.chats.slice(0, 30);
    persist(); renderChat(); scrollChatBottom(); closeSheet();
    toast(t('گفتگوی جدید ساخته شد', 'New chat created'));
  }
  function switchChat(id) {
    if (!STATE.chats.some(c => c.id === id)) return;
    if (RUNTIME.busy) stopCurrentStream();
    STATE.activeChatId = id; persist(); closeSheet(); renderChat(); scrollChatBottom();
  }
  function deleteChat(id) {
    if (STATE.chats.length <= 1) { toast(t('حداقل یک گفتگو لازم است', 'At least one chat is required')); return; }
    STATE.chats = STATE.chats.filter(c => c.id !== id);
    if (STATE.activeChatId === id) STATE.activeChatId = STATE.chats[0].id;
    persist(); renderChat(); openHistorySheet();
  }
  function stopCurrentStream() {
    const s = RUNTIME.activeStream;
    if (s && s.abort) s.abort();
    RUNTIME.busy = false;
    const chat = currentChat();
    const m = chat.messages.find(x => x.id === RUNTIME.streamingMsgId);
    if (m) { m.status = 'stopped'; if (!m.text) m.text = t('متوقف شد.', 'Stopped.'); }
    RUNTIME.streamingMsgId = null;
    persist(); renderChat();
  }

  /* ============================================================
     SPEECH / TTS (shared)
  ============================================================ */
  const TTS = { queue: 0, speaking: false, onDone: null, browserUtter: null };
  function langTag() {
    const l = STATE.live.lang;
    if (l === 'fa') return 'fa-IR';
    if (l === 'en') return 'en-US';
    return isFa() ? 'fa-IR' : 'en-US';
  }
  function speakStandalone(text) {
    const clean = plainTextForSpeech(text);
    if (!clean) return;
    stopTts();
    if (native() && native().speak) {
      native().speak(clean, langTag(), STATE.settings.ttsRate || 1);
      TTS.speaking = true;
      return;
    }
    try {
      if (!('speechSynthesis' in window)) { toast(t('خواندن صدا در این دستگاه نیست', 'TTS is not available')); return; }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = langTag(); u.rate = STATE.settings.ttsRate || 1;
      u.onend = () => { TTS.speaking = false; updateSpeakingUI(); };
      u.onerror = () => { TTS.speaking = false; updateSpeakingUI(); };
      TTS.browserUtter = u; TTS.speaking = true;
      window.speechSynthesis.speak(u);
      updateSpeakingUI();
    } catch (e) {}
  }
  function speakChunk(text) {
    const clean = plainTextForSpeech(text);
    if (!clean) return;
    TTS.queue++;
    if (native() && native().speak) {
      native().speak(clean, langTag(), STATE.settings.ttsRate || 1);
      return;
    }
    try {
      if (!('speechSynthesis' in window)) { TTS.queue = Math.max(0, TTS.queue - 1); return; }
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = langTag(); u.rate = STATE.settings.ttsRate || 1;
      u.onend = () => { TTS.queue = Math.max(0, TTS.queue - 1); maybeLiveTtsDone(); };
      u.onerror = () => { TTS.queue = Math.max(0, TTS.queue - 1); maybeLiveTtsDone(); };
      TTS.browserUtter = u;
      window.speechSynthesis.speak(u);
    } catch (e) { TTS.queue = Math.max(0, TTS.queue - 1); }
  }
  function stopTts() {
    TTS.queue = 0; TTS.speaking = false;
    try { if (native() && native().stopSpeak) native().stopSpeak(); } catch (e) {}
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
    updateSpeakingUI();
  }
  window.__nativeTts = function (ev) {
    if (!ev) return;
    if (ev.type === 'start') { TTS.speaking = true; updateSpeakingUI(); }
    else if (ev.type === 'done') {
      TTS.queue = Math.max(0, TTS.queue - 1);
      if (TTS.queue <= 0) { TTS.speaking = false; updateSpeakingUI(); maybeLiveTtsDone(); }
    } else if (ev.type === 'error') {
      TTS.queue = Math.max(0, TTS.queue - 1);
      if (TTS.queue <= 0) { TTS.speaking = false; updateSpeakingUI(); maybeLiveTtsDone(); }
    } else if (ev.type === 'stopped') {
      TTS.queue = 0; TTS.speaking = false; updateSpeakingUI();
    }
  };
  function updateSpeakingUI() {
    if (RUNTIME.tab === 'live' && RUNTIME.live.active) {
      const wrap = $('.live-orb-wrap'); if (wrap) wrap.classList.toggle('speaking', TTS.speaking && RUNTIME.live.state === 'speaking');
    }
    const btn = $('.msg-actions [data-act="speak"]');
  }

  /* ============================================================
     LIVE VOICE
  ============================================================ */
  function openLive() {
    RUNTIME.tab = 'live';
    RUNTIME.live.active = true; RUNTIME.live.state = 'idle'; RUNTIME.live.partial = '';
    RUNTIME.live.thinking = false; RUNTIME.live.speaking = false; RUNTIME.live.textOpen = false;
    document.body.classList.add('live-open');
    renderLive(); updateNav(); updateTopbar();
    startLiveViz();
  }
  function closeLive() {
    stopTts();
    stopLiveListening(true);
    if (RUNTIME.live.stream && RUNTIME.live.stream.abort) RUNTIME.live.stream.abort();
    RUNTIME.live.active = false; RUNTIME.live.state = 'idle'; RUNTIME.live.thinking = false; RUNTIME.live.speaking = false;
    document.body.classList.remove('live-open');
    if (RUNTIME.live.viz) { cancelAnimationFrame(RUNTIME.live.viz); RUNTIME.live.viz = 0; }
    RUNTIME.tab = 'chat';
    renderChat(); updateNav(); updateTopbar();
  }
  function liveSetState(s) {
    RUNTIME.live.state = s;
    const status = $('#live-status'); const wrap = $('.live-orb-wrap');
    if (status) {
      status.className = 'live-status ' + s;
      const label = s === 'listening' ? t('در حال شنیدن…', 'Listening…') : s === 'thinking' ? t('در حال فکر کردن…', 'Thinking…') : s === 'speaking' ? t('در حال صحبت…', 'Speaking…') : t('آماده‌ام بشنوم', 'Ready to listen');
      status.innerHTML = `<span class="dot"></span><span>${esc(label)}</span>`;
    }
    if (wrap) {
      wrap.classList.toggle('listening', s === 'listening');
      wrap.classList.toggle('speaking', s === 'speaking');
    }
    const mic = $('#live-mic');
    if (mic) {
      mic.classList.toggle('listening', s === 'listening');
      mic.classList.toggle('speaking', s === 'speaking' || s === 'thinking');
      mic.innerHTML = s === 'listening' ? IC.stop : s === 'speaking' || s === 'thinking' ? IC.stop : IC.live;
    }
    const hint = $('#live-hint');
    if (hint) hint.textContent = s === 'listening' ? t('صحبت کن؛ وقتی تمام شد، خودم جواب می‌دهم.', 'Speak now; I will answer when you finish.') : s === 'thinking' ? t('یک لحظه… دارم فکر می‌کنم.', 'One moment… thinking.') : s === 'speaking' ? t('برای قطع صحبت، دکمه را بزن.', 'Tap the button to interrupt.') : t('برای شروع صحبت ضربه بزن.', 'Tap to start speaking.');
    updateTopbar();
  }
  function renderLive() {
    const root = $('#view-live'); if (!root) return;
    const chat = currentChat();
    const lines = chat.messages.slice(-4).filter(m => m.text && (m.role === 'user' || m.role === 'assistant'));
    const provider = resolveProvider('live');
    const statusLabel = t('آماده‌ام بشنوم', 'Ready to listen');
    root.innerHTML = `
      <div class="live-wrap">
        <div class="live-aurora"><i></i><i></i><i></i></div>
        <div class="live-top">
          <button type="button" class="live-top-btn" id="live-close" aria-label="${t('بستن', 'Close')}">${IC.close}</button>
          <div class="live-top-mid"><button type="button" class="live-model-pill" id="live-model-btn">${IC.bolt}<span>${esc(provider ? provider.name + ' · ' + provider.model : t('افزودن پرووایدر', 'Add provider'))}</span></button></div>
          <button type="button" class="live-top-btn" id="live-settings" aria-label="${t('تنظیمات صدا', 'Voice settings')}">${IC.settings}</button>
        </div>
        <div class="live-center">
          <div class="live-orb-wrap">
            <canvas id="live-viz"></canvas>
            <span class="live-orb-ring"></span><span class="live-orb-ring r2"></span><span class="live-orb-ring r3"></span>
            <div class="orb lg"><span class="orb-glow"></span><img src="${avatarSrc(STATE.settings.avatar)}" alt=""></div>
          </div>
          <div class="live-name">${esc(assistantName())}</div>
          <div class="live-status" id="live-status"><span class="dot"></span><span>${esc(statusLabel)}</span></div>
          <div class="live-partial" id="live-partial">${esc(RUNTIME.live.partial || '')}</div>
        </div>
        <div class="live-transcript" id="live-transcript">${lines.map(m => `<div class="live-line ${m.role}">${esc(plainTextForSpeech(m.text).slice(0, 280))}</div>`).join('')}</div>
        <div class="live-text-form" id="live-text-form" ${RUNTIME.live.textOpen ? '' : 'hidden'}>
          <input id="live-text-input" dir="auto" placeholder="${t('یا اینجا بنویس…', 'Or type here…')}">
          <button type="button" id="live-text-send">${IC.send}</button>
        </div>
        <div class="live-controls">
          <button type="button" class="live-ctl" id="live-keyboard" aria-label="${t('تایپ', 'Type')}">${IC.keyboard}</button>
          <button type="button" class="live-mic" id="live-mic" aria-label="${t('میکروفون', 'Microphone')}">${IC.live}</button>
          <button type="button" class="live-ctl ${STATE.live.speaker !== false ? 'on' : ''}" id="live-speaker" aria-label="${t('بلندگو', 'Speaker')}">${STATE.live.speaker !== false ? IC.speaker : IC.speakerOff}</button>
        </div>
        <div class="live-hint" id="live-hint">${esc(t('برای شروع صحبت ضربه بزن.', 'Tap to start speaking.'))}</div>
      </div>`;
    $('#live-close').onclick = () => { haptic(); closeLive(); };
    $('#live-model-btn').onclick = () => { haptic(); openModelPicker('live'); };
    $('#live-settings').onclick = () => { haptic(); openLiveSettings(); };
    $('#live-speaker').onclick = () => {
      haptic(); STATE.live.speaker = STATE.live.speaker === false; persist();
      const b = $('#live-speaker'); b.classList.toggle('on', STATE.live.speaker); b.innerHTML = STATE.live.speaker ? IC.speaker : IC.speakerOff;
      if (!STATE.live.speaker) stopTts();
    };
    $('#live-keyboard').onclick = () => {
      haptic(); RUNTIME.live.textOpen = !RUNTIME.live.textOpen;
      const f = $('#live-text-form'); f.hidden = !RUNTIME.live.textOpen;
      if (RUNTIME.live.textOpen) setTimeout(() => { const i = $('#live-text-input'); if (i) i.focus(); }, 60);
    };
    $('#live-mic').onclick = () => { haptic(16); onLiveMicTap(); };
    const sendBtn = $('#live-text-send');
    const inp = $('#live-text-input');
    if (sendBtn) sendBtn.onclick = () => { const v = (inp.value || '').trim(); if (!v) return; inp.value = ''; RUNTIME.live.textOpen = false; const f = $('#live-text-form'); if (f) f.hidden = true; liveHandleUser(v); };
    if (inp) inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendBtn.click(); } };
    liveSetState(RUNTIME.live.state || 'idle');
  }
  function onLiveMicTap() {
    const s = RUNTIME.live.state;
    if (s === 'listening') { stopLiveListening(false); liveSetState('idle'); return; }
    if (s === 'thinking' || s === 'speaking') { interruptLive(); return; }
    startLiveListening();
  }
  function startLiveListening() {
    if (!RUNTIME.live.active) return;
    const provider = resolveProvider('live');
    if (!provider) { toast(t('برای گفتگو ابتدا پرووایدر اضافه کن', 'Add a provider to start talking')); openProviderSheet(); return; }
    RUNTIME.live.partial = ''; const part = $('#live-partial'); if (part) part.textContent = '';
    liveSetState('listening');
    if (native() && native().startListening) {
      try { native().startListening(langTag()); } catch (e) { toast(t('میکروفون در دسترس نیست', 'Microphone unavailable')); liveSetState('idle'); }
      return;
    }
    startBrowserSpeech();
  }
  function stopLiveListening(silent) {
    try { if (native() && native().cancelListening) native().cancelListening(); } catch (e) {}
    try { if (window.__browserRec) { window.__browserRec.onend = null; window.__browserRec.onresult = null; window.__browserRec.onerror = null; window.__browserRec.stop(); window.__browserRec = null; } } catch (e) {}
    if (!silent) liveSetState('idle');
  }
  function startBrowserSpeech() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast(t('تشخیص گفتار در این دستگاه نیست؛ از دکمه تایپ استفاده کن', 'Speech recognition unavailable; use the keyboard button')); liveSetState('idle'); return; }
    try {
      const rec = new SR();
      window.__browserRec = rec;
      rec.lang = langTag(); rec.continuous = false; rec.interimResults = true; rec.maxAlternatives = 1;
      rec.onresult = ev => {
        let interim = '', final = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const txt = ev.results[i][0].transcript;
          if (ev.results[i].isFinal) final += txt; else interim += txt;
        }
        if (interim) { RUNTIME.live.partial = interim; const p = $('#live-partial'); if (p) p.textContent = interim; }
        if (final.trim()) { window.__browserRec = null; RUNTIME.live.partial = ''; liveHandleUser(final.trim()); }
      };
      rec.onerror = ev => {
        window.__browserRec = null;
        const err = ev && ev.error || '';
        if (err === 'no-speech' || err === 'aborted') { liveSetState('idle'); return; }
        toast(t('تشخیص گفتار در دسترس نیست', 'Speech recognition unavailable'));
        liveSetState('idle');
      };
      rec.onend = () => { if (window.__browserRec === rec) window.__browserRec = null; };
      rec.start();
    } catch (e) { toast(t('تشخیص گفتار در دسترس نیست', 'Speech recognition unavailable')); liveSetState('idle'); }
  }
  function interruptLive() {
    if (RUNTIME.live.stream && RUNTIME.live.stream.abort) RUNTIME.live.stream.abort();
    RUNTIME.live.stream = null; RUNTIME.live.thinking = false;
    stopTts(); stopLiveListening(true);
    liveSetState('idle');
    startLiveListening();
  }
  function liveHandleUser(text) {
    const clean = String(text || '').trim();
    if (!clean || !RUNTIME.live.active) return;
    const provider = resolveProvider('live');
    if (!provider) { toast(t('پرووایدری تنظیم نشده', 'No provider configured')); openProviderSheet(); return; }
    const chat = currentChat();
    if (chat.title === 'گفتگوی اصلی' || chat.title === 'Main chat') chat.title = clean.slice(0, 42);
    const userMsg = { id: uid(), role: 'user', text: clean, createdAt: Date.now() };
    chat.messages.push(userMsg);
    const assistantMsg = { id: uid(), role: 'assistant', text: '', status: 'thinking', model: provider.model, providerId: provider.id, createdAt: Date.now() };
    chat.messages.push(assistantMsg);
    chat.updatedAt = Date.now(); persist();
    RUNTIME.live.thinking = true; RUNTIME.live.speaking = false; RUNTIME.live.partial = '';
    RUNTIME.live.liveAnswer = ''; RUNTIME.live.spokenLen = 0; TTS.queue = 0;
    liveSetState('thinking'); updateLiveTranscript();
    const part = $('#live-partial'); if (part) part.textContent = '';
    const apiMessages = buildApiMessages(chat, provider, null);
    const stream = streamChat(provider, apiMessages, { maxTokens: 900 }, (delta, full) => {
      if (!RUNTIME.live.active) return;
      assistantMsg.text = full; RUNTIME.live.liveAnswer = full;
      const p = $('#live-partial'); if (p) p.textContent = full.slice(-180);
      flushLiveSpeech(false);
      if (RUNTIME.live.state === 'thinking') liveSetState('speaking');
    });
    RUNTIME.live.stream = stream;
    stream.then(res => {
      RUNTIME.live.stream = null; RUNTIME.live.thinking = false;
      if (!RUNTIME.live.active) { chat.updatedAt = Date.now(); persist(); return; }
      if (res.ok) {
        assistantMsg.text = (res.text || assistantMsg.text || '').trim(); assistantMsg.status = res.aborted ? 'stopped' : 'done';
        RUNTIME.live.liveAnswer = assistantMsg.text;
        flushLiveSpeech(true);
      } else {
        assistantMsg.status = 'error'; assistantMsg.error = res.error || t('خطای ناشناخته', 'Unknown error');
        const p = $('#live-partial'); if (p) p.textContent = t('خطا: ', 'Error: ') + assistantMsg.error;
        liveSetState('idle');
      }
      chat.updatedAt = Date.now(); persist(); updateLiveTranscript();
    });
  }
  function flushLiveSpeech(final) {
    if (STATE.live.speaker === false) {
      if (final) maybeLiveTtsDone();
      return;
    }
    const full = RUNTIME.live.liveAnswer || '';
    let rest = full.slice(RUNTIME.live.spokenLen);
    if (!rest) { if (final) maybeLiveTtsDone(); return; }
    let cut = -1;
    for (let i = 0; i < rest.length; i++) {
      if (/[.!?؟…\n]/.test(rest[i])) {
        let j = i + 1; while (j < rest.length && /["')\]»]/.test(rest[j])) j++;
        if (j < rest.length || final) { cut = j; break; }
      }
    }
    if (cut > 0) {
      const chunk = rest.slice(0, cut).trim();
      RUNTIME.live.spokenLen += cut;
      if (chunk) speakChunk(chunk);
      flushLiveSpeech(final);
    } else if (final && rest.trim()) {
      RUNTIME.live.spokenLen = full.length;
      speakChunk(rest.trim());
    }
  }
  function maybeLiveTtsDone() {
    if (!RUNTIME.live.active) return;
    if (RUNTIME.live.thinking || TTS.queue > 0) return;
    const chat = currentChat();
    const last = [...chat.messages].reverse().find(m => m.role === 'assistant');
    if (last && last.status === 'thinking' && !last.text) return;
    if (RUNTIME.live.state !== 'speaking' && RUNTIME.live.state !== 'thinking') return;
    liveSetState('idle');
    if (STATE.live.autoListen !== false && RUNTIME.live.active) setTimeout(() => { if (RUNTIME.live.active && RUNTIME.live.state === 'idle') startLiveListening(); }, 420);
  }
  function updateLiveTranscript() {
    const tr = $('#live-transcript'); if (!tr) return;
    const chat = currentChat();
    const lines = chat.messages.slice(-4).filter(m => m.text && (m.role === 'user' || m.role === 'assistant'));
    tr.innerHTML = lines.map(m => `<div class="live-line ${m.role}">${esc(plainTextForSpeech(m.text).slice(0, 280))}</div>`).join('');
    tr.scrollTop = tr.scrollHeight;
  }
  window.__nativeSpeech = function (ev) {
    if (!ev) return;
    if (ev.type === 'level') { RUNTIME.live.level = clamp((ev.value || 0) / 10, 0, 1); return; }
    if (!RUNTIME.live.active) return;
    if (ev.type === 'started' || ev.type === 'ready' || ev.type === 'speech') { if (RUNTIME.live.state !== 'listening') liveSetState('listening'); return; }
    if (ev.type === 'partial') {
      RUNTIME.live.partial = ev.text || '';
      const p = $('#live-partial'); if (p) p.textContent = RUNTIME.live.partial;
      return;
    }
    if (ev.type === 'end') { return; }
    if (ev.type === 'final') {
      RUNTIME.live.partial = '';
      const text = String(ev.text || '').trim();
      if (text) liveHandleUser(text); else liveSetState('idle');
      return;
    }
    if (ev.type === 'error') {
      const code = ev.code || '';
      if (code === 'no-speech') { liveSetState('idle'); return; }
      if (code === 'permission') { toast(t('اجازه میکروفون داده نشد', 'Microphone permission denied')); liveSetState('idle'); return; }
      if (code === 'unavailable') { toast(t('تشخیص گفتار روی این دستگاه نیست؛ از تایپ استفاده کن', 'Speech recognition unavailable; use typing')); liveSetState('idle'); return; }
      toast(t('خطای میکروفون: ', 'Microphone error: ') + code); liveSetState('idle');
    }
  };
  function startLiveViz() {
    if (RUNTIME.live.viz) cancelAnimationFrame(RUNTIME.live.viz);
    const canvas = $('#live-viz'); if (!canvas) return;
    const render = () => {
      if (!RUNTIME.live.active || !document.body.contains(canvas)) { RUNTIME.live.viz = 0; return; }
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr);
      }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);
      const w = rect.width, h = rect.height, cx = w / 2, cy = h / 2;
      const ac = accentDef(); const active = RUNTIME.live.state === 'listening' || RUNTIME.live.state === 'speaking';
      const count = 64, baseR = Math.min(w, h) * 0.31;
      const now = performance.now();
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        let amp;
        if (RUNTIME.live.state === 'listening') amp = 0.12 + RUNTIME.live.level * 0.8 + 0.1 * Math.abs(Math.sin(now / 160 + i * 0.7));
        else if (RUNTIME.live.state === 'speaking') amp = 0.18 + 0.32 * Math.abs(Math.sin(now / 140 + i * 0.6)) + 0.12 * Math.sin(now / 300 + i);
        else if (RUNTIME.live.state === 'thinking') amp = 0.08 + 0.08 * Math.abs(Math.sin(now / 500 + i * 0.4));
        else amp = 0.045 + 0.02 * Math.sin(now / 900 + i * 0.5);
        amp = clamp(amp, 0.02, 1);
        const inner = baseR, outer = inner + 8 + amp * 44;
        const x1 = cx + Math.cos(angle) * inner, y1 = cy + Math.sin(angle) * inner;
        const x2 = cx + Math.cos(angle) * outer, y2 = cy + Math.sin(angle) * outer;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
        ctx.lineWidth = 2.1; ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(${ac.rgb},${0.2 + amp * 0.72})`;
        ctx.stroke();
      }
      RUNTIME.live.viz = requestAnimationFrame(render);
    };
    RUNTIME.live.viz = requestAnimationFrame(render);
  }
  function openLiveSettings() {
    const s = STATE.live;
    openSheet(t('تنظیمات صدا', 'Voice settings'), t('زبان، پاسخ خودکار و سرعت صدا', 'Language, auto-listen and speech rate'), `
      <div class="set-row"><div class="inf"><b>${t('زبان گفتگو', 'Conversation language')}</b><small>${t('تشخیص گفتار و پاسخ صوتی', 'Speech recognition and spoken replies')}</small></div>
        <select class="set-select" id="ls-lang" style="width:120px;padding:8px 10px;font-size:11px">
          <option value="auto" ${s.lang === 'auto' ? 'selected' : ''}>${t('خودکار', 'Auto')}</option>
          <option value="fa" ${s.lang === 'fa' ? 'selected' : ''}>فارسی</option>
          <option value="en" ${s.lang === 'en' ? 'selected' : ''}>English</option>
        </select></div>
      <div class="set-row"><div class="inf"><b>${t('گوش دادن خودکار', 'Auto listen')}</b><small>${t('بعد از پاسخ، دوباره آماده شنیدن شود', 'Listen again after each reply')}</small></div><button type="button" class="switch ${s.autoListen !== false ? 'on' : ''}" id="ls-auto"></button></div>
      <div class="set-row"><div class="inf"><b>${t('بلندگو', 'Speaker')}</b><small>${t('پاسخ‌ها با صدا خوانده شوند', 'Read replies out loud')}</small></div><button type="button" class="switch ${s.speaker !== false ? 'on' : ''}" id="ls-speaker"></button></div>
      <div class="set-row" style="flex-direction:column;align-items:stretch;gap:8px"><div class="inf"><b>${t('سرعت صدا', 'Speech rate')}</b><small>${t('سرعت خواندن پاسخ‌ها', 'How fast replies are spoken')}</small></div><input type="range" id="ls-rate" min="0.6" max="1.5" step="0.05" value="${STATE.settings.ttsRate || 1}" style="width:100%;accent-color:var(--accent)"></div>
      <button type="button" class="primary-btn" id="ls-done" style="width:100%;margin-top:12px">${t('ذخیره', 'Save')}</button>
    `);
    const sheet = $('.sheet.open');
    $('#ls-lang', sheet).onchange = e => { STATE.live.lang = e.target.value; persist(); };
    $('#ls-auto', sheet).onclick = e => { STATE.live.autoListen = !(STATE.live.autoListen !== false); e.currentTarget.classList.toggle('on', STATE.live.autoListen); persist(); };
    $('#ls-speaker', sheet).onclick = e => {
      STATE.live.speaker = !(STATE.live.speaker !== false); e.currentTarget.classList.toggle('on', STATE.live.speaker); persist();
      if (!STATE.live.speaker) stopTts();
      const b = $('#live-speaker'); if (b) { b.classList.toggle('on', STATE.live.speaker); b.innerHTML = STATE.live.speaker ? IC.speaker : IC.speakerOff; }
    };
    $('#ls-rate', sheet).oninput = e => { STATE.settings.ttsRate = Number(e.target.value) || 1; persist(); };
    $('#ls-done', sheet).onclick = () => closeSheet();
  }

  /* ============================================================
     IMAGE PICKER
  ============================================================ */
  let imagePickResolver = null;
  function pickImage(source) {
    return new Promise(resolve => {
      haptic();
      if (native() && native().pickImage) {
        imagePickResolver = resolve;
        try { native().pickImage(source); } catch (e) { resolve({ error: String(e && e.message || e) }); }
        return;
      }
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      if (source === 'camera') inp.setAttribute('capture', 'environment');
      inp.style.display = 'none';
      document.body.appendChild(inp);
      inp.onchange = () => {
        const f = inp.files && inp.files[0];
        if (!f) { inp.remove(); resolve({ canceled: true }); return; }
        const reader = new FileReader();
        reader.onload = () => { inp.remove(); resolve({ dataUrl: String(reader.result || ''), name: f.name }); };
        reader.onerror = () => { inp.remove(); resolve({ error: 'read failed' }); };
        reader.readAsDataURL(f);
      };
      inp.oncancel = () => { inp.remove(); resolve({ canceled: true }); };
      inp.click();
    });
  }
  window.__nativeImage = function (res) {
    const r = imagePickResolver; imagePickResolver = null;
    if (!r) return;
    r(res || { canceled: true });
  };
  async function attachFromPicker(source) {
    const res = await pickImage(source);
    if (!res || res.canceled) return;
    if (res.error) { toast(t('انتخاب تصویر ناموفق بود: ', 'Image selection failed: ') + res.error); return; }
    if (!res.dataUrl) return;
    RUNTIME.attach = { dataUrl: res.dataUrl, name: res.name || 'image.jpg' };
    updateAttachPreview(); updateComposer(); scrollChatBottom();
  }
  async function studioPickImage(source) {
    const res = await pickImage(source);
    if (!res || res.canceled) return;
    if (res.error) { toast(t('انتخاب تصویر ناموفق بود: ', 'Image selection failed: ') + res.error); return; }
    if (!res.dataUrl) return;
    RUNTIME.studioImage = res.dataUrl;
    RUNTIME.visionResult = ''; RUNTIME.visionError = '';
    renderStudio();
  }

  /* ============================================================
     STUDIO (VISION / CREATE / ARTIFACTS)
  ============================================================ */
  function setStudioTab(tab) {
    STATE.studio.tab = tab; persist(); renderStudio();
  }
  function renderStudio() {
    const root = $('#view-studio'); if (!root) return;
    const tab = STATE.studio.tab || 'vision';
    root.innerHTML = `
      <div class="page-scroll">
        <div class="segmented">
          <button type="button" class="seg-btn ${tab === 'vision' ? 'active' : ''}" data-stab="vision">${IC.eye}${t('تحلیل تصویر', 'Vision')}</button>
          <button type="button" class="seg-btn ${tab === 'create' ? 'active' : ''}" data-stab="create">${IC.wand}${t('تصویرسازی', 'Create')}</button>
          <button type="button" class="seg-btn ${tab === 'artifacts' ? 'active' : ''}" data-stab="artifacts">${IC.book}${t('آرتیفکت‌ها', 'Artifacts')}</button>
        </div>
        <div id="studio-body"></div>
      </div>`;
    $$('[data-stab]', root).forEach(b => b.onclick = () => { haptic(); setStudioTab(b.dataset.stab); });
    const body = $('#studio-body', root);
    if (tab === 'vision') renderStudioVision(body);
    else if (tab === 'create') renderStudioCreate(body);
    else renderStudioArtifacts(body);
    updateTopbar();
  }
  function renderStudioVision(body) {
    const p = resolveProvider('vision');
    const hasImg = !!RUNTIME.studioImage;
    const caps = p ? modelCaps(p) : null;
    body.innerHTML = `
      <div class="studio-card">
        <h3>${t('تصویر را انتخاب کن', 'Choose an image')}</h3>
        <p class="sub">${t('از دوربین عکس بگیر یا از گالری انتخاب کن؛ Zuzo تصویر را می‌بیند و کامل توضیح می‌دهد.', 'Take a photo or pick from the gallery; Zuzo sees it and explains in detail.')}</p>
        <div class="dropzone ${hasImg ? 'filled' : ''}" id="vision-drop">
          ${hasImg ? `<img src="${esc(RUNTIME.studioImage)}" alt="">` : `<div class="dz-ic">${IC.image}</div><b>${t('هنوز تصویری انتخاب نشده', 'No image selected yet')}</b><small>${t('دوربین یا گالری', 'Camera or gallery')}</small>`}
        </div>
        <div class="drop-actions">
          <button type="button" class="primary" id="vs-camera">${IC.camera}<span>${t('دوربین', 'Camera')}</span></button>
          <button type="button" id="vs-gallery">${IC.gallery}<span>${t('گالری', 'Gallery')}</span></button>
          ${hasImg ? `<button type="button" id="vs-clear" style="flex:0 0 44px;padding:0">${IC.trash}</button>` : ''}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px;font-size:10.5px;color:var(--muted)">
          <span>${p ? `${t('مدل بینایی', 'Vision model')}: <b>${esc(p.name)} · ${esc(p.model)}</b>` : t('مدل بینایی آماده نیست', 'No vision model yet')}</span>
          <button type="button" class="link-btn" id="vs-pick-model">${t('تغییر مدل', 'Change model')}</button>
        </div>
        <label class="field-label">${t('سوال تو درباره تصویر', 'Your question about the image')}</label>
        <div class="chip-row" id="vs-chips">
          ${[t('این تصویر چه چیزی را نشان می‌دهد؟', 'What does this image show?'), t('متن داخل تصویر را استخراج کن', 'Extract the text'), t('توضیح کامل و دقیق بده', 'Describe in detail')].map((q, i) => `<button type="button" class="chip ${i === 0 ? 'active' : ''}" data-vq="${esc(q)}">${esc(q)}</button>`).join('')}
        </div>
        <div class="prompt-row">
          <textarea id="vs-question" dir="auto" placeholder="${t('مثلاً: این عکس چه مشکلی دارد؟', 'e.g. What is wrong in this photo?')}">${esc(t('این تصویر چه چیزی را نشان می‌دهد؟', 'What does this image show?'))}</textarea>
          <button type="button" id="vs-send" ${!hasImg || RUNTIME.visionBusy ? 'disabled' : ''}>${IC.send}</button>
        </div>
      </div>
      ${RUNTIME.visionBusy ? `<div class="studio-card"><div class="loading-line"><span class="spinner"></span>${t('در حال دیدن و تحلیل تصویر…', 'Looking at the image…')}</div><div class="bubble" dir="auto">${renderMarkdown(RUNTIME.visionResult || '')}<span class="stream-caret"></span></div></div>` : ''}
      ${RUNTIME.visionError ? `<div class="studio-card"><div class="error-card"><b>${t('خطا', 'Error')}:</b> ${esc(RUNTIME.visionError)}</div></div>` : ''}
      ${RUNTIME.visionResult && !RUNTIME.visionBusy ? `<div class="studio-card result-card">
        <h3>${t('نتیجه تحلیل', 'Analysis result')}</h3>
        <div class="bubble" dir="auto" style="background:transparent;border:none;padding:0;backdrop-filter:none;box-shadow:none">${renderMarkdown(RUNTIME.visionResult)}</div>
        <div class="result-actions">
          <button type="button" class="ghost-btn" id="vs-copy">${IC.copy}${t('کپی', 'Copy')}</button>
          <button type="button" class="ghost-btn" id="vs-share">${IC.share}${t('اشتراک', 'Share')}</button>
          <button type="button" class="ghost-btn" id="vs-speak">${IC.speaker}${t('خواندن', 'Speak')}</button>
          <button type="button" class="ghost-btn" id="vs-save">${IC.book}${t('ذخیره', 'Save')}</button>
        </div>
      </div>` : ''}`;
    $('#vs-camera', body).onclick = () => studioPickImage('camera');
    $('#vs-gallery', body).onclick = () => studioPickImage('gallery');
    const clear = $('#vs-clear', body); if (clear) clear.onclick = () => { RUNTIME.studioImage = ''; RUNTIME.visionResult = ''; RUNTIME.visionError = ''; renderStudio(); };
    $('#vs-pick-model', body).onclick = () => openModelPicker('vision');
    $$('[data-vq]', body).forEach(ch => ch.onclick = () => { $$('[data-vq]', body).forEach(x => x.classList.remove('active')); ch.classList.add('active'); $('#vs-question', body).value = ch.dataset.vq; });
    const send = $('#vs-send', body);
    if (send) send.onclick = () => studioAskVision($('#vs-question', body).value.trim());
    const copy = $('#vs-copy', body); if (copy) copy.onclick = () => copyText(RUNTIME.visionResult);
    const share = $('#vs-share', body); if (share) share.onclick = () => shareText(RUNTIME.visionResult, t('تحلیل تصویر', 'Image analysis'));
    const speak = $('#vs-speak', body); if (speak) speak.onclick = () => speakStandalone(RUNTIME.visionResult);
    const save = $('#vs-save', body); if (save) save.onclick = () => { saveArtifact({ type: 'vision', title: t('تحلیل تصویر', 'Image analysis') + ' · ' + new Date().toLocaleDateString(isFa() ? 'fa-IR' : 'en-US'), text: RUNTIME.visionResult, image: RUNTIME.studioImage }); toast(t('در آرتیفکت‌ها ذخیره شد', 'Saved to artifacts')); };
  }
  async function studioAskVision(question) {
    if (RUNTIME.visionBusy) return;
    if (!RUNTIME.studioImage) { toast(t('اول یک تصویر انتخاب کن', 'Choose an image first')); return; }
    const p = resolveProvider('vision');
    if (!p) { toast(t('اول یک پرووایدر اضافه کن', 'Add a provider first')); openProviderSheet(); return; }
    if (!modelCaps(p).vision) { toast(t('این مدل از تصویر پشتیبانی نمی‌کند؛ مدل بینایی انتخاب کن', 'This model has no vision; pick a vision model')); openModelPicker('vision'); return; }
    const q = question || t('این تصویر را کامل تحلیل کن.', 'Analyze this image in detail.');
    RUNTIME.visionBusy = true; RUNTIME.visionResult = ''; RUNTIME.visionError = '';
    renderStudio();
    const messages = [
      { role: 'system', content: buildSystemPrompt() },
      { role: 'user', content: [{ type: 'text', text: q }, { type: 'image_url', image_url: { url: RUNTIME.studioImage } }] }
    ];
    const res = await streamChat(p, messages, { maxTokens: 1300 }, (delta, full) => {
      RUNTIME.visionResult = full;
      const root = $('#view-studio'); if (!root) return;
      const body = $('#studio-body', root);
      // live update result area without full re-render to preserve typing
      const bubble = body.querySelector('.studio-card .bubble[dir="auto"]');
      if (bubble && body.querySelector('.loading-line')) bubble.innerHTML = renderMarkdown(full) + '<span class="stream-caret"></span>';
    });
    RUNTIME.visionBusy = false;
    if (res.ok) RUNTIME.visionResult = (res.text || RUNTIME.visionResult || '').trim();
    else if (!res.aborted) RUNTIME.visionError = res.error || t('خطای ناشناخته', 'Unknown error');
    renderStudio();
    requestAnimationFrame(() => { const rc = document.querySelector('#view-studio .result-card, #view-studio .error-card'); if (rc) { try { rc.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} } });
    if (res.ok && RUNTIME.visionResult && STATE.settings.autoSpeak) speakStandalone(RUNTIME.visionResult);
  }
  function renderStudioCreate(body) {
    const s = STATE.studio;
    const p = resolveProvider('image');
    const styles = [['cinematic', t('سینمایی', 'Cinematic')], ['realistic', t('واقع‌گرایانه', 'Realistic')], ['minimal', t('مینیمال', 'Minimal')], ['anime', t('انیمه', 'Anime')], ['3d', t('سه‌بعدی', '3D')]];
    const ratios = [['1:1', '1:1'], ['16:9', '16:9'], ['9:16', '9:16']];
    body.innerHTML = `
      <div class="studio-card">
        <h3>${t('تصویرت را تصور کن', 'Imagine your image')}</h3>
        <p class="sub">${t('توصیف کن چه می‌خواهی؛ استایل و نسبت تصویر را انتخاب کن و بساز.', 'Describe what you want, pick a style and ratio, then create.')}</p>
        <textarea class="set-textarea" id="cr-prompt" dir="auto" placeholder="${t('مثلاً: یک روباه سفید در جنگل نئونی زیر باران، نور سینمایی…', 'e.g. A white fox in a neon forest under rain, cinematic lighting…')}">${esc(s.createPrompt || '')}</textarea>
        <label class="field-label">${t('استایل', 'Style')}</label>
        <div class="chip-row" id="cr-styles">${styles.map(([k, v]) => `<button type="button" class="chip ${s.createStyle === k ? 'active' : ''}" data-style="${k}">${esc(v)}</button>`).join('')}</div>
        <label class="field-label">${t('نسبت تصویر', 'Aspect ratio')}</label>
        <div class="chip-row" id="cr-ratios">${ratios.map(([k, v]) => `<button type="button" class="chip ${s.createRatio === k ? 'active' : ''}" data-ratio="${k}">${esc(v)}</button>`).join('')}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px;font-size:10.5px;color:var(--muted)">
          <span>${p ? `${t('مدل تصویر', 'Image model')}: <b>${esc(p.imageModel || (p.name || '') + ' · ' + p.model)}</b>` : t('پرووایدر تصویرسازی آماده نیست', 'No image provider yet')}</span>
          <button type="button" class="link-btn" id="cr-pick-model">${t('تغییر پرووایدر', 'Change provider')}</button>
        </div>
        <button type="button" class="primary-btn" id="cr-go" style="width:100%;margin-top:14px" ${RUNTIME.createBusy ? 'disabled' : ''}>${RUNTIME.createBusy ? `<span class="spinner" style="width:16px;height:16px;border-color:rgba(255,255,255,.35);border-top-color:#fff"></span>${t('در حال ساختن تصویر…', 'Creating image…')}` : `${IC.wand}${t('ساخت تصویر', 'Create image')}`}</button>
      </div>
      ${RUNTIME.createError ? `<div class="studio-card"><div class="error-card"><b>${t('خطا', 'Error')}:</b> ${esc(RUNTIME.createError)}</div></div>` : ''}
      ${RUNTIME.createImage ? `<div class="studio-card result-card">
        <img class="result-img" src="${esc(RUNTIME.createImage)}" alt="${esc(s.createPrompt || '')}">
        ${RUNTIME.createText ? `<p class="sub" style="margin-bottom:0">${esc(RUNTIME.createText)}</p>` : ''}
        <div class="result-actions">
          <button type="button" class="ghost-btn" id="cr-share">${IC.share}${t('اشتراک', 'Share')}</button>
          <button type="button" class="ghost-btn" id="cr-save">${IC.book}${t('ذخیره', 'Save')}</button>
          <button type="button" class="ghost-btn" id="cr-again">${IC.refresh}${t('دوباره', 'Again')}</button>
        </div>
      </div>` : ''}`;
    $('#cr-prompt', body).oninput = e => { STATE.studio.createPrompt = e.target.value; };
    $$('[data-style]', body).forEach(b => b.onclick = () => { $$('[data-style]', body).forEach(x => x.classList.remove('active')); b.classList.add('active'); STATE.studio.createStyle = b.dataset.style; persist(); });
    $$('[data-ratio]', body).forEach(b => b.onclick = () => { $$('[data-ratio]', body).forEach(x => x.classList.remove('active')); b.classList.add('active'); STATE.studio.createRatio = b.dataset.ratio; persist(); });
    $('#cr-pick-model', body).onclick = () => openModelPicker('image');
    $('#cr-go', body).onclick = () => studioCreate();
    const share = $('#cr-share', body); if (share) share.onclick = () => shareImage(RUNTIME.createImage, STATE.studio.createPrompt || '');
    const save = $('#cr-save', body); if (save) save.onclick = async () => { const compressed = await compressDataUrl(RUNTIME.createImage, 1000); saveArtifact({ type: 'image', title: (STATE.studio.createPrompt || t('تصویر ساخته‌شده', 'Generated image')).slice(0, 46), text: STATE.studio.createPrompt || '', image: compressed }); toast(t('در آرتیفکت‌ها ذخیره شد', 'Saved to artifacts')); };
    const again = $('#cr-again', body); if (again) again.onclick = () => studioCreate();
  }
  async function studioCreate() {
    if (RUNTIME.createBusy) return;
    const prompt = (STATE.studio.createPrompt || '').trim();
    if (!prompt) { toast(t('توصیف تصویر را بنویس', 'Describe the image first')); return; }
    const p = resolveProvider('image');
    if (!p) { toast(t('اول یک پرووایدر اضافه کن', 'Add a provider first')); openProviderSheet(); return; }
    if (!modelCaps(p).image) { toast(t('این پرووایدر مدل تصویرسازی ندارد؛ در تنظیمات مدل تصویر را وارد کن', 'This provider has no image model; set one in provider settings')); openProviderSheet(p.id); return; }
    RUNTIME.createBusy = true; RUNTIME.createError = ''; RUNTIME.createImage = ''; RUNTIME.createText = '';
    renderStudio();
    const styleNames = { cinematic: 'cinematic lighting, film still, shallow depth of field', realistic: 'photorealistic, natural light, high detail', minimal: 'minimalist, clean composition, soft negative space', anime: 'anime illustration, vibrant colors, expressive', '3d': '3D render, octane, soft studio lighting, tactile materials' };
    const fullPrompt = prompt + ', ' + (styleNames[STATE.studio.createStyle] || '') + ', high quality';
    const ratio = STATE.studio.createRatio || '1:1';
    const size = ratio === '16:9' ? '1536x1024' : ratio === '9:16' ? '1024x1536' : '1024x1024';
    const model = (p.imageModel || '').trim() || 'gpt-image-1';
    try {
      const body = { model, prompt: fullPrompt, n: 1, size };
      if (/dall-e/i.test(model)) body.response_format = 'b64_json';
      const r = await httpRequest('POST', endpoint(p.baseUrl, '/images/generations'), authHeaders(p, true), body);
      if (r.status < 200 || r.status >= 300) throw new Error('HTTP ' + r.status + ' · ' + formatError(r.body));
      let j = null; try { j = JSON.parse(r.body || '{}'); } catch (e) {}
      const item = j && j.data && j.data[0];
      if (!item) throw new Error(formatError(r.body) || t('پاسخ نامعتبر از سرویس تصویر', 'Invalid image service response'));
      if (item.b64_json) RUNTIME.createImage = 'data:image/png;base64,' + item.b64_json;
      else if (item.url) RUNTIME.createImage = item.url;
      else throw new Error(t('تصویری در پاسخ نبود', 'No image in the response'));
      RUNTIME.createText = item.revised_prompt || '';
      RUNTIME.createBusy = false; renderStudio();
      haptic(20);
    } catch (e) {
      RUNTIME.createBusy = false; RUNTIME.createError = formatError(e && e.message || e); renderStudio();
    }
  }
  function compressDataUrl(dataUrl, maxDim) {
    return new Promise(resolve => {
      if (!dataUrl || !dataUrl.startsWith('data:')) return resolve(dataUrl);
      try {
        const img = new Image();
        img.onload = () => {
          try {
            const scale = Math.min(1, (maxDim || 1000) / Math.max(img.width, img.height));
            const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
            resolve(c.toDataURL('image/jpeg', 0.82));
          } catch (e) { resolve(dataUrl); }
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      } catch (e) { resolve(dataUrl); }
    });
  }
  function saveArtifact(art) {
    const item = { id: uid(), createdAt: Date.now(), type: art.type || 'text', title: art.title || 'Artifact', text: art.text || '', image: art.image || '' };
    STATE.artifacts.unshift(item);
    if (STATE.artifacts.length > 30) STATE.artifacts = STATE.artifacts.slice(0, 30);
    persist();
    return item;
  }
  function renderStudioArtifacts(body) {
    if (!STATE.artifacts.length) {
      body.innerHTML = `<div class="studio-card"><div class="empty-state"><span class="es-ic">${IC.book}</span><b>${t('هنوز آرتیفکتی نداری', 'No artifacts yet')}</b><small>${t('تحلیل تصویر، متن‌های مهم یا تصویرهای ساخته‌شده را ذخیره کن تا همیشه در دسترس باشند.', 'Save image analyses, important texts or generated images to keep them handy.')}</small></div></div>`;
      return;
    }
    body.innerHTML = `<div class="art-grid">${STATE.artifacts.map(a => `<button type="button" class="art-card" data-art="${esc(a.id)}">
      ${a.image ? `<img src="${esc(a.image)}" alt="">` : `<span class="art-ic">${a.type === 'vision' ? IC.eye : IC.book}</span>`}
      <b>${esc(a.title)}</b><small>${esc(timeAgo(a.createdAt))}</small>
    </button>`).join('')}</div>`;
    $$('[data-art]', body).forEach(b => b.onclick = () => openArtifact(b.dataset.art));
  }
  function openArtifact(id) {
    const a = STATE.artifacts.find(x => x.id === id); if (!a) return;
    openSheet(a.title, timeAgo(a.createdAt), `
      ${a.image ? `<img src="${esc(a.image)}" alt="" style="width:100%;border-radius:20px;border:1px solid var(--border);margin-bottom:12px">` : ''}
      ${a.text ? `<div class="bubble" dir="auto" style="background:transparent;border:none;padding:0;backdrop-filter:none;box-shadow:none">${renderMarkdown(a.text)}</div>` : ''}
      <div class="result-actions">
        ${a.text ? `<button type="button" class="ghost-btn" id="art-copy">${IC.copy}${t('کپی', 'Copy')}</button>` : ''}
        <button type="button" class="ghost-btn" id="art-share">${IC.share}${t('اشتراک', 'Share')}</button>
        ${a.text ? `<button type="button" class="ghost-btn" id="art-speak">${IC.speaker}${t('خواندن', 'Speak')}</button>` : ''}
        <button type="button" class="ghost-btn danger-btn" id="art-del">${IC.trash}${t('حذف', 'Delete')}</button>
      </div>`);
    const sh = $('.sheet.open');
    const cp = $('#art-copy', sh); if (cp) cp.onclick = () => copyText(a.text);
    const sr = $('#art-share', sh); if (sr) sr.onclick = () => { if (a.image) shareImage(a.image, a.text || a.title); else shareText(a.text || a.title, a.title); };
    const sp = $('#art-speak', sh); if (sp) sp.onclick = () => speakStandalone(a.text);
    const dl = $('#art-del', sh); if (dl) dl.onclick = () => { STATE.artifacts = STATE.artifacts.filter(x => x.id !== a.id); persist(); closeSheet(); renderStudio(); toast(t('حذف شد', 'Deleted')); };
  }

  /* ============================================================
     SETTINGS
  ============================================================ */
  function renderSettings() {
    const root = $('#view-settings'); if (!root) return;
    const s = STATE.settings;
    const provs = STATE.providers || [];
    const defP = resolveProvider('chat'), visP = resolveProvider('vision'), liveP = resolveProvider('live'), imgP = resolveProvider('image');
    const dev = (() => { try { return native() && native().getDeviceInfo ? JSON.parse(native().getDeviceInfo()) : null; } catch (e) { return null; } })();
    root.innerHTML = `
      <div class="page-scroll settings-wrap">
        <div class="set-hero">
          <div class="orb"><img src="${avatarSrc(s.avatar)}" alt=""></div>
          <div class="set-hero-t"><b>${esc(assistantName())}</b><small>${t('همراه هوشمند تو', 'Your personal AI companion')}${s.userName ? ' · ' + esc(s.userName) : ''}</small></div>
          <span class="badge green">${IC.bolt}${t('آماده', 'Ready')}</span>
        </div>

        <div class="set-section"><span class="eyebrow">${t('هویت Zuzo', 'Zuzo identity')}</span></div>
        <div class="set-card">
          <label class="field-label" style="margin-top:0">${t('نام تو', 'Your name')}</label>
          <input class="set-input" id="set-user-name" value="${esc(s.userName || '')}" placeholder="${t('مثلاً محمدامین', 'e.g. Alex')}" maxlength="30">
          <label class="field-label">${t('نام دستیار', 'Assistant name')}</label>
          <input class="set-input" id="set-name" value="${esc(s.name || '')}" placeholder="Zuzo" maxlength="24">
          <label class="field-label">${t('چهره دستیار', 'Assistant face')}</label>
          <div class="avatar-grid" id="set-avatars">${AVATARS.map(av => `<button type="button" class="avatar-pick ${s.avatar === av ? 'on' : ''}" data-av="${av}"><img src="${avatarSrc(av)}" alt=""></button>`).join('')}</div>
          <label class="field-label">${t('رنگ اصلی', 'Accent color')}</label>
          <div class="swatches" id="set-swatches">${Object.entries(ACCENTS).map(([k, v]) => `<button type="button" class="swatch ${s.accent === k ? 'on' : ''}" data-acc="${k}" style="background:linear-gradient(135deg,${v.a},${v.b})" title="${esc(isFa() ? v.fa : v.en)}"></button>`).join('')}</div>
          <label class="field-label">${t('شخصیت و لحن', 'Persona & tone')}</label>
          <textarea class="set-textarea" id="set-persona" placeholder="${t('مثلاً: گرم، صمیمی، دقیق و کمی شوخ', 'e.g. warm, thoughtful, concise and a little witty')}">${esc(s.persona || '')}</textarea>
          <label class="field-label">${t('حافظه', 'Memory')}</label>
          <textarea class="set-textarea" id="set-memory" placeholder="${t('چیزهایی که Zuzo باید درباره تو بداند…', 'Things Zuzo should remember about you…')}">${esc(s.memory || '')}</textarea>
        </div>

        <div class="set-section"><span class="eyebrow">${t('پرووایدرها و مدل‌ها', 'Providers & models')}</span><button type="button" class="link-btn" id="set-add-provider">${t('افزودن', 'Add')} +</button></div>
        <div class="set-card">
          ${provs.length ? provs.map(p => {
            const c = modelCaps(p);
            const tags = [c.vision ? t('بینایی', 'Vision') : '', c.audio ? t('صدا', 'Audio') : '', c.coding ? t('کد', 'Code') : '', c.image ? t('تصویرسازی', 'Image') : ''].filter(Boolean);
            return `<div class="provider-card">
              <div class="provider-top">
                <span class="provider-ic">${IC.bolt}</span>
                <div class="provider-info"><b>${esc(p.name || 'Provider')}${s.defaultProviderId === p.id ? ` <span class="badge">${t('پیش‌فرض', 'Default')}</span>` : ''}</b><small dir="ltr">${esc(p.model || '—')} · ${esc(p.baseUrl || '')}</small></div>
                <div class="provider-acts">
                  <button type="button" data-prov-edit="${esc(p.id)}" title="${t('ویرایش', 'Edit')}">${IC.edit}</button>
                  <button type="button" class="del" data-prov-del="${esc(p.id)}" title="${t('حذف', 'Delete')}">${IC.trash}</button>
                </div>
              </div>
              <div class="provider-tags">${tags.map(x => `<span class="badge">${esc(x)}</span>`).join('')}${p.apiKey ? `<span class="badge gray">${IC.key}${t('کلید ثبت‌شده', 'Key saved')}</span>` : ''}${p.local ? `<span class="badge gray">${t('لوکال', 'Local')}</span>` : ''}</div>
            </div>`;
          }).join('') : `<div class="empty-card">${t('هنوز پرووایدری اضافه نکرده‌ای. با دکمه + یکی از سرویس‌ها را وصل کن تا گفتگو، صدا و تصویر فعال شوند.', 'No providers yet. Tap + to connect a service and unlock chat, voice and vision.')}</div>`}
          <div class="provider-actions-row">
            <button type="button" class="ghost-btn" id="set-test-def">${IC.bolt}${t('تست اتصال', 'Test connection')}</button>
            <button type="button" class="primary-btn" id="set-add-provider2">${IC.plus}${t('پرووایدر جدید', 'New provider')}</button>
          </div>
        </div>
        <div class="set-card">
          <div class="set-row"><div class="inf"><b>${t('مدل گفتگو', 'Chat model')}</b><small>${t('پیش‌فرض همه گفتگوها', 'Default for chats')}</small></div><button type="button" class="link-btn" id="set-pick-chat">${esc(defP ? defP.name + ' · ' + defP.model : t('انتخاب', 'Choose'))}</button></div>
          <div class="set-row"><div class="inf"><b>${t('مدل بینایی', 'Vision model')}</b><small>${t('تشخیص خودکار توانایی مدل‌ها', 'Auto capability detection')}</small></div><button type="button" class="link-btn" id="set-pick-vision">${esc(visP ? visP.name + ' · ' + visP.model : t('انتخاب', 'Choose'))}</button></div>
          <div class="set-row"><div class="inf"><b>${t('مدل Live', 'Live model')}</b><small>${t('گفتگوی صوتی', 'Voice conversation')}</small></div><button type="button" class="link-btn" id="set-pick-live">${esc(liveP ? liveP.name + ' · ' + liveP.model : t('انتخاب', 'Choose'))}</button></div>
          <div class="set-row"><div class="inf"><b>${t('مدل تصویرسازی', 'Image model')}</b><small>${t('ساخت تصویر با هوش مصنوعی', 'AI image generation')}</small></div><button type="button" class="link-btn" id="set-pick-image">${esc(imgP && modelCaps(imgP).image ? (imgP.imageModel || imgP.name + ' · ' + imgP.model) : t('انتخاب', 'Choose'))}</button></div>
        </div>

        <div class="set-section"><span class="eyebrow">${t('ظاهر و زبان', 'Appearance & language')}</span></div>
        <div class="set-card">
          <div class="set-row"><div class="inf"><b>${t('پوسته', 'Theme')}</b><small>${t('تاریک، روشن یا هماهنگ با سیستم', 'Dark, light or follow system')}</small></div>
            <div class="chip-row" id="set-theme">
              ${[['dark', IC.moon, t('تاریک', 'Dark')], ['light', IC.sun, t('روشن', 'Light')], ['system', IC.monitor, t('سیستم', 'System')]].map(([k, ic, lab]) => `<button type="button" class="chip ${s.theme === k ? 'active' : ''}" data-theme="${k}" style="height:30px;padding:0 9px;font-size:10px">${ic}${esc(lab)}</button>`).join('')}
            </div></div>
          <div class="set-row"><div class="inf"><b>${t('زبان برنامه', 'App language')}</b><small>${t('رابط کاربری و جهت متن', 'Interface language and direction')}</small></div>
            <div class="chip-row" id="set-uilang">${[['fa', 'فارسی'], ['en', 'English']].map(([k, lab]) => `<button type="button" class="chip ${s.uiLang === k ? 'active' : ''}" data-uilang="${k}" style="height:30px;padding:0 10px;font-size:10px">${lab}</button>`).join('')}</div></div>
          <div class="set-row"><div class="inf"><b>${t('زبان پاسخ', 'Reply language')}</b><small>${t('مدل با چه زبانی جواب بدهد', 'Language the model replies in')}</small></div>
            <select class="set-select" id="set-replylang" style="width:118px;padding:8px 10px;font-size:11px">
              <option value="auto" ${s.replyLang === 'auto' ? 'selected' : ''}>${t('خودکار', 'Auto')}</option>
              <option value="fa" ${s.replyLang === 'fa' ? 'selected' : ''}>فارسی</option>
              <option value="en" ${s.replyLang === 'en' ? 'selected' : ''}>English</option>
            </select></div>
        </div>
        <div class="set-section"><span class="eyebrow">${t('صدا و حرکت', 'Voice & motion')}</span></div>
        <div class="set-card">
          <div class="set-row"><div class="inf"><b>${t('خواندن خودکار پاسخ‌ها', 'Auto-speak replies')}</b><small>${t('پاسخ‌ها بلافاصله خوانده شوند', 'Read replies aloud automatically')}</small></div><button type="button" class="switch ${s.autoSpeak ? 'on' : ''}" id="set-autospeak"></button></div>
          <div class="set-row"><div class="inf"><b>${t('لرزش لمسی', 'Haptic feedback')}</b><small>${t('بازخورد لرزشی دکمه‌ها', 'Gentle vibration on actions')}</small></div><button type="button" class="switch ${s.haptics ? 'on' : ''}" id="set-haptics"></button></div>
          <div class="set-row" style="flex-direction:column;align-items:stretch;gap:8px"><div class="inf"><b>${t('سرعت صدای TTS', 'TTS speech rate')}</b><small>${t('سرعت خواندن پاسخ‌ها', 'How fast replies are spoken')}</small></div><input type="range" id="set-ttsrate" min="0.6" max="1.5" step="0.05" value="${s.ttsRate || 1}" style="width:100%;accent-color:var(--accent)"></div>
        </div>

        <div class="set-section"><span class="eyebrow">${t('داده‌ها', 'Data')}</span></div>
        <div class="set-card">
          <div class="set-row"><div class="inf"><b>${t('پاک کردن گفتگوها', 'Clear chats')}</b><small>${t('همه گفتگوها حذف می‌شوند', 'Delete all conversations')}</small></div><button type="button" class="ghost-btn danger-btn" id="set-clear-chats" style="height:34px;padding:0 11px;font-size:10.5px">${t('پاک کردن', 'Clear')}</button></div>
          <div class="set-row"><div class="inf"><b>${t('پاک کردن آرتیفکت‌ها', 'Clear artifacts')}</b><small>${t('همه ذخیره‌ها حذف می‌شوند', 'Delete all saved artifacts')}</small></div><button type="button" class="ghost-btn danger-btn" id="set-clear-arts" style="height:34px;padding:0 11px;font-size:10.5px">${t('پاک کردن', 'Clear')}</button></div>
          <div class="set-row"><div class="inf"><b>${t('بازنشانی کامل', 'Reset app')}</b><small>${t('حذف تنظیمات، پرووایدرها و همه داده‌ها', 'Erase settings, providers and all data')}</small></div><button type="button" class="ghost-btn danger-btn" id="set-reset" style="height:34px;padding:0 11px;font-size:10.5px">${t('بازنشانی', 'Reset')}</button></div>
        </div>

        <div class="set-section"><span class="eyebrow">${t('درباره', 'About')}</span></div>
        <div class="set-card">
          <div class="set-row"><div class="inf"><b>Zuzo Mobile</b><small>${t('نسخه', 'Version')} 1.3.9 · ${t('اندروید', 'Android')}${dev && dev.android ? ' ' + esc(dev.android) : ''}${dev && dev.model ? ' · ' + esc(dev.model) : ''}</small></div><span class="badge">${IC.heart}${t('ساخته‌شده با عشق', 'Made with love')}</span></div>
          <div class="set-row"><div class="inf"><b>${t('حریم خصوصی', 'Privacy')}</b><small>${t('گفتگوها، کلیدها و تنظیمات فقط روی همین دستگاه ذخیره می‌شوند و مستقیم به پرووایدر انتخابی تو می‌روند.', 'Chats, keys and settings stay on this device and go directly to your chosen provider.')}</small></div></div>
        </div>
        <div style="text-align:center;padding:12px 0 4px;color:var(--faint);font-size:10px">Zuzo · ${t('همراه هوشمند تو', 'Your personal AI companion')}</div>
      </div>`;

    // identity
    const bindText = (sel, key, max) => { const el = $(sel, root); if (!el) return; el.onchange = () => { STATE.settings[key] = el.value.trim().slice(0, max || 2000); persist(); if (key === 'name' || key === 'userName') { renderTopbar(); renderChat(); renderLive(); } toast(t('ذخیره شد', 'Saved')); }; };
    bindText('#set-user-name', 'userName', 30); bindText('#set-name', 'name', 24); bindText('#set-persona', 'persona', 1200); bindText('#set-memory', 'memory', 2000);
    $$('#set-avatars [data-av]', root).forEach(b => b.onclick = () => { haptic(); STATE.settings.avatar = b.dataset.av; persist(); applyTheme(); renderSettings(); renderChat(); renderTopbar(); renderLive(); });
    $$('#set-swatches [data-acc]', root).forEach(b => b.onclick = () => { haptic(); STATE.settings.accent = b.dataset.acc; persist(); applyTheme(); renderSettings(); renderChat(); renderLive(); });
    // providers
    const openAdd = () => { haptic(); openProviderSheet(null); };
    const a1 = $('#set-add-provider', root); if (a1) a1.onclick = openAdd;
    const a2 = $('#set-add-provider2', root); if (a2) a2.onclick = openAdd;
    $$('[data-prov-edit]', root).forEach(b => b.onclick = () => { haptic(); openProviderSheet(b.dataset.provEdit); });
    $$('[data-prov-del]', root).forEach(b => b.onclick = () => {
      const p = providerById(b.dataset.provDel); if (!p) return;
      confirmModal(t('حذف پرووایدر؟', 'Delete provider?'), t('پرووایدر «', 'Provider “') + (p.name || '') + t('» حذف می‌شود. گفتگوها باقی می‌مانند.', '” will be removed. Chats stay.'), t('حذف', 'Delete'), () => {
        STATE.providers = STATE.providers.filter(x => x.id !== p.id);
        if (STATE.settings.defaultProviderId === p.id) STATE.settings.defaultProviderId = '';
        if (STATE.settings.visionProviderId === p.id) STATE.settings.visionProviderId = '';
        if (STATE.settings.liveProviderId === p.id) STATE.settings.liveProviderId = '';
        if (STATE.settings.imageProviderId === p.id) STATE.settings.imageProviderId = '';
        persist(); renderSettings(); renderChat(); toast(t('پرووایدر حذف شد', 'Provider deleted'));
      });
    });
    const testDef = $('#set-test-def', root);
    if (testDef) testDef.onclick = async () => {
      const p = resolveProvider('chat');
      if (!p) { toast(t('پرووایدری نداری', 'No provider yet')); return; }
      testDef.disabled = true; const old = testDef.innerHTML; testDef.innerHTML = `<span class="spinner" style="width:14px;height:14px"></span>${t('در حال تست…', 'Testing…')}`;
      const r = await testProvider(p);
      testDef.disabled = false; testDef.innerHTML = old;
      toast(r.ok ? (r.warning || t('اتصال موفق بود ✓', 'Connection OK ✓')) : t('اتصال ناموفق: ', 'Connection failed: ') + r.error);
    };
    const pick = (id, mode) => { const el = $(id, root); if (el) el.onclick = () => { haptic(); openModelPicker(mode); }; };
    pick('#set-pick-chat', 'chat'); pick('#set-pick-vision', 'vision'); pick('#set-pick-live', 'live'); pick('#set-pick-image', 'image');
    // appearance
    $$('#set-theme [data-theme]', root).forEach(b => b.onclick = () => { haptic(); STATE.settings.theme = b.dataset.theme; persist(); applyTheme(); renderSettings(); });
    $$('#set-uilang [data-uilang]', root).forEach(b => b.onclick = () => { haptic(); STATE.settings.uiLang = b.dataset.uilang; persist(); applyLang(); renderAll(); });
    const rl = $('#set-replylang', root); if (rl) rl.onchange = () => { STATE.settings.replyLang = rl.value; persist(); };
    const as = $('#set-autospeak', root); if (as) as.onclick = () => { haptic(); STATE.settings.autoSpeak = !STATE.settings.autoSpeak; as.classList.toggle('on', STATE.settings.autoSpeak); persist(); };
    const hp = $('#set-haptics', root); if (hp) hp.onclick = () => { haptic(); STATE.settings.haptics = !STATE.settings.haptics; hp.classList.toggle('on', STATE.settings.haptics); persist(); };
    const tr = $('#set-ttsrate', root); if (tr) tr.oninput = () => { STATE.settings.ttsRate = Number(tr.value) || 1; persist(); };
    // data
    const cc = $('#set-clear-chats', root); if (cc) cc.onclick = () => confirmModal(t('پاک کردن همه گفتگوها؟', 'Clear all chats?'), t('همه گفتگوها برای همیشه حذف می‌شوند.', 'All conversations will be deleted permanently.'), t('پاک کردن', 'Clear'), () => { STATE.chats = [{ id: 'main', title: t('گفتگوی اصلی', 'Main chat'), createdAt: Date.now(), updatedAt: Date.now(), messages: [] }]; STATE.activeChatId = 'main'; persist(); renderChat(); toast(t('گفتگوها پاک شدند', 'Chats cleared')); });
    const ca = $('#set-clear-arts', root); if (ca) ca.onclick = () => confirmModal(t('پاک کردن آرتیفکت‌ها؟', 'Clear artifacts?'), t('همه ذخیره‌ها حذف می‌شوند.', 'All saved artifacts will be deleted.'), t('پاک کردن', 'Clear'), () => { STATE.artifacts = []; persist(); renderStudio(); renderSettings(); toast(t('آرتیفکت‌ها پاک شدند', 'Artifacts cleared')); });
    const rs = $('#set-reset', root); if (rs) rs.onclick = () => confirmModal(t('بازنشانی کامل برنامه؟', 'Reset the whole app?'), t('تنظیمات، پرووایدرها، گفتگوها و آرتیفکت‌ها پاک می‌شوند.', 'Settings, providers, chats and artifacts will be erased.'), t('بازنشانی', 'Reset'), () => { try { localStorage.removeItem(STORE_KEY); } catch (e) {} STATE = freshState(); RUNTIME.attach = null; RUNTIME.studioImage = ''; RUNTIME.visionResult = ''; persist(); applyTheme(); applyLang(); renderAll(); maybeOnboard(); });
  }

  function openProviderSheet(editId) {
    const existing = editId ? providerById(editId) : null;
    const draft = existing ? JSON.parse(JSON.stringify(existing)) : { id: '', name: '', baseUrl: '', apiKey: '', model: '', imageModel: '', systemPrompt: '', local: false };
    let presetId = existing ? (PROVIDER_PRESETS.find(x => x.baseUrl && x.baseUrl === existing.baseUrl) || {}).id || 'custom' : 'openai';
    if (!existing) {
      const first = PROVIDER_PRESETS[0];
      Object.assign(draft, { name: first.name, baseUrl: first.baseUrl, model: first.model, imageModel: first.imageModel || '' });
    }
    const sheetHtml = () => `
      <div class="preset-grid" id="pv-presets">
        ${PROVIDER_PRESETS.map(pr => `<button type="button" class="preset-btn ${presetId === pr.id ? 'on' : ''}" data-preset="${pr.id}"><span class="preset-dot" style="background:${pr.color}">${pr.letter}</span><span>${esc(pr.name)}</span></button>`).join('')}
      </div>
      <label class="field-label" style="margin-top:0">${t('نام پرووایدر', 'Provider name')}</label>
      <input class="set-input" id="pv-name" value="${esc(draft.name || '')}" placeholder="${t('مثلاً OpenAI شخصی', 'e.g. My OpenAI')}">
      <label class="field-label">${t('آدرس Base URL', 'Base URL')}</label>
      <input class="set-input" id="pv-url" dir="ltr" value="${esc(draft.baseUrl || '')}" placeholder="https://api.openai.com/v1">
      <label class="field-label">${t('کلید API', 'API key')}</label>
      <div class="input-wrap"><input class="set-input" id="pv-key" type="password" dir="ltr" value="${esc(draft.apiKey || '')}" placeholder="sk-..." style="padding-left:42px"><button type="button" class="eye" id="pv-eye">${IC.eye}</button></div>
      <label class="field-label">${t('نام مدل گفتگو', 'Chat model')}</label>
      <input class="set-input" id="pv-model" dir="ltr" value="${esc(draft.model || '')}" placeholder="gpt-4o-mini">
      <label class="field-label">${t('مدل تصویرسازی (اختیاری)', 'Image model (optional)')}</label>
      <input class="set-input" id="pv-image-model" dir="ltr" value="${esc(draft.imageModel || '')}" placeholder="gpt-image-1 / dall-e-3">
      <label class="field-label">${t('دستور سیستمی (اختیاری)', 'System prompt (optional)')}</label>
      <textarea class="set-textarea" id="pv-sys" placeholder="${t('مثلاً: همیشه فارسی و خلاصه جواب بده', 'e.g. Always answer in Persian, concisely')}">${esc(draft.systemPrompt || '')}</textarea>
      <div class="test-status" id="pv-status"></div>
      <div class="provider-actions-row">
        <button type="button" class="ghost-btn" id="pv-test">${IC.bolt}${t('تست اتصال', 'Test connection')}</button>
        <button type="button" class="primary-btn" id="pv-save">${IC.check}${t('ذخیره', 'Save')}</button>
      </div>
      ${existing ? `<button type="button" class="ghost-btn danger-btn" id="pv-del" style="width:100%;margin-top:8px;height:40px">${IC.trash}${t('حذف پرووایدر', 'Delete provider')}</button>` : ''}`;
    openSheet(existing ? t('ویرایش پرووایدر', 'Edit provider') : t('افزودن پرووایدر', 'Add provider'), t('هر سرویس سازگار با OpenAI؛ کلید فقط روی همین دستگاه می‌ماند', 'Any OpenAI-compatible service; the key stays on this device'), sheetHtml());
    const sh = $('.sheet.open');
    const collect = () => ({
      name: ($('#pv-name', sh).value || '').trim() || 'Provider',
      baseUrl: ($('#pv-url', sh).value || '').trim(),
      apiKey: ($('#pv-key', sh).value || '').trim(),
      model: ($('#pv-model', sh).value || '').trim(),
      imageModel: ($('#pv-image-model', sh).value || '').trim(),
      systemPrompt: ($('#pv-sys', sh).value || '').trim()
    });
    const setPreset = id => {
      const pr = PROVIDER_PRESETS.find(x => x.id === id); if (!pr) return;
      presetId = id;
      $$('[data-preset]', sh).forEach(b => b.classList.toggle('on', b.dataset.preset === id));
      $('#pv-name', sh).value = pr.name === 'سفارشی' ? '' : pr.name;
      $('#pv-url', sh).value = pr.baseUrl || '';
      $('#pv-model', sh).value = pr.model || '';
      $('#pv-image-model', sh).value = pr.imageModel || '';
      if (pr.id === 'openai') $('#pv-key', sh).value = '';
      if (pr.apiKey) $('#pv-key', sh).value = pr.apiKey;
    };
    $$('[data-preset]', sh).forEach(b => b.onclick = () => { haptic(); setPreset(b.dataset.preset); });
    $('#pv-eye', sh).onclick = () => { const k = $('#pv-key', sh); const show = k.type === 'password'; k.type = show ? 'text' : 'password'; $('#pv-eye', sh).innerHTML = show ? IC.eyeOff : IC.eye; };
    $('#pv-test', sh).onclick = async () => {
      const c = collect(); if (!c.baseUrl) { toast(t('آدرس Base URL را وارد کن', 'Enter a Base URL')); return; }
      const st = $('#pv-status', sh); st.className = 'test-status'; st.textContent = t('در حال تست اتصال…', 'Testing connection…');
      const btn = $('#pv-test', sh); btn.disabled = true;
      const r = await testProvider(c);
      btn.disabled = false;
      if (r.ok) { st.className = 'test-status ok'; st.textContent = r.warning || t('اتصال موفق بود ✓', 'Connection OK ✓'); }
      else { st.className = 'test-status err'; st.textContent = t('خطا: ', 'Error: ') + r.error; }
    };
    $('#pv-save', sh).onclick = () => {
      const c = collect();
      if (!c.baseUrl || !c.model) { toast(t('آدرس و نام مدل لازم است', 'Base URL and model are required')); return; }
      if (!/^https?:\/\//i.test(c.baseUrl)) { toast(t('آدرس باید با http یا https شروع شود', 'URL must start with http or https')); return; }
      let p;
      if (existing) { p = existing; Object.assign(existing, c); }
      else {
        p = Object.assign({ id: uid(), createdAt: Date.now(), local: /localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\./i.test(c.baseUrl) }, c);
        STATE.providers.push(p);
        if (!STATE.settings.defaultProviderId) STATE.settings.defaultProviderId = p.id;
      }
      if (!STATE.settings.defaultProviderId) STATE.settings.defaultProviderId = p.id;
      persist(); closeSheet(); renderSettings(); renderChat(); updateComposer();
      toast(existing ? t('پرووایدر ذخیره شد', 'Provider saved') : t('پرووایدر اضافه شد', 'Provider added'));
    };
    const del = $('#pv-del', sh);
    if (del) del.onclick = () => {
      confirmModal(t('حذف پرووایدر؟', 'Delete provider?'), t('پرووایدر حذف می‌شود.', 'The provider will be removed.'), t('حذف', 'Delete'), () => {
        STATE.providers = STATE.providers.filter(x => x.id !== existing.id);
        if (STATE.settings.defaultProviderId === existing.id) STATE.settings.defaultProviderId = '';
        if (STATE.settings.visionProviderId === existing.id) STATE.settings.visionProviderId = '';
        if (STATE.settings.liveProviderId === existing.id) STATE.settings.liveProviderId = '';
        if (STATE.settings.imageProviderId === existing.id) STATE.settings.imageProviderId = '';
        persist(); closeSheet(); renderSettings(); renderChat(); toast(t('حذف شد', 'Deleted'));
      });
    };
  }

  function openModelPicker(mode) {
    const titles = { chat: t('مدل گفتگو', 'Chat model'), vision: t('مدل بینایی', 'Vision model'), live: t('مدل Live', 'Live model'), image: t('مدل تصویرسازی', 'Image model') };
    const subs = { chat: t('مدل پیش‌فرض همه گفتگوها', 'Default for all chats'), vision: t('برای تحلیل عکس و صفحه', 'For image analysis'), live: t('برای گفتگوی صوتی', 'For voice conversation'), image: t('برای ساخت تصویر', 'For image generation') };
    const currentId = mode === 'chat' ? STATE.settings.defaultProviderId : mode === 'vision' ? STATE.settings.visionProviderId : mode === 'live' ? STATE.settings.liveProviderId : STATE.settings.imageProviderId;
    const list = STATE.providers || [];
    const html = `
      <div class="pick-list" id="mp-list">
        ${list.length ? list.map(p => {
          const caps = modelCaps(p);
          const tags = [];
          if (caps.vision) tags.push(t('بینایی', 'Vision'));
          if (caps.audio) tags.push(t('صدا', 'Audio'));
          if (caps.coding) tags.push(t('کد', 'Code'));
          if (caps.image) tags.push(t('تصویرسازی', 'Image'));
          const on = currentId ? currentId === p.id : false;
          return `<button type="button" class="pick-item ${on ? 'on' : ''}" data-mp="${esc(p.id)}">
            <span class="pick-ic">${IC.bolt}</span>
            <span class="pick-t"><b>${esc(p.name || 'Provider')}</b><small dir="ltr">${esc(p.model || '—')}${p.imageModel && mode === 'image' ? ' · ' + esc(p.imageModel) : ''}</small><span class="pick-tags">${tags.map(x => `<span class="badge">${esc(x)}</span>`).join('')}</span></span>
            ${on ? `<span class="pick-check">${IC.check}</span>` : ''}
          </button>`;
        }).join('') : `<div class="empty-card">${t('هنوز پرووایدری اضافه نکرده‌ای.', 'No providers yet.')}</div>`}
      </div>
      <div class="provider-actions-row"><button type="button" class="primary-btn" id="mp-add">${IC.plus}${t('افزودن پرووایدر جدید', 'Add a new provider')}</button></div>`;
    openSheet(titles[mode] || t('انتخاب مدل', 'Choose model'), subs[mode] || t('مدل مناسب را انتخاب کن', 'Pick a suitable model'), html);
    const sh = $('.sheet.open');
    $$('[data-mp]', sh).forEach(b => b.onclick = () => {
      haptic();
      const id = b.dataset.mp;
      if (mode === 'chat') STATE.settings.defaultProviderId = id;
      else if (mode === 'vision') STATE.settings.visionProviderId = id;
      else if (mode === 'live') STATE.settings.liveProviderId = id;
      else STATE.settings.imageProviderId = id;
      persist(); closeSheet();
      renderChat(); renderStudio(); renderSettings(); updateComposer();
      toast(t('مدل انتخاب شد', 'Model selected'));
    });
    $('#mp-add', sh).onclick = () => { closeSheet(); setTimeout(() => openProviderSheet(null), 180); };
  }

  /* ============================================================
     SHEETS / MODALS / HISTORY
  ============================================================ */
  let sheetOpen = false;
  function openSheet(title, sub, bodyHtml) {
    closeSheet(true);
    const backdrop = $('#sheet-backdrop'), root = $('#sheet-root');
    root.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">
      <div class="sheet-handle"></div>
      <div class="sheet-hd"><div><h3>${esc(title || '')}</h3>${sub ? `<p>${esc(sub)}</p>` : ''}</div><button type="button" class="sheet-close" id="sheet-close">${IC.close}</button></div>
      <div class="sheet-body">${bodyHtml || ''}</div>
    </div>`;
    sheetOpen = true;
    requestAnimationFrame(() => { backdrop.classList.add('show'); const sh = $('.sheet', root); if (sh) sh.classList.add('open'); });
    $('#sheet-close', root).onclick = () => closeSheet();
    backdrop.onclick = () => closeSheet();
  }
  function closeSheet(instant) {
    const backdrop = $('#sheet-backdrop'), root = $('#sheet-root');
    if (!root) return;
    const sh = $('.sheet', root);
    sheetOpen = false;
    if (sh) sh.classList.remove('open');
    if (backdrop) backdrop.classList.remove('show');
    if (instant) { root.innerHTML = ''; return; }
    setTimeout(() => { if (!sheetOpen && root) root.innerHTML = ''; }, 300);
  }
  function openHistorySheet() {
    const chats = STATE.chats || [];
    const html = `
      <div class="search-box">${IC.search}<input id="hist-search" placeholder="${t('جستجوی گفتگو…', 'Search chats…')}" dir="auto"></div>
      <div id="hist-list"></div>
      <button type="button" class="primary-btn" id="hist-new" style="width:100%;margin-top:6px">${IC.plus}${t('گفتگوی جدید', 'New chat')}</button>`;
    openSheet(t('گفتگوها', 'Conversations'), t('گفتگوهای اصلی و کناری تو', 'Your main and side chats'), html);
    const sh = $('.sheet.open');
    const renderList = (q) => {
      const term = (q || '').trim().toLowerCase();
      const list = chats.filter(c => !term || (c.title || '').toLowerCase().includes(term) || (c.messages || []).some(m => (m.text || '').toLowerCase().includes(term)));
      const box = $('#hist-list', sh);
      box.innerHTML = list.length ? list.map(c => {
        const last = [...(c.messages || [])].reverse().find(m => m.text);
        return `<div class="hist-item ${c.id === STATE.activeChatId ? 'on' : ''}" data-hid="${esc(c.id)}">
          <button type="button" class="hist-main" data-hopen="${esc(c.id)}"><b>${esc(c.title || t('گفتگو', 'Chat'))}</b><small>${esc(last ? last.text.slice(0, 80) : t('بدون پیام', 'No messages'))} · ${esc(timeAgo(c.updatedAt || c.createdAt))}</small></button>
          <button type="button" class="hist-del" data-hdel="${esc(c.id)}">${IC.trash}</button>
        </div>`;
      }).join('') : `<div class="empty-card">${t('گفتگویی پیدا نشد', 'No chats found')}</div>`;
      $$('[data-hopen]', box).forEach(b => b.onclick = () => { haptic(); switchChat(b.dataset.hopen); });
      $$('[data-hdel]', box).forEach(b => b.onclick = () => { haptic(); confirmModal(t('حذف گفتگو؟', 'Delete chat?'), t('این گفتگو برای همیشه حذف می‌شود.', 'This conversation will be deleted permanently.'), t('حذف', 'Delete'), () => deleteChat(b.dataset.hdel)); });
    };
    renderList('');
    $('#hist-search', sh).oninput = e => renderList(e.target.value);
    $('#hist-new', sh).onclick = () => { haptic(); startNewChat(); };
  }
  function confirmModal(title, text, confirmLabel, onConfirm) {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-backdrop" id="cm-backdrop"></div><div class="modal">
      <h3>${esc(title)}</h3><p>${esc(text)}</p>
      <div class="modal-actions"><button type="button" class="ghost-btn" id="cm-cancel">${t('انصراف', 'Cancel')}</button><button type="button" class="primary-btn" id="cm-ok" style="background:linear-gradient(135deg,#FB7185,#F43F5E);box-shadow:none">${esc(confirmLabel || t('تأیید', 'Confirm'))}</button></div>
    </div>`;
    root.classList.add('show');
    const close = () => { root.classList.remove('show'); setTimeout(() => { if (!root.classList.contains('show')) root.innerHTML = ''; }, 250); };
    $('#cm-cancel').onclick = close;
    $('#cm-backdrop').onclick = close;
    $('#cm-ok').onclick = () => { close(); try { onConfirm && onConfirm(); } catch (e) {} };
  }

  /* ============================================================
     ONBOARDING
  ============================================================ */
  function maybeOnboard() {
    if (STATE.settings.onboarded) return;
    const root = $('#modal-root');
    let step = 0;
    const draft = { userName: STATE.settings.userName || '', name: STATE.settings.name || '', avatar: STATE.settings.avatar || 'avatar-01', accent: STATE.settings.accent || 'violet', preset: 'openai', apiKey: '', baseUrl: PROVIDER_PRESETS[0].baseUrl, model: PROVIDER_PRESETS[0].model, nameProvider: 'OpenAI' };
    const render = () => {
      const pr = PROVIDER_PRESETS.find(x => x.id === draft.preset) || PROVIDER_PRESETS[0];
      root.innerHTML = `<div class="onboard">
        <div class="onboard-top"><span class="eyebrow">Zuzo · ${t('خوش آمدی', 'Welcome')}</span><button type="button" class="onboard-skip" id="ob-skip">${t('رد کردن', 'Skip')}</button></div>
        <div class="onboard-hero">
          <div class="orb"><img src="${avatarSrc(draft.avatar)}" alt=""></div>
          ${step === 0 ? `<h1>${t('سلام! من <em>Zuzo</em> هستم', 'Hi, I am <em>Zuzo</em>')}</h1><p>${t('یک همراه هوشمند برای نوشتن، دیدن، شنیدن و ساختن. بیا اول خودت را به من معرفی کن.', 'A smart companion for writing, seeing, listening and creating. Let’s start with you.')}</p>` : `<h1>${t('مغز Zuzo را <em>وصل</em> کنیم', 'Let’s <em>connect</em> Zuzo’s brain')}</h1><p>${t('کلید یکی از سرویس‌های هوش مصنوعی را وارد کن. می‌توانی بعداً هم از تنظیمات اضافه کنی.', 'Add a key for an AI service. You can also do this later in Settings.')}</p>`}
        </div>
        <div class="onboard-card">
          ${step === 0 ? `
            <label class="field-label" style="margin-top:0">${t('اسم تو', 'Your name')}</label>
            <input class="set-input" id="ob-user" value="${esc(draft.userName)}" placeholder="${t('مثلاً محمدامین', 'e.g. Alex')}" maxlength="30">
            <label class="field-label">${t('اسم دستیار', 'Assistant name')}</label>
            <input class="set-input" id="ob-name" value="${esc(draft.name)}" placeholder="Zuzo" maxlength="24">
            <label class="field-label">${t('چهره', 'Face')}</label>
            <div class="avatar-grid" id="ob-avatars">${AVATARS.map(av => `<button type="button" class="avatar-pick ${draft.avatar === av ? 'on' : ''}" data-obav="${av}"><img src="${avatarSrc(av)}" alt=""></button>`).join('')}</div>
            <label class="field-label">${t('رنگ', 'Color')}</label>
            <div class="swatches" id="ob-swatches">${Object.entries(ACCENTS).map(([k, v]) => `<button type="button" class="swatch ${draft.accent === k ? 'on' : ''}" data-obacc="${k}" style="background:linear-gradient(135deg,${v.a},${v.b})"></button>`).join('')}</div>
          ` : `
            <div class="preset-grid" id="ob-presets">${PROVIDER_PRESETS.map(p => `<button type="button" class="preset-btn ${draft.preset === p.id ? 'on' : ''}" data-obpreset="${p.id}"><span class="preset-dot" style="background:${p.color}">${p.letter}</span><span>${esc(p.name)}</span></button>`).join('')}</div>
            <label class="field-label" style="margin-top:0">${t('آدرس Base URL', 'Base URL')}</label>
            <input class="set-input" id="ob-url" dir="ltr" value="${esc(draft.baseUrl)}" placeholder="https://api.openai.com/v1">
            <label class="field-label">${t('کلید API', 'API key')}</label>
            <input class="set-input" id="ob-key" type="password" dir="ltr" value="${esc(draft.apiKey)}" placeholder="sk-...">
            <label class="field-label">${t('نام مدل', 'Model')}</label>
            <input class="set-input" id="ob-model" dir="ltr" value="${esc(draft.model)}" placeholder="gpt-4o-mini">
            <div class="test-status" id="ob-status"></div>
          `}
        </div>
        <div class="onboard-foot">
          <button type="button" class="primary-btn" id="ob-next">${step === 0 ? t('ادامه', 'Continue') : t('شروع کنیم', 'Start')}</button>
          <div class="onboard-dots"><i class="${step === 0 ? 'on' : ''}"></i><i class="${step === 1 ? 'on' : ''}"></i></div>
        </div>
      </div>`;
      root.classList.add('show');
      $('#ob-skip').onclick = () => { STATE.settings.onboarded = true; persist(); root.classList.remove('show'); root.innerHTML = ''; renderAll(); };
      if (step === 0) {
        $$('[data-obav]', root).forEach(b => b.onclick = () => { draft.avatar = b.dataset.obav; render(); });
        $$('[data-obacc]', root).forEach(b => b.onclick = () => { draft.accent = b.dataset.obacc; STATE.settings.accent = draft.accent; applyTheme(); render(); });
        $('#ob-next').onclick = () => {
          draft.userName = ($('#ob-user', root).value || '').trim();
          draft.name = ($('#ob-name', root).value || '').trim();
          STATE.settings.userName = draft.userName; STATE.settings.name = draft.name; STATE.settings.avatar = draft.avatar; STATE.settings.accent = draft.accent;
          persist(); applyTheme(); step = 1; render();
        };
      } else {
        const sync = () => { draft.baseUrl = ($('#ob-url', root).value || '').trim(); draft.apiKey = ($('#ob-key', root).value || '').trim(); draft.model = ($('#ob-model', root).value || '').trim(); };
        $$('[data-obpreset]', root).forEach(b => b.onclick = () => {
          const pr = PROVIDER_PRESETS.find(x => x.id === b.dataset.obpreset); if (!pr) return;
          draft.preset = pr.id; draft.nameProvider = pr.name; draft.baseUrl = pr.baseUrl || ''; draft.model = pr.model || ''; draft.apiKey = pr.apiKey || '';
          render();
        });
        $('#ob-next').onclick = () => {
          sync();
          if (draft.baseUrl && draft.model) {
            const p = { id: uid(), createdAt: Date.now(), name: draft.nameProvider || pr.name || 'Provider', baseUrl: draft.baseUrl, apiKey: draft.apiKey, model: draft.model, imageModel: pr.imageModel || '', systemPrompt: '', local: !!pr.local };
            STATE.providers.push(p); STATE.settings.defaultProviderId = p.id;
          }
          STATE.settings.onboarded = true; persist(); root.classList.remove('show'); root.innerHTML = '';
          renderAll();
          if (STATE.providers.length) toast(t('همه‌چیز آماده است ✨', 'All set ✨'));
          else toast(t('می‌توانی بعداً از تنظیمات پرووایدر اضافه کنی', 'You can add a provider later in Settings'));
        };
      }
    };
    render();
  }

  /* ============================================================
     NAVIGATION / TOPBAR / NAV
  ============================================================ */
  const NAV_ITEMS = [
    { id: 'chat', icon: IC.chat, fa: 'گفتگو', en: 'Chat' },
    { id: 'live', icon: IC.live, fa: 'صدا', en: 'Voice' },
    { id: 'studio', icon: IC.studio, fa: 'استودیو', en: 'Studio' },
    { id: 'settings', icon: IC.settings, fa: 'تنظیمات', en: 'Settings' }
  ];
  function renderNav() {
    const nav = $('#bottom-nav'); if (!nav) return;
    nav.innerHTML = NAV_ITEMS.map(n => `<button type="button" class="nav-item ${RUNTIME.tab === n.id ? 'active' : ''}" data-tab="${n.id}">${n.icon}<span>${esc(t(n.fa, n.en))}</span></button>`).join('');
    $$('.nav-item', nav).forEach(b => b.onclick = () => { haptic(); switchTab(b.dataset.tab); });
  }
  function updateNav() {
    $$('#bottom-nav .nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === RUNTIME.tab));
  }
  function renderTopbar() {
    const tb = $('#topbar'); if (!tb) return;
    const tab = RUNTIME.tab;
    const name = assistantName();
    const provider = resolveProvider('chat');
    let status = t('آماده', 'Ready');
    if (RUNTIME.busy) status = t('در حال فکر کردن…', 'Thinking…');
    else if (provider) status = provider.model || t('متصل', 'Connected');
    else status = t('پرووایدری وصل نیست', 'No provider connected');
    if (tab === 'chat') {
      tb.innerHTML = `
        <div class="tb-id">
          <div class="orb md"><img src="${avatarSrc(STATE.settings.avatar)}" alt=""></div>
          <div class="tb-text"><b>${esc(name)}</b><small><span class="tb-dot ${RUNTIME.busy ? 'busy' : ''}"></span>${esc(status)}</small></div>
        </div>
        <div class="tb-actions">
          <button type="button" class="tb-btn" id="tb-history" aria-label="${t('گفتگوها', 'Conversations')}">${IC.history}</button>
          <button type="button" class="tb-btn accent" id="tb-new" aria-label="${t('گفتگوی جدید', 'New chat')}">${IC.plus}</button>
        </div>`;
      $('#tb-history').onclick = () => { haptic(); openHistorySheet(); };
      $('#tb-new').onclick = () => { haptic(); startNewChat(); };
    } else if (tab === 'studio') {
      tb.innerHTML = `
        <div class="tb-id"><div class="orb md"><img src="${avatarSrc(STATE.settings.avatar)}" alt=""></div><div class="tb-text"><b>${t('استودیو', 'Studio')}</b><small>${t('تصویر، تصور، آرتیفکت', 'Vision, imagination, artifacts')}</small></div></div>
        <div class="tb-actions"><button type="button" class="tb-btn" id="tb-studio-settings" aria-label="${t('تنظیمات', 'Settings')}">${IC.settings}</button></div>`;
      $('#tb-studio-settings').onclick = () => { haptic(); switchTab('settings'); };
    } else if (tab === 'settings') {
      tb.innerHTML = `
        <div class="tb-id"><div class="orb md"><img src="${avatarSrc(STATE.settings.avatar)}" alt=""></div><div class="tb-text"><b>${t('تنظیمات', 'Settings')}</b><small>${t('شخصی‌سازی Zuzo', 'Personalize Zuzo')}</small></div></div>
        <div class="tb-actions"><button type="button" class="tb-btn" id="tb-back-chat" aria-label="${t('بازگشت', 'Back to chat')}">${IC.chat}</button></div>`;
      $('#tb-back-chat').onclick = () => { haptic(); switchTab('chat'); };
    } else {
      tb.innerHTML = '';
    }
  }
  function updateTopbar() { renderTopbar(); }
  function switchTab(tab) {
    if (tab === 'live') { openLive(); return; }
    if (RUNTIME.live.active) closeLive();
    if (RUNTIME.tab === tab && tab !== 'live') { /* still re-render for freshness */ }
    RUNTIME.tab = tab;
    document.body.classList.remove('live-open');
    $$('.view').forEach(v => v.classList.remove('active'));
    const view = $('#view-' + tab); if (view) view.classList.add('active');
    if (tab === 'chat') { renderChat(); scrollChatBottom(); }
    else if (tab === 'studio') renderStudio();
    else if (tab === 'settings') renderSettings();
    renderTopbar(); updateNav();
  }
  function renderAll() {
    applyTheme(); applyLang();
    renderNav(); renderTopbar();
    const tab = RUNTIME.tab === 'live' ? 'chat' : RUNTIME.tab;
    $$('.view').forEach(v => v.classList.remove('active'));
    const view = $('#view-' + tab); if (view) view.classList.add('active');
    renderChat(); renderStudio(); renderSettings(); renderLive();
    updateNav();
  }

  /* ============================================================
     INSETS / KEYBOARD / NATIVE CALLBACKS
  ============================================================ */
  function applyInsets(o) {
    if (!o) return;
    const top = Number(o.top) || 0, bottom = Number(o.bottom) || 0, ime = Number(o.ime) || 0;
    document.documentElement.style.setProperty('--sat', top + 'px');
    document.documentElement.style.setProperty('--sab', bottom + 'px');
    document.documentElement.style.setProperty('--kb', ime + 'px');
    document.body.classList.toggle('kb-open', ime > 0);
  }
  window.__nativeInsets = function (o) { applyInsets(o); };
  function syncInsets() {
    try { if (native() && native().getInsets) applyInsets(JSON.parse(native().getInsets())); } catch (e) {}
  }
  window.__nativeBack = function () {
    const modal = $('#modal-root');
    if (modal && modal.classList.contains('show')) {
      if (modal.querySelector('.onboard')) {
        // don't close onboarding with back; exit app instead
        return false;
      }
      modal.classList.remove('show'); setTimeout(() => { if (!modal.classList.contains('show')) modal.innerHTML = ''; }, 250);
      return true;
    }
    if (sheetOpen) { closeSheet(); return true; }
    if (RUNTIME.live.active) { closeLive(); return true; }
    if (RUNTIME.tab !== 'chat') { switchTab('chat'); return true; }
    if (RUNTIME.attach) { RUNTIME.attach = null; updateAttachPreview(); updateComposer(); return true; }
    return false;
  };

  /* ============================================================
     INIT / EVENT BINDING
  ============================================================ */
  function bindStatic() {
    const input = $('#chat-input');
    if (input) {
      input.addEventListener('input', () => {
        input.style.height = 'auto';
        input.style.height = Math.min(116, input.scrollHeight) + 'px';
        updateComposer();
      });
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (RUNTIME.busy) return; sendMessage(); }
      });
    }
    const send = $('#send-btn');
    if (send) send.onclick = () => { haptic(14); if (RUNTIME.busy) stopCurrentStream(); else sendMessage(); };
    const attach = $('#attach-btn');
    if (attach) attach.onclick = () => { haptic(); openAttachSheet(); };
    const mic = $('#mic-btn');
    if (mic) mic.onclick = () => { haptic(); toggleComposerDictation(); };
    const chip = $('#model-chip');
    if (chip) chip.onclick = () => { haptic(); openModelPicker('chat'); };
  }
  function openAttachSheet() {
    openSheet(t('پیوست تصویر', 'Attach an image'), t('دوربین یا گالری؛ مدل بینایی تصویر را می‌بیند', 'Camera or gallery; the vision model will see it'), `
      <div class="preset-grid" style="grid-template-columns:1fr 1fr">
        <button type="button" class="preset-btn" id="att-camera" style="flex-direction:column;justify-content:center;padding:16px;gap:8px">${IC.camera}<span>${t('دوربین', 'Camera')}</span></button>
        <button type="button" class="preset-btn" id="att-gallery" style="flex-direction:column;justify-content:center;padding:16px;gap:8px">${IC.gallery}<span>${t('گالری', 'Gallery')}</span></button>
      </div>
      <div class="empty-card">${t('تصویر پیوست می‌شود و هنگام ارسال، به‌صورت خودکار مدل بینایی مناسب انتخاب می‌شود.', 'The image is attached and a vision-capable model is chosen automatically when you send.')}</div>`);
    const sh = $('.sheet.open');
    $('#att-camera', sh).onclick = async () => { closeSheet(); await attachFromPicker('camera'); };
    $('#att-gallery', sh).onclick = async () => { closeSheet(); await attachFromPicker('gallery'); };
  }
  function toggleComposerDictation() {
    if (RUNTIME.dictating) {
      try { if (native() && native().cancelListening) native().cancelListening(); else if (window.__browserRec) { window.__browserRec.onend = null; window.__browserRec.stop(); window.__browserRec = null; } } catch (e) {}
      RUNTIME.dictating = false; updateComposer(); return;
    }
    if (!native() || !native().startListening) {
      toast(t('دیکته در این نسخه فقط در اپ اندروید فعال است', 'Dictation is available in the Android app'));
      return;
    }
    RUNTIME.dictating = true; RUNTIME.dictTarget = 'chat';
    updateComposer();
    try { native().startListening(langTag()); } catch (e) { RUNTIME.dictating = false; updateComposer(); }
  }
  // dictation speech events are routed when not in Live
  const liveSpeechHandler = window.__nativeSpeech;
  window.__nativeSpeech = function (ev) {
    if (ev && ev.type === 'level' && !RUNTIME.live.active) return;
    if (!RUNTIME.live.active && RUNTIME.dictating) {
      if (ev && ev.type === 'partial') { toast(t('می‌شنوم… ', 'Listening… ') + (ev.text || '')); return; }
      if (ev && ev.type === 'final') {
        RUNTIME.dictating = false; updateComposer();
        const text = String(ev.text || '').trim();
        if (text) {
          const inp = $('#chat-input'); if (inp) { inp.value = (inp.value ? inp.value + ' ' : '') + text; inp.dispatchEvent(new Event('input')); inp.focus(); }
        }
        return;
      }
      if (ev && ev.type === 'error') {
        RUNTIME.dictating = false; updateComposer();
        if (ev.code !== 'no-speech') toast(t('دیکته ناموفق بود', 'Dictation failed'));
        return;
      }
      if (ev && (ev.type === 'started' || ev.type === 'ready' || ev.type === 'speech' || ev.type === 'end')) return;
    }
    if (liveSpeechHandler) liveSpeechHandler(ev);
  };

  function boot() {
    loadState();
    applyTheme(); applyLang();
    syncInsets();
    bindStatic();
    renderAll();
    updateComposer();
    setTimeout(() => {
      const sp = $('#splash'); if (sp) sp.classList.add('hide');
      setTimeout(() => { try { sp && sp.remove(); } catch (e) {} }, 700);
    }, 650);
    setTimeout(() => { if (!STATE.settings.onboarded) maybeOnboard(); }, 900);
    try { window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (STATE.settings.theme === 'system') applyTheme(); }); } catch (e) {}
    window.addEventListener('resize', () => { syncInsets(); });
    document.addEventListener('focusin', e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) { setTimeout(() => { try { e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) {} }, 220); } });
    // expose for debugging / preview
    window.__zuzo = { STATE, RUNTIME, renderAll, renderChat, renderStudio, renderSettings, renderLive, switchTab, openLive, closeLive, sendMessage, liveHandleUser, liveSetState, openModelPicker, openProviderSheet, openHistorySheet, maybeOnboard, applyTheme, applyLang, modelCaps, resolveProvider, streamChat, toast };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
