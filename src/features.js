/* Zuzo — features layer: prompt menu, Live, side panel, chat title menu,
   appearance customisation, plugins, dictation. Loaded after enhance2.js. */
(function () {
  'use strict';
  const Z = window.zuzo || null;
  const HASZ = !!Z;
  const FA_RE = /[\u0600-\u06FF]/;

  /* ---------- small helpers ---------- */
  function isFa() { return !(S && S.settings && S.settings.lang === 'English'); }
  function t(fa, en) { return isFa() ? fa : en; }
  function pluginsOn() { return Object.assign({ web: true, memory: true, voice: true, files: true }, (S && S.plugins) || {}); }
  function liveProviders() { return (S.providers || []).filter(p => p && p.baseUrl); }
  function liveProvider() {
    const list = liveProviders();
    if (!list.length) return null;
    const picked = list.find(p => p.id === (S.settings && S.settings.liveProviderId));
    if (picked) return picked;
    const caps = window.zzModelCaps || (() => ({ audio: false }));
    const dp = S.settings && (S.settings.defaultProvider || S.mode);
    const def = list.find(p => p.id === dp);
    if (def && caps(def).audio) return def;
    const auto = list.find(p => caps(p).audio);
    if (auto) return auto;
    return def || list[0] || null;
  }
  function currentWorkspace() {
    const chat = document.body.dataset.page === 'chat' ? (typeof currentChat === 'function' ? currentChat() : null) : null;
    const proj = (chat && S.projects.find(p => p.id === chat.projectId)) || (S.pendingProject && S.projects.find(p => p.id === S.pendingProject));
    return (chat && chat.workspace) || (proj && proj.workspace) || S.settings.workspace || '';
  }
  function hexToRgb(h) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(h || ''));
    if (!m) return [29, 155, 240];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }
  function charColor() { return /^#[0-9a-f]{6}$/i.test((S && S.appearance && S.appearance.charColor) || '') ? S.appearance.charColor : '#f5f2ef'; }
  window.zzCharColor = charColor;
  window.__zzRefreshChars = function () {
    const c = charColor();
    $$('#live-root agent-buddy, #mouse-root agent-buddy').forEach(el => el.setAttribute('color', c));
  };
  function shade(hex, pct) {
    const [r, g, b] = hexToRgb(hex);
    const f = v => Math.max(0, Math.min(255, Math.round(v + (pct > 0 ? (255 - v) * pct : v * pct))));
    return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  function blobToB64(blob) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => { const s = String(fr.result || ''); res(s.slice(s.indexOf(',') + 1)); };
      fr.onerror = () => rej(fr.error || new Error('read failed'));
      fr.readAsDataURL(blob);
    });
  }
  function fmtSize(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }
  function b64ToBlob(b64, type) {
    const bin = atob(b64 || '');
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: type || 'audio/mpeg' });
  }

  /* ---------- extra i18n entries for this file ---------- */
  if (typeof addEn === 'function') {
    addEn({
      'ظاهر و تم': 'Appearance & theme', 'پاسخ آماده شد': 'Reply ready', 'پلاگین روشن شد': 'Plugin turned on', 'پلاگین خاموش شد': 'Plugin turned off',
      'اجرای خودکار روشن شد': 'Start with Windows is on', 'اجرای خودکار خاموش شد': 'Start with Windows is off',
      'رنگ برنامه': 'App colors', 'رنگ تم (Accent)': 'Accent color', 'رنگ اصلی دکمه‌ها، سوییچ‌ها و فوکوس‌ها را عوض کن': 'Change the main color of buttons, switches and focus rings',
      'رنگ دلخواه را انتخاب کن یا با انتخابگر رنگ هر رنگی بده': 'Pick a color or choose any color with the color picker', 'آبی': 'Blue', 'بنفش': 'Violet', 'سبز': 'Green', 'نارنجی': 'Orange', 'صورتی': 'Pink', 'فیروزه‌ای': 'Cyan', 'طلایی': 'Gold', 'قرمز': 'Red', 'رنگ دلخواه': 'Custom color',
      'آیکون‌ها': 'Icons', 'ظاهر آیکون‌های برنامه را انتخاب کن': 'Choose how app icons look', 'استایل آیکون‌ها': 'Icon style', 'رنگ و ضخامت خط آیکون‌ها را تغییر می‌دهد': 'Changes icon color and stroke width', 'خاکستری': 'Muted', 'ضخیم': 'Bold', 'نازک': 'Thin',
      'پس‌زمینه چت': 'Chat background', 'پس‌زمینه مورد علاقه خودت را برای صفحه چت و خانه انتخاب کن': 'Pick your favorite background for the chat and home pages',
      'طرح پس‌زمینه': 'Background style', 'یک طرح آماده یا تصویر دلخواه': 'A ready style or your own image', 'بدون پس‌زمینه': 'None', 'شفق': 'Aurora', 'مه': 'Mesh', 'درخشش': 'Glow', 'نقطه‌ای': 'Dots', 'شبکه': 'Grid', 'موج': 'Waves',
      'تصویر پس‌زمینه': 'Background image', 'تصویر انتخاب شده است': 'An image is selected', 'فایل تصویر (PNG، JPG، WebP)': 'Image file (PNG, JPG, WebP)', 'انتخاب تصویر': 'Choose image', 'حذف تصویر': 'Remove image',
      'شفافیت پوشش': 'Overlay opacity', 'لایه رابط روی پس‌زمینه چقدر مات باشد': 'How opaque the UI layer over the background is',
      'پلاگین‌ها': 'Plugins', 'افزودن قابلیت‌های جدید به Zuzo؛ هر پلاگین واقعاً روی رفتار برنامه اثر دارد': 'Add new features to Zuzo; each plugin really changes app behavior',
      'فایل‌ها و ترمینال': 'Files & terminal', 'ابزارهای فایل، اجرای دستور ایجنت و پنل کناری (Files / Terminal)': 'Agent file tools, command runner and the side panel (Files / Terminal)',
      'وب و دریافت صفحه': 'Web & page fetch', 'ابزار fetch_url برای خواندن آدرس‌های http/https': 'fetch_url tool to read http/https addresses',
      'حافظه بلندمدت': 'Long-term memory', 'ابزار remember برای ثبت نکات مهم در MEMORY.md': 'remember tool to save important notes in MEMORY.md',
      'صدا و Live': 'Voice & Live', 'گفتگوی صوتی زنده، دیکته با میکروفون و پاسخ صوتی': 'Live voice chat, microphone dictation and spoken replies',
      'افزونه‌های بیشتر': 'More add-ons', 'بازار پلاگین': 'Plugin market', 'مرور و نصب پلاگین‌های آماده': 'Browse and install ready plugins',
      'کلید API اختصاصی Live را اینجا ثبت کن': 'Register the dedicated Live API key here', 'تنظیم نشده': 'Not set up', 'کلید': 'Key', 'ویرایش': 'Edit',
      'پرووایدر صوتی Live': 'Live voice provider',
      'رنگ کاراکتر': 'Character color', 'رنگ کاراکتر Live و Mouse را عوض کن؛ از بخش تنظیمات روی هر دو اعمال می‌شود': 'Change the color of the Live and Mouse character; it applies to both', 'سفید': 'White',
      'گفتگوی صوتی زنده با هوش مصنوعی — صحبت کن و Live جواب می‌دهد': 'Live voice chat with AI — speak and Live answers',
      'مدل Live': 'Live model', 'پرووایدرهای Live': 'Live providers', 'هنوز پرووایدری در تنظیمات ثبت نشده': 'No provider is set up in Settings yet',
      'مدل‌های لوکال این کامپیوتر': 'Local models on this computer', 'بازرسی دوباره': 'Scan again', 'در حال جستجو…': 'Looking…',
      'در حال جست‌وجوی مدل‌های لوکال…': 'Looking for local models…', 'مدل لوکالی پیدا نشد. Ollama یا LM Studio را روشن کن.': 'No local model found. Start Ollama or LM Studio.',
      'API و پرووایدرها در تنظیمات': 'API and providers in Settings', 'مدل Live انتخاب شد': 'Live model selected', 'مدل لوکال برای Live انتخاب شد': 'Local model selected for Live',
      'انتخاب مدل': 'Choose model', 'لوکال: ': 'Local: ', 'بازرسی انجام شد': 'Scan complete',
      'برای شروع، API را از بخش تنظیمات ← چت و مدل‌ها تنظیم کن یا یک مدل لوکال انتخاب کن.': 'To start, set the API in Settings → Chat & models, or pick a local model.',
      'باز کردن تنظیمات': 'Open settings', 'مدل‌های لوکال': 'Local models',
      'چت و مدل‌ها': 'Chat & models',
    });
  }

  /* ============================================================
     APPEARANCE
  ============================================================ */
  function applyAppearance() {
    if (!S) return;
    const ap = Object.assign({ accent: '#1d9bf0', iconStyle: 'default', chatBg: 'none', chatBgImage: '', chatBgDim: 0.34, themePreset: 'default', chatBgBlur: 0, chatBgFit: 'cover', chatBgFluted: false }, S.appearance || {});
    const h = document.documentElement;
    const accent = /^#[0-9a-f]{6}$/i.test(ap.accent || '') ? ap.accent : '#1d9bf0';
    h.style.setProperty('--blue', accent);
    h.style.setProperty('--zz-accent', accent);
    h.style.setProperty('--zz-accent-soft', rgba(accent, 0.16));
    h.style.setProperty('--zz-accent-2', shade(accent, -0.14));
    h.dataset.iconStyle = ap.iconStyle || 'default';
    h.dataset.chatBg = ap.chatBg || 'none';
    h.dataset.themePreset = ap.themePreset || 'default';
    h.dataset.bgFluted = ap.chatBgFluted ? '1' : '0';
    const hasImg = !!ap.chatBgImage;
    h.dataset.hasChatImg = hasImg ? '1' : '0';
    h.style.setProperty('--zz-chat-img', hasImg ? `url("${String(ap.chatBgImage).replace(/"/g, '%22')}")` : 'none');
    h.style.setProperty('--zz-bg-dim', String(Math.max(0.05, Math.min(0.9, Number(ap.chatBgDim) || 0.34))));
    const blurPx = Math.max(0, Math.min(20, Number(ap.chatBgBlur) || 0));
    h.style.setProperty('--zz-bg-blur', blurPx + 'px');
    h.style.setProperty('--zz-bg-filter', blurPx > 0 ? `blur(${blurPx}px)` : 'none');
    const fit = ap.chatBgFit === 'contain' ? 'contain' : (ap.chatBgFit === 'tile' ? 'auto' : 'cover');
    h.style.setProperty('--zz-bg-size', fit);
    h.style.setProperty('--zz-bg-repeat', ap.chatBgFit === 'tile' ? 'repeat' : 'no-repeat');
    document.body.classList.toggle('zz-bg-on', hasImg || (ap.chatBg && ap.chatBg !== 'none'));
    h.style.setProperty('--zz-char', charColor());
    try { window.__zzRefreshChars(); } catch (e) {}
  }
  function setAppearance(patch, rerender) {
    S.appearance = Object.assign({ accent: '#1d9bf0', iconStyle: 'default', chatBg: 'none', chatBgImage: '', chatBgDim: 0.34, themePreset: 'default', chatBgBlur: 0, chatBgFit: 'cover', chatBgFluted: false }, S.appearance || {}, patch || {});
    save(); applyAppearance();
    if (rerender && document.body.dataset.page === 'settings') renderSettings('appearance');
  }
  window.applyAppearance = applyAppearance;

  /* ============================================================
     PLUGINS (real toggles shared by settings + prompt menu)
  ============================================================ */
  const PLUGINS = [
    { id: 'files', icon: 'folder', fa: 'فایل‌ها و ترمینال', en: 'Files & terminal', dfa: 'ابزارهای فایل، اجرای دستور ایجنت و پنل کناری (Files / Terminal)', den: 'Agent file tools, command runner and the side panel (Files / Terminal)' },
    { id: 'web', icon: 'globe', fa: 'وب و دریافت صفحه', en: 'Web & page fetch', dfa: 'ابزار fetch_url برای خواندن آدرس‌های http/https', den: 'fetch_url tool to read http/https addresses' },
    { id: 'memory', icon: 'brain', fa: 'حافظه بلندمدت', en: 'Long-term memory', dfa: 'ابزار remember برای ثبت نکات مهم در MEMORY.md', den: 'remember tool to save important notes in MEMORY.md' },
    { id: 'voice', icon: 'mic', fa: 'صدا و Live', en: 'Voice & Live', dfa: 'گفتگوی صوتی زنده، دیکته با میکروفون و پاسخ صوتی', den: 'Live voice chat, microphone dictation and spoken replies' },
  ];
  function togglePlugin(id) {
    S.plugins = pluginsOn();
    S.plugins[id] = !(S.plugins[id] !== false);
    if (id === 'web') S.settings.agent.webEnabled = !!S.plugins[id];
    save();
    if (id === 'voice' && S.plugins[id] === false) stopLive(true);
    applyPluginUI();
    if (document.body.dataset.page === 'settings') renderSettings(document.querySelector('.zz-set-nav button.on')?.dataset.setTab || 'plugins');
    toast(t(S.plugins[id] ? 'پلاگین روشن شد' : 'پلاگین خاموش شد', S.plugins[id] ? 'Plugin turned on' : 'Plugin turned off'));
  }
  window.__zzOnPluginsChanged = applyPluginUI;
  function applyPluginUI() {
    const pl = pluginsOn();
    document.body.classList.toggle('zz-no-voice', pl.voice === false);
    document.body.classList.toggle('zz-no-files', pl.files === false);
    const nl = document.getElementById('nav-live'); if (nl) nl.classList.toggle('off', pl.voice === false);
    const sp = document.getElementById('tb-panel'); if (sp) sp.style.display = pl.files === false ? 'none' : '';
    if (pl.files === false && Z && S.sidePanel && S.sidePanel.open) { S.sidePanel.open = false; save(); applySidePanel(); }
  }
  function pluginsModal() {
    const pl = pluginsOn();
    openModal(`
      <div class="m-hd"><h3>${t('پلاگین‌ها', 'Plugins')}</h3><button class="sb-icon" id="pmg-x" style="width:30px;height:30px">${IC.x}</button></div>
      <div class="m-bd">
        <p style="margin-bottom:4px">${t('قابلیت‌های Zuzo را روشن یا خاموش کن. هر تغییر فوراً روی رفتار برنامه اثر دارد.', 'Turn Zuzo features on or off. Every change affects the app at once.')}</p>
        <div class="zz-pm-plist">
          ${PLUGINS.map(p => `<button type="button" class="zz-pm-prow" data-pm-plugin="${p.id}">
            <span class="zz-pm-pic">${IC[p.icon] || IC.plug}</span>
            <span class="zz-pm-pt"><b>${t(p.fa, p.en)}</b><small>${t(p.dfa, p.den)}</small></span>
            <span class="tgl ${pl[p.id] !== false ? 'on' : ''}"></span>
          </button>`).join('')}
        </div>
        <p class="zz-hint">${t('همین پلاگین‌ها در تنظیمات ← پلاگین‌ها هم در دسترس‌اند.', 'The same plugins are available in Settings → Plugins.')}</p>
      </div>
      <div class="m-ft"><button class="btn ghost" id="pmg-more">${t('تنظیمات پلاگین‌ها', 'Plugin settings')}</button><button class="btn primary" id="pmg-ok">${t('تمام', 'Done')}</button></div>`, m => {
      $('#pmg-x', m).onclick = closeModal;
      $('#pmg-ok', m).onclick = closeModal;
      $('#pmg-more', m).onclick = () => { closeModal(); go('settings'); renderSettings('plugins'); };
      $$('[data-pm-plugin]', m).forEach(b => b.onclick = () => {
        togglePlugin(b.dataset.pmPlugin);
        const on = pluginsOn()[b.dataset.pmPlugin] !== false;
        const tg = b.querySelector('.tgl'); if (tg) tg.classList.toggle('on', on);
      });
    });
  }

  /* ============================================================
     PROMPT MENU (model chip): working folder + Plugins + Built-in modes
  ============================================================ */
  function sparkleToggle(on) {
    return `<button type="button" class="zz-spark ${on ? 'on' : ''}" data-pm-act="builtin" role="switch" aria-checked="${on}" title="${t('حالت‌های داخلی', 'Built-in modes')}">
      <span class="zz-spark-track"><span class="zz-spark-fill"><i></i><i></i><i></i><i></i></span><span class="zz-spark-knob"></span></span>
    </button>`;
  }
  window.openModelMenu = function openModelMenu(anchor) {
    const m = $('#menu-model');
    closeMenus();
    m.className = 'menu zz-pm-menu';
    const page = document.body.dataset.page;
    const chat = page === 'chat' ? currentChat() : null;
    const dp = S.settings.defaultProvider || S.mode;
    const activeId = (chat && chat.provider) || dp;
    const builtin = S.settings.builtinModes !== false;
    const pl = pluginsOn();
    const pOn = Object.keys(pl).filter(k => pl[k] !== false).length;
    const ws = currentWorkspace();
    const proj = page === 'project' ? S.projects.find(p => p.id === S.activeProjectId) : (S.pendingProject ? S.projects.find(p => p.id === S.pendingProject) : null);
    const modelLabel = (typeof window.zzModelLabel === 'function') ? window.zzModelLabel(activeId) : ((MODES.find(x => x.id === activeId) || {}).name || (getProvider(activeId) ? getProvider(activeId).name : 'Fast'));
    const wsBase = ws ? (String(ws).split(/[\\/]/).filter(Boolean).pop() || ws) : t('پیش‌فرض', 'Default');
    m.innerHTML = `
      <div class="zz-pm-top">
        <button type="button" class="zz-pm-card zz-pm-ws${ws ? ' on' : ''}" data-pm-act="folder" title="${esc(ws || t('انتخاب پوشه کاری', 'Choose working folder'))}">
          <span class="zz-pm-card-ic">${IC.workspace || IC.folder}</span>
          <span class="zz-pm-card-t">
            <span class="zz-pm-card-k">${t('پوشه کاری', 'Working folder')}${proj ? ` · ${esc(proj.name)}` : ''}</span>
            <span class="zz-pm-card-v" dir="ltr">${esc(wsBase)}</span>
          </span>
          <span class="zz-pm-card-chev">${IC.chevR}</span>
        </button>
        <button type="button" class="zz-pm-card zz-pm-model" data-pm-act="model" title="${t('انتخاب مدل', 'Choose model')}">
          <span class="zz-pm-card-ic">${IC.brain}</span>
          <span class="zz-pm-card-t">
            <span class="zz-pm-card-k">${t('مدل', 'Model')}</span>
            <span class="zz-pm-card-v zz-pm-model-name">${esc(modelLabel)}</span>
          </span>
          <span class="zz-pm-card-chev">${IC.chevR}</span>
        </button>
      </div>
      <button type="button" class="zz-pm-row" data-pm-act="plugins">
        <span class="zz-pm-row-ic">${IC.plug}</span>
        <span class="zz-pm-row-t">${t('پلاگین‌ها', 'Plugins')}</span>
        <span class="zz-pm-row-s">${pOn}/${PLUGINS.length} ${t('فعال', 'on')}</span>
        <span class="zz-pm-chev">${IC.chevR}</span>
      </button>
      <div class="zz-pm-modes-hd">
        <span class="zz-pm-modes-t">${t('حالت‌های داخلی', 'Built-in modes')}</span>
        ${sparkleToggle(builtin)}
      </div>
      ${builtin ? `<div class="zz-pm-modes-grid">${MODES.map(md => `
        <button type="button" class="zz-pm-mode ${activeId === md.id ? 'on' : ''}" data-mode="${md.id}" title="${esc(tr(md.desc))}">
          <span class="zz-pm-mode-ic">${md.icon}</span><span>${md.name}</span>
        </button>`).join('')}</div>` : ''}
      <div class="zz-pm-sep"></div>
      <button type="button" class="zz-pm-row zz-pm-foot" data-pm-act="manage">
        <span class="zz-pm-row-ic">${IC.gear}</span>
        <span class="zz-pm-row-t">${t('مدیریت پرووایدرها', 'Manage providers')}</span>
        <span class="zz-pm-chev">${IC.chevR}</span>
      </button>`;
    showMenu(m, anchor);
    $$('[data-mode]', m).forEach(el => el.onclick = () => { closeMenus(); setMode(el.dataset.mode); });
    $$('[data-pm-act]', m).forEach(el => el.onclick = e => {
      e.stopPropagation();
      const act = el.dataset.pmAct;
      if (act === 'folder') { choosePromptFolder(); }
      else if (act === 'model') {
        if (typeof window.zzOpenModelPicker === 'function') window.zzOpenModelPicker({ anchor: el, mode: 'chat' });
        else { closeMenus(); go('settings'); renderSettings('chat'); }
      }
      else if (act === 'plugins') { closeMenus(); pluginsModal(); }
      else if (act === 'builtin') {
        S.settings.builtinModes = !(S.settings.builtinModes !== false); save();
        openModelMenu(anchor);
      }
      else if (act === 'manage') { closeMenus(); go('settings'); renderSettings('chat'); }
    });
  };
  async function choosePromptFolder() {
    if (!HASZ) { toast(t('فقط در نسخه دسکتاپ', 'Desktop app only')); return; }
    const folder = await Z.pickFolder(t('انتخاب پوشه کاری', 'Choose working folder'));
    if (!folder) return;
    const chat = document.body.dataset.page === 'chat' ? currentChat() : null;
    if (chat) { chat.workspace = folder; renderChatBanner && renderChatBanner(); }
    else {
      S.settings.workspace = folder;
      if (S.pendingProject) { const p = S.projects.find(x => x.id === S.pendingProject); if (p) p.workspace = folder; }
    }
    save(); closeMenus();
    SP.entries = null; SP.file = null; SP.collapsed = new Set();
    if (S.sidePanel && S.sidePanel.open) { renderSidePanel(); }
    toast(t('پوشه کاری ذخیره شد', 'Working folder saved'));
  }
  window.zzChoosePromptFolder = choosePromptFolder;

  /* ============================================================
     CHAT TITLE DROPDOWN (FreeBuff style)
  ============================================================ */
  window.openChatTitleMenu = function openChatTitleMenu(anchor) {
    const chat = currentChat(); if (!chat) return;
    const m = $('#menu-generic');
    closeMenus();
    m.className = 'menu zz-ct-menu';
    const proj = S.projects.find(p => p.id === chat.projectId);
    const cnt = (chat.msgs || []).length;
    m.innerHTML = `
      <div class="zz-ct-hd">
        <span class="zz-ct-ic">${IC.editNew || IC.pencil}</span>
        <div class="zz-ct-t"><div class="zz-ct-title" dir="auto">${esc(chat.title)}</div>
          <div class="zz-ct-sub">${proj ? esc(proj.name) : (chat.priv ? t('خصوصی', 'Private') : t('گفتگو', 'Chat'))} · ${cnt} ${t('پیام', 'messages')}${chat.pinned ? ' · ' + t('سنجاق شده', 'Pinned') : ''}</div></div>
      </div>
      <div class="zz-ct-sep"></div>
      <button type="button" class="zz-ct-item" data-ct="new"><span class="zz-ct-ii">${IC.editNew || IC.pencil}</span><span>${t('گفتگوی جدید', 'New chat')}</span></button>
      <button type="button" class="zz-ct-item" data-ct="rename"><span class="zz-ct-ii">${IC.pencil}</span><span>${t('تغییر نام', 'Rename')}</span></button>
      <button type="button" class="zz-ct-item" data-ct="pin"><span class="zz-ct-ii">${IC.pin}</span><span>${chat.pinned ? t('برداشتن سنجاق', 'Unpin') : t('سنجاق کردن', 'Pin')}</span></button>
      <button type="button" class="zz-ct-item" data-ct="copy"><span class="zz-ct-ii">${IC.copy}</span><span>${t('کپی کردن گفتگو', 'Duplicate chat')}</span></button>
      <button type="button" class="zz-ct-item" data-ct="project"><span class="zz-ct-ii">${IC.folder}</span><span>${proj ? t('انتقال به پروژه دیگر', 'Move to another project') : t('افزودن به پروژه', 'Add to project')}</span></button>
      <div class="zz-ct-sep"></div>
      <button type="button" class="zz-ct-item danger" data-ct="del"><span class="zz-ct-ii">${IC.trash}</span><span>${t('حذف گفتگو', 'Delete chat')}</span></button>`;
    showMenu(m, anchor, { align: 'left' });
    const act = {};
    $$('[data-ct]', m).forEach(b => act[b.dataset.ct] = b);
    act.new.onclick = () => { closeMenus(); newChat(); };
    act.rename.onclick = () => { closeMenus(); promptModal(t('تغییر نام گفتگو', 'Rename chat'), { value: chat.title }, v => { chat.title = v; save(); renderSidebar(); renderHistory(); if (currentChat() && currentChat().id === chat.id) { $('#chat-title-btn').textContent = v; } toast(t('نام تغییر کرد', 'Renamed')); }); };
    act.pin.onclick = () => { closeMenus(); chat.pinned = !chat.pinned; save(); renderSidebar(); renderHistory(); toast(chat.pinned ? t('سنجاق شد', 'Pinned') : t('سنجاق برداشته شد', 'Unpinned')); };
    act.copy.onclick = () => {
      closeMenus(); const d = JSON.parse(JSON.stringify(chat)); d.id = uid(); d.title = chat.title + t(' (کپی)', ' (copy)'); d.createdAt = now(); d.pinned = false; S.chats.push(d); save(); renderSidebar(); renderChat(); toast(t('کپی شد', 'Copied'));
    };
    act.project.onclick = () => { closeMenus(); moveToProjectModal(chat); };
    act.del.onclick = () => {
      closeMenus();
      confirmModal(t('حذف گفتگو؟', 'Delete chat?'), `«${esc(chat.title)}» ${t('برای همیشه حذف می‌شود. این عمل قابل بازگشت نیست.', 'will be permanently deleted. This cannot be undone.')}`, t('حذف', 'Delete'), () => {
        S.chats = S.chats.filter(c => c.id !== chat.id);
        if (S.activeChatId === chat.id) { S.activeChatId = null; save(); go('home'); }
        save(); renderSidebar(); renderHistory(); toast(t('گفتگو حذف شد', 'Chat deleted'));
      });
    };
  };

  /* ============================================================
     SIDE PANEL: Files / Changes / Terminal (like FreeBuff panel)
  ============================================================ */
  const SP = { tab: (S && S.sidePanel && S.sidePanel.tab) || 'files', root: '', rootWs: null, file: null, entries: null, collapsed: new Set(), termOut: '', hist: [], busy: false };
  function sidePanelOpen() { return !!(S.sidePanel && S.sidePanel.open); }
  function applySidePanel() {
    const open = sidePanelOpen();
    const app = $('#app'); if (!app) return;
    app.classList.toggle('panel-open', open);
    const btn = $('#tb-panel'); if (btn) btn.classList.toggle('on', open);
    const sp = $('#side-panel'); if (!sp) return;
    sp.classList.toggle('open', open);
    if (open) renderSidePanel();
  }
  function toggleSidePanel(force) {
    if (!pluginsOn().files) { toast(t('پلاگین فایل‌ها و ترمینال خاموش است', 'The Files & terminal plugin is off')); return; }
    S.sidePanel = Object.assign({ open: false, tab: 'files' }, S.sidePanel || {});
    S.sidePanel.open = force === undefined ? !S.sidePanel.open : !!force;
    save(); applySidePanel();
  }
  window.toggleSidePanel = toggleSidePanel;
  window.openSidePanel = () => toggleSidePanel(true);

  function renderSidePanel() {
    if (!sidePanelOpen()) return;
    const tab = SP.tab;
    if (S.sidePanel) S.sidePanel.tab = tab;
    $$('#side-panel .sp-tab').forEach(b => b.classList.toggle('on', b.dataset.spTab === tab));
    if (!pluginsOn().files) {
      $('#sp-route').innerHTML = ''; $('#sp-body').innerHTML = `<div class="sp-empty">${t('پلاگین فایل‌ها و ترمینال خاموش است.', 'The Files & terminal plugin is off.')}</div>`;
      return;
    }
    if (tab === 'files') renderSPFiles();
    else if (tab === 'changes') renderSPChanges();
    else renderSPTerminal();
  }
  function wsLabel() { return currentWorkspace() || t('workspace پیش‌فرض', 'Default workspace'); }
  async function renderSPFiles(force) {
    const route = $('#sp-route'), body = $('#sp-body');
    route.innerHTML = `<span class="sp-path" dir="ltr" title="${esc(wsLabel())}">${IC.folder}<span>${esc(wsLabel())}</span></span>
      ${SP.file ? `<button class="sp-ic-btn" id="sp-back-file" title="${t('بازگشت به فایل‌ها', 'Back to files')}">${IC.chevR}</button>` : ''}
      <button class="sp-ic-btn" id="sp-refresh" title="${t('به‌روزرسانی', 'Refresh')}">${IC.refresh}</button>
      <button class="sp-ic-btn" id="sp-open-folder" title="${t('پوشه جدید / انتخاب پوشه', 'Choose folder')}">${IC.folder}</button>`;
    if (SP.file) { openSPFile(SP.file); bindSPRoute(); return; }
    const curWs = String(currentWorkspace() || '').replace(/[\\/]+$/, '');
    if (SP.root && SP.rootWs !== curWs) { SP.root = ''; SP.entries = null; }
    if (!SP.entries || force) {
      body.innerHTML = `<div class="sp-empty">${t('در حال بارگذاری…', 'Loading…')}</div>`;
      if (!HASZ) { body.innerHTML = `<div class="sp-empty">${t('فقط در نسخه دسکتاپ', 'Desktop app only')}</div>`; bindSPRoute(); return; }
      const r = await Z.listDir(currentWorkspace() || '', '', 2);
      if (!r || !r.ok) { body.innerHTML = `<div class="sp-empty">${esc((r && r.error) || t('خواندن پوشه ممکن نشد', 'Could not read the folder'))}</div>`; bindSPRoute(); return; }
      SP.root = r.root; SP.rootWs = curWs; SP.entries = r.entries || [];
    }
    const entries = SP.entries || [];
    if (!entries.length) { body.innerHTML = `<div class="sp-empty">${t('این پوشه خالی است.', 'This folder is empty.')}</div>`; bindSPRoute(); return; }
    const collapsed = SP.collapsed;
    const visible = entries.filter(e => {
      for (const cp of collapsed) { if (e.path === cp) return true; if (e.path.startsWith(cp + '/')) return false; }
      return true;
    });
    body.innerHTML = `<div class="sp-tree">` + visible.map(e => {
      const isCollapsed = e.dir && collapsed.has(e.path);
      return `<button type="button" class="sp-item ${e.dir ? 'dir' : 'file'}" data-sp-path="${esc(e.path)}" data-sp-dir="${e.dir ? 1 : 0}" style="padding-inline-start:${10 + e.depth * 14}px">
        ${e.dir ? `<span class="sp-chev${isCollapsed ? ' closed' : ''}">${IC.chevR}</span>${IC.folder}` : IC.file}<span class="sp-nm" dir="auto">${esc(e.name)}</span>${e.dir ? '' : `<span class="sp-size">${fmtSize(e.size)}</span>`}
      </button>`;
    }).join('') + `</div>`;
    $$('[data-sp-path]', body).forEach(el => el.onclick = () => {
      if (el.dataset.spDir === '1') {
        const p = el.dataset.spPath;
        if (SP.collapsed.has(p)) SP.collapsed.delete(p); else SP.collapsed.add(p);
        renderSPFiles();
        return;
      }
      SP.file = el.dataset.spPath; renderSPFiles();
    });
    bindSPRoute();
  }
  function bindSPRoute() {
    const rf = $('#sp-refresh'); if (rf) rf.onclick = () => { SP.file = null; SP.entries = null; renderSidePanel(); };
    const bk = $('#sp-back-file'); if (bk) bk.onclick = () => { SP.file = null; renderSPFiles(); };
    const of = $('#sp-open-folder'); if (of) of.onclick = async () => {
      if (!HASZ) return;
      const f = await Z.pickFolder(t('انتخاب پوشه کاری', 'Choose working folder'));
      if (!f) return;
      const chat = document.body.dataset.page === 'chat' ? currentChat() : null;
      if (chat) { chat.workspace = f; renderChatBanner && renderChatBanner(); } else S.settings.workspace = f;
      save(); SP.file = null; SP.entries = null; SP.root = ''; SP.rootWs = null; SP.collapsed = new Set(); SP.tab = 'files'; renderSidePanel();
    };
  }
  window.zzOpenSideFile = function (rel, root) {
    if (root) { SP.root = root; SP.rootWs = String(currentWorkspace() || '').replace(/[\\/]+$/, ''); SP.entries = null; SP.collapsed = new Set(); }
    SP.tab = 'files'; SP.file = rel;
    S.sidePanel = Object.assign({ open: true, tab: 'files' }, S.sidePanel || {});
    S.sidePanel.open = true; S.sidePanel.tab = 'files';
    save(); applySidePanel();
  };
  window.zzOpenSideTerminal = function () {
    SP.tab = 'terminal';
    S.sidePanel = Object.assign({ open: true, tab: 'terminal' }, S.sidePanel || {});
    S.sidePanel.open = true; S.sidePanel.tab = 'terminal';
    save(); applySidePanel();
  };
  window.zzOpenSidePanel = function (tab) {
    SP.tab = tab || 'files';
    S.sidePanel = Object.assign({ open: true, tab: SP.tab }, S.sidePanel || {});
    S.sidePanel.open = true; S.sidePanel.tab = SP.tab;
    save(); applySidePanel();
  };
  async function openSPFile(rel) {
    const body = $('#sp-body');
    body.innerHTML = `<div class="sp-empty">${t('در حال بارگذاری…', 'Loading…')}</div>`;
    if (!HASZ) { body.innerHTML = `<div class="sp-empty">${t('فقط در نسخه دسکتاپ', 'Desktop app only')}</div>`; return; }
    const norm = p => String(p || '').replace(/[\\/]+$/, '');
    const cur = norm(currentWorkspace());
    let root = norm(SP.root);
    if (!root || SP.rootWs !== cur) { root = cur; SP.root = root; SP.rootWs = cur; }
    if (!root) {
      try { const lr = await Z.listDir('', '', 1); if (lr && lr.ok && lr.root) { root = norm(lr.root); SP.root = root; SP.rootWs = cur; } } catch (e) {}
    }
    if (!root) { body.innerHTML = `<div class="sp-empty">${esc(t('ورک‌اسپیس مشخص نیست', 'Workspace is not set'))}</div>`; return; }
    const full = root + '/' + String(rel || '').replace(/^[\\/]+/, '');
    const r = await Z.readAttachment(full);
    if (!r || !r.ok) { body.innerHTML = `<div class="sp-empty">${esc((r && r.error) || t('خواندن فایل ممکن نشد', 'Could not read the file'))}</div>`; return; }
    if (r.isImage && r.dataUrl) {
      body.innerHTML = `<div class="sp-fileview"><div class="sp-filehd"><b dir="ltr">${esc(rel)}</b><span>${fmtSize(r.size)}</span></div><div class="sp-img"><img src="${esc(r.dataUrl)}" alt=""></div></div>`;
      return;
    }
    if (!r.isText) { body.innerHTML = `<div class="sp-empty">${t('پیش‌نمایش این نوع فایل پشتیبانی نمی‌شود.', 'Preview is not available for this file type.')}</div>`; return; }
    const lines = String(r.text || '').split('\n');
    const shown = lines.slice(0, 2500);
    body.innerHTML = `<div class="sp-fileview"><div class="sp-filehd"><b dir="ltr">${esc(rel)}</b><span>${lines.length} ${t('خط', 'lines')} · ${fmtSize(r.size)}${r.truncated ? ' · ' + t('کوتاه شده', 'truncated') : ''}</span></div>
      <pre class="sp-code" dir="ltr"><code>${shown.map((ln, i) => `<span class="sp-ln">${i + 1}</span>${esc(ln)}`).join('\n')}</code></pre></div>`;
  }
  function renderSPFiles2() { renderSidePanel(); }
  function renderSPChanges() {
    const route = $('#sp-route'), body = $('#sp-body');
    route.innerHTML = `<span class="sp-path">${IC.pencil}<span>${t('فایل‌های تغییرکرده در این گفتگو', 'Files changed in this chat')}</span></span><button class="sp-ic-btn" id="sp-refresh" title="${t('به‌روزرسانی', 'Refresh')}">${IC.refresh}</button>`;
    const chat = document.body.dataset.page === 'chat' ? currentChat() : null;
    const map = new Map();
    if (chat) {
      for (const msg of chat.msgs || []) {
        for (const s of msg.steps || []) {
          if (s.name !== 'write_file' && s.name !== 'edit_file') continue;
          const p = s.args && s.args.path; if (!p) continue;
          map.set(p, { path: p, action: s.name === 'write_file' ? 'write' : 'edit', ok: s.ok, ms: s.ms || 0, at: msg.createdAt || 0 });
        }
      }
    }
    if (!map.size) {
      body.innerHTML = `<div class="sp-empty">${IC.pencil}<div>${t('هنوز فایلی توسط ایجنت در این گفتگو تغییر نکرده است.', 'The agent has not changed any file in this chat yet.')}</div></div>`;
      const rf = $('#sp-refresh'); if (rf) rf.onclick = renderSPChanges;
      return;
    }
    body.innerHTML = `<div class="sp-tree">` + [...map.values()].reverse().map(c => `
      <button type="button" class="sp-item file sp-change" data-sp-file="${esc(c.path)}">
        <span class="sp-chg-ic ${c.action}">${c.action === 'write' ? IC.plus : IC.pencil}</span>
        <span class="sp-nm" dir="ltr">${esc(c.path)}</span>
        <span class="sp-chg-tag ${c.action}">${c.action === 'write' ? t('نوشته شد', 'written') : t('ویرایش شد', 'edited')}${c.ok === false ? ' · ' + t('خطا', 'error') : ''}</span>
      </button>`).join('') + `</div>`;
    $$('[data-sp-file]', body).forEach(el => el.onclick = () => { SP.tab = 'files'; S.sidePanel.tab = 'files'; SP.file = el.dataset.spFile; renderSidePanel(); });
    const rf = $('#sp-refresh'); if (rf) rf.onclick = renderSPChanges;
  }
  function renderSPTerminal() {
    const route = $('#sp-route'), body = $('#sp-body');
    route.innerHTML = `<span class="sp-path" dir="ltr">${IC.bolt}<span>${esc(wsLabel())}</span></span><button class="sp-ic-btn" id="sp-term-clear" title="${t('پاک کردن', 'Clear')}">${IC.trash}</button>`;
    body.innerHTML = `<div class="sp-term">
      <pre class="sp-term-out" id="sp-term-out" dir="ltr">${esc(SP.termOut || '')}</pre>
      <form class="sp-term-form" id="sp-term-form" autocomplete="off">
        <span class="sp-term-ps" dir="ltr">$</span>
        <input id="sp-term-inp" dir="ltr" placeholder="${t('دستور را اینجا بنویس و Enter بزن…', 'Type a command and press Enter…')}" spellcheck="false" autocomplete="off">
        <button type="submit" class="sp-term-run" id="sp-term-run">${t('اجرا', 'Run')}</button>
      </form>
      <div class="sp-term-hint">${t('دستور در پوشه کاری بالا اجرا می‌شود (PowerShell).', 'The command runs in the working folder above (PowerShell).')}</div>
    </div>`;
    const out = $('#sp-term-out'); if (out) out.scrollTop = out.scrollHeight;
    const cl = $('#sp-term-clear'); if (cl) cl.onclick = () => { SP.termOut = ''; renderSPTerminal(); };
    const form = $('#sp-term-form'), inp = $('#sp-term-inp'), run = $('#sp-term-run');
    if (inp) {
      inp.focus();
      inp.addEventListener('keydown', e => {
        if (e.key === 'ArrowUp' && SP.hist.length) { SP.hi = Math.max(0, (SP.hi == null ? SP.hist.length : SP.hi) - 1); inp.value = SP.hist[SP.hi] || ''; e.preventDefault(); }
        else if (e.key === 'ArrowDown' && SP.hist.length) { SP.hi = Math.min(SP.hist.length, (SP.hi == null ? -1 : SP.hi) + 1); inp.value = SP.hist[SP.hi] || ''; e.preventDefault(); }
      });
    }
    if (form) form.onsubmit = async e => {
      e.preventDefault();
      if (SP.busy) return;
      const cmd = inp.value.trim(); if (!cmd) return;
      SP.hist.push(cmd); SP.hi = null;
      inp.value = ''; SP.busy = true; if (run) { run.disabled = true; run.textContent = '…'; }
      const o = $('#sp-term-out');
      if (o) { SP.termOut += `$ ${cmd}\n`; o.textContent = SP.termOut; o.scrollTop = o.scrollHeight; }
      let res;
      if (HASZ) res = await Z.shellRun(currentWorkspace() || '', cmd, 60); else res = { ok: false, error: 'Desktop app only' };
      SP.busy = false;
      const txt = res && res.ok ? (String(res.output || '').trim() || '(no output)') + (res.code && res.code !== 0 ? `\n[exit ${res.code}]` : '') : (t('خطا: ', 'Error: ') + ((res && res.error) || ''));
      SP.termOut += txt + '\n\n';
      if (SP.termOut.length > 200000) SP.termOut = SP.termOut.slice(-200000);
      const o2 = $('#sp-term-out'); if (o2) { o2.textContent = SP.termOut; o2.scrollTop = o2.scrollHeight; }
      if (run) { run.disabled = false; run.textContent = t('اجرا', 'Run'); }
      if (inp) inp.focus();
    };
  }
  function bindSidePanelChrome() {
    const labels = { files: t('فایل‌ها', 'Files'), changes: t('تغییرات', 'Changes'), terminal: t('ترمینال', 'Terminal') };
    $$('#side-panel .sp-tab').forEach(b => { b.textContent = labels[b.dataset.spTab] || b.textContent; b.onclick = () => { SP.tab = b.dataset.spTab; S.sidePanel = Object.assign({ open: true, tab: 'files' }, S.sidePanel || {}); S.sidePanel.tab = SP.tab; SP.file = null; save(); renderSidePanel(); }; });
    const x = $('#sp-close'); if (x) { x.onclick = () => toggleSidePanel(false); x.title = t('بستن پنل', 'Close panel'); }
    const tb = $('#tb-panel'); if (tb) { const setTitle = () => { tb.title = t('پنل کناری (Ctrl+Alt+B)', 'Side panel (Ctrl+Alt+B)'); }; setTitle(); tb.addEventListener('click', setTitle, { once: true }); }
  }

  /* ============================================================
     LIVE PROVIDER (dedicated API key inside providers)
  ============================================================ */
  window.liveSettingsCardHTML = function liveSettingsCardHTML() {
    const lp = liveProvider();
    return `<div class="zz-live-prov" id="zz-live-prov-card">
      <div class="pc-ic">${IC.mic}</div>
      <div class="inf">
        <div class="n">Live ${lp ? `<span class="pill ok">${t('فعال', 'Active')}</span>` : `<span class="pill off">${t('تنظیم نشده', 'Not set up')}</span>`}</div>
        <div class="m" dir="ltr" style="text-align:start">${lp ? esc(lp.baseUrl || '') : t('کلید API اختصاصی Live را اینجا ثبت کن', 'Register the dedicated Live API key here')}</div>
        ${lp ? `<div class="kv">${t('کلید', 'Key')}: ${lp.apiKey ? '•'.repeat(Math.min(lp.apiKey.length, 12)) : '—'} · ${esc(lp.model || '')} · STT ${esc(lp.sttModel || 'whisper-1')} · TTS ${esc(lp.ttsModel || 'tts-1')} / ${esc(lp.voice || 'alloy')}</div>` : ''}
      </div>
      <div class="pc-acts">
        ${lp ? `<button class="sb-icon" id="zz-live-edit" title="${t('ویرایش', 'Edit')}" style="width:32px;height:32px">${IC.pencil}</button>
                <button class="sb-icon" id="zz-live-del" title="${t('حذف', 'Delete')}" style="width:32px;height:32px;color:var(--danger)">${IC.trash}</button>`
              : `<button class="btn primary" id="zz-live-add">${IC.plus}<span>${t('ثبت کلید API', 'Set API key')}</span></button>`}
      </div>
    </div>`;
  };
  const VOICES = ['alloy', 'ash', 'coral', 'echo', 'fable', 'onyx', 'nova', 'sage', 'shimmer', 'juniper', 'maple', 'vale', 'sol', 'spruce', 'ember', 'breeze', 'arbor', 'cove'];
  function liveProviderModal(editP, onChange) {
    const d = Object.assign({ name: 'Live', baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini', sttModel: 'whisper-1', ttsModel: 'tts-1', voice: 'alloy', systemPrompt: '', live: true }, editP ? JSON.parse(JSON.stringify(editP)) : {});
    const voices = Array.from(new Set([d.voice || 'alloy', ...VOICES]));
    openModal(`
      <div class="m-hd"><h3>${editP ? t('ویرایش پرووایدر Live', 'Edit Live provider') : t('ثبت کلید API برای Live', 'Set API key for Live')}</h3><button class="sb-icon" id="lvp-x" style="width:30px;height:30px">${IC.x}</button></div>
      <div class="m-bd">
        <p style="margin-bottom:4px">${t('کلید API را وارد کن؛ Live برای گفتگوی صوتی از همین کلید استفاده می‌کند و جدا از مدل‌های چت ذخیره می‌شود. سرویس باید سازگار با OpenAI باشد (چت + تبدیل گفتار به متن + تبدیل متن به گفتار).', 'Enter your API key; Live uses it for voice chat and stores it separately from chat models. The service must be OpenAI-compatible (chat + speech-to-text + text-to-speech).')}</p>
        <label class="fld">${t('سرویس', 'Provider')}</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">
          <button type="button" class="btn ghost" data-lvp-url="https://api.openai.com/v1" data-lvp-model="gpt-4o-mini" style="height:28px;font-size:11.5px">OpenAI</button>
          <button type="button" class="btn ghost" data-lvp-url="https://openrouter.ai/api/v1" data-lvp-model="openai/gpt-4o-mini" style="height:28px;font-size:11.5px">OpenRouter</button>
          <button type="button" class="btn ghost" data-lvp-url="https://api.groq.com/openai/v1" data-lvp-model="llama-3.3-70b-versatile" style="height:28px;font-size:11.5px">Groq</button>
          <button type="button" class="btn ghost" data-lvp-url="https://api.deepseek.com/v1" data-lvp-model="deepseek-chat" style="height:28px;font-size:11.5px">DeepSeek</button>
          <button type="button" class="btn ghost" data-lvp-url="http://localhost:8000/v1" data-lvp-model="llama3.2" style="height:28px;font-size:11.5px">Local (8000)</button>
        </div>
        <label class="fld">${t('کلید API', 'API key')}</label>
        <div class="cred-box"><input class="inp mono-inp" id="lvp-key" dir="ltr" type="password" value="${esc(d.apiKey)}" placeholder="sk-..." autocomplete="off"><button type="button" class="eye" id="lvp-eye">${IC.eye}</button></div>
        <label class="fld">Base URL</label>
        <input class="inp mono-inp" id="lvp-url" dir="ltr" value="${esc(d.baseUrl)}" placeholder="https://api.openai.com/v1">
        <label class="fld">${t('نام', 'Name')}</label>
        <input class="inp" id="lvp-name" dir="auto" value="${esc(d.name)}" placeholder="Live">
        <label class="fld">${t('مدل گفتگو', 'Chat model')}</label>
        <input class="inp mono-inp" id="lvp-model" dir="ltr" value="${esc(d.model)}" placeholder="gpt-4o-mini">
        <div class="zz-live-grid2">
          <div><label class="fld">${t('مدل گفتار به متن (STT)', 'Speech-to-text model (STT)')}</label><input class="inp mono-inp" id="lvp-stt" dir="ltr" value="${esc(d.sttModel)}" placeholder="whisper-1"></div>
          <div><label class="fld">${t('مدل متن به گفتار (TTS)', 'Text-to-speech model (TTS)')}</label><input class="inp mono-inp" id="lvp-tts" dir="ltr" value="${esc(d.ttsModel)}" placeholder="tts-1"></div>
        </div>
        <label class="fld">${t('صدا', 'Voice')}</label>
        <select class="inp" id="lvp-voice">${voices.map(v => `<option value="${esc(v)}" ${v === d.voice ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
        <label class="fld">${t('دستور سیستمی (اختیاری)', 'System prompt (optional)')}</label>
        <textarea class="inp" id="lvp-sys" dir="auto" placeholder="${t('مثلاً: کوتاه و صمیمی جواب بده', 'e.g. Answer briefly and warmly')}">${esc(d.systemPrompt || '')}</textarea>
        <div id="lvp-status" class="zz-hint"></div>
      </div>
      <div class="m-ft">
        <button class="btn ghost" id="lvp-test">${t('تست اتصال', 'Test connection')}</button>
        <button class="btn primary" id="lvp-ok">${t('ذخیره', 'Save')}</button>
      </div>`, m => {
      const status = x => { const el = $('#lvp-status', m); if (el) el.textContent = x || ''; };
      $('#lvp-x', m).onclick = closeModal;
      $('#lvp-eye', m).onclick = () => { const k = $('#lvp-key', m); k.type = k.type === 'password' ? 'text' : 'password'; };
      $$('[data-lvp-url]', m).forEach(b => b.onclick = () => {
        $('#lvp-url', m).value = b.dataset.lvpUrl;
        if (b.dataset.lvpModel) $('#lvp-model', m).value = b.dataset.lvpModel;
        const k = $('#lvp-key', m); if (k) k.focus();
      });
      const collect = () => ({
        name: $('#lvp-name', m).value.trim() || 'Live', baseUrl: $('#lvp-url', m).value.trim(), apiKey: $('#lvp-key', m).value.trim(),
        model: $('#lvp-model', m).value.trim(), sttModel: $('#lvp-stt', m).value.trim() || 'whisper-1', ttsModel: $('#lvp-tts', m).value.trim() || 'tts-1',
        voice: $('#lvp-voice', m).value, systemPrompt: $('#lvp-sys', m).value.trim(), live: true,
      });
      $('#lvp-test', m).onclick = async () => {
        const c = collect(); if (!c.baseUrl) { toast(t('Base URL را وارد کن', 'Enter the Base URL')); return; }
        const btn = $('#lvp-test', m); btn.disabled = true; const old = btn.textContent; btn.textContent = t('در حال تست…', 'Testing…'); status(t('در حال تست اتصال…', 'Testing connection…'));
        try {
          const r = await Z.providerTest({ ...c, name: 'live-test' });
          if (r && r.ok) { status(t('اتصال موفق بود ✓', 'Connection successful ✓')); toast(t('اتصال موفق بود ✓', 'Connection successful ✓')); }
          else { const msg = (r && r.error) || t('اتصال برقرار نشد', 'Connection failed'); status(t('خطا: ', 'Error: ') + msg); toast(t('خطا: ', 'Error: ') + msg); }
        } catch (e) { status(e.message); toast(e.message); }
        btn.disabled = false; btn.textContent = old;
      };
      $('#lvp-ok', m).onclick = () => {
        const c = collect();
        if (!c.baseUrl || !c.model) { toast(t('Base URL و نام مدل لازم است', 'Base URL and model name are required')); return; }
        let p;
        if (editP) { Object.assign(editP, c); p = editP; }
        else { p = Object.assign({ id: uid(), createdAt: now() }, c); S.providers.push(p); }
        S.settings.liveProviderId = p.id;
        save(); closeModal();
        if (document.body.dataset.page === 'settings') renderSettings('chat');
        if (document.body.dataset.page === 'live') renderLivePage();
        onChange && onChange(p);
        toast(t('پرووایدر Live ذخیره شد', 'Live provider saved'));
      };
    });
  }
  window.liveProviderModal = liveProviderModal;

  /* ============================================================
     ZUZO LIVE — live voice chat
  ============================================================ */
  const LV = { active: false, ended: false, state: 'idle', muted: false, noMic: false, startedAt: 0, timer: null, seq: 0, busy: false, level: 0 };
  let lvStream = null, lvRec = null, lvChunks = [], lvAudio = null, lvAudioUrl = '', lvRAF = null, lvAC = null, lvSrc = null, lvStopping = false, lvIgnore = false, lvSpoke = false, lvSilence = 0, lvRecStart = 0, lvBrowserRec = null;
  function browserSTT() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
  function liveLang() { return (S.live && S.live.lang) || 'auto'; }
  function liveVoice() { const lp = liveProvider(); return (S.live && S.live.voice) || (lp && lp.voice) || 'alloy'; }
  function liveEngine() { return (S.live && S.live.engine) === 'cloud' ? 'cloud' : 'offline'; }
  function liveMode() { return (S.live && S.live.mode) === 'ptt' ? 'ptt' : 'auto'; }
  function liveOfflineVoice() { return (S.live && S.live.offlineVoice) || 'parisa'; }
  function liveOfflineModel() { return (S.live && S.live.offlineModel) || 'qwen3.5:0.8b'; }

  function liveCompanion() {
    const id = S.live && S.live.companion;
    return id && id !== 'zuzo' ? S.bots.find(b => b.id === id) || null : null;
  }
  function liveMood() {
    if (LV.state === 'thinking') return 'think';
    if (LV.state === 'speaking') return 'happy';
    if (LV.state === 'listening') return 'wow';
    if (LV.state === 'error') return 'sad';
    return 'idle';
  }
  function liveStatusText() {
    if (LV.muted && LV.active) return t('میکروفون بی‌صدا است', 'Microphone muted');
    if (LV.noMic && LV.active) return t('حالت متنی — میکروفون خاموش است', 'Text mode — microphone is off');
    switch (LV.state) {
      case 'listening': return t('در حال شنیدن...', 'Listening...');
      case 'thinking': return t('در حال فکر کردن…', 'Thinking…');
      case 'speaking': return t('در حال صحبت…', 'Speaking…');
      case 'error': return t('خطا — دوباره تلاش کن', 'Error — try again');
      default: return LV.active ? t('آماده — صحبت کن', 'Ready — speak now') : t('آماده برای صحبت', 'Ready to talk');
    }
  }
  function liveLineHTML(l) {
    const comp = liveCompanion(); const name = comp ? comp.name : liveAssistantName();
    const role = l.role === 'user' ? 'user' : (l.role === 'system' ? 'system' : 'assistant');
    const who = role === 'user' ? (S.userName || 'You') : (role === 'system' ? t('سیستم', 'System') : name);
    const tm = l.at ? new Date(l.at).toLocaleTimeString(isFa() ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' }) : '';
    if (role === 'system') return `<div class="zz-live-line system"><div class="zz-live-line-t" dir="auto">${esc(l.text)}</div></div>`;
    return `<div class="zz-live-line ${role}"><div class="zz-live-line-h">${esc(who)}${tm ? `<span class="zz-live-line-time">${esc(tm)}</span>` : ''}</div><div class="zz-live-line-t" dir="auto">${esc(l.text)}</div></div>`;
  }
  function liveConvHTML() {
    const conv = (S.live && S.live.conv) || [];
    if (!conv.length) return `<div class="zz-live-empty">${t('گفتگو اینجا نمایش داده می‌شود. روی دکمه شروع بزن و صحبت کن.', 'The conversation appears here. Press the start button and speak.')}</div>`;
    return conv.map(liveLineHTML).join('');
  }
  function liveAssistantName() { const n = S.live && S.live.assistantName; return (n && String(n).trim()) || 'Zuzo'; }
  function liveVoiceName(v) {
    const names = (S.live && S.live.voiceNames) || {};
    const def = { parisa: t('پریسا', 'Parisa'), mana: t('مانا', 'Mana'), maya: t('مایا', 'Maya'), pocket: t('پاکت زنانه', 'Pocket Female'), pocket_male: t('پاکت مردانه', 'Pocket Male') };
    return (names[v] && String(names[v]).trim()) || def[v] || v;
  }
  function liveVoiceOptions(sel) {
    return ['parisa', 'mana', 'maya', 'pocket', 'pocket_male'].map(v => `<option value="${v}" ${sel === v ? 'selected' : ''}>${esc(liveVoiceName(v))}</option>`).join('');
  }
  const VIZ = { raf: 0 };
  function vizAccent() {
    try {
      const c = getComputedStyle(document.documentElement).getPropertyValue('--zz-accent').trim();
      const m = /^#([0-9a-f]{6})$/i.exec(c);
      if (m) { const n = parseInt(m[1], 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; }
    } catch (e) {}
    return { r: 45, g: 145, b: 255 };
  }
  function stopLiveViz() {
    if (VIZ.raf) { try { cancelAnimationFrame(VIZ.raf); } catch (e) {} }
    VIZ.raf = 0;
  }
  function startLiveViz() {
    stopLiveViz();
    const canvas = $('#lv-viz'); if (!canvas) return;
    const render = () => {
      const ui = $('#lv-call-ui');
      if (!ui || !document.body.contains(canvas)) { stopLiveViz(); return; }
      const ctx = canvas.getContext('2d');
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);
      const w = rect.width, h = rect.height, cx = w / 2, cy = h / 2;
      let data = null;
      try { if (window.ZZ_OFFLINE_LIVE && window.ZZ_OFFLINE_LIVE.spectrum) data = window.ZZ_OFFLINE_LIVE.spectrum(); } catch (e) {}
      const active = LV.active && (LV.state === 'listening' || LV.state === 'speaking');
      const ac = vizAccent();
      const count = 72;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        let amp = active ? (data ? data[Math.floor(i / count * data.length)] / 255 : 0.18 + 0.12 * Math.sin(performance.now() / 170 + i * 0.72)) : 0.035;
        const inner = Math.min(w, h) * 0.305, outer = inner + 12 + amp * 45;
        const x1 = cx + Math.cos(angle) * inner, y1 = cy + Math.sin(angle) * inner;
        const x2 = cx + Math.cos(angle) * outer, y2 = cy + Math.sin(angle) * outer;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
        ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(${ac.r},${ac.g},${ac.b},${0.25 + amp * 0.72})`;
        ctx.stroke();
      }
      VIZ.raf = requestAnimationFrame(render);
    };
    VIZ.raf = requestAnimationFrame(render);
  }
  function renderLivePage() {
    const root = $('#live-root'); if (!root) return;
    const lp = liveProvider();
    const comp = liveCompanion();
    const cName = comp ? comp.name : liveAssistantName();
    const lang = liveLang();
    const eng = liveEngine();
    const mode = liveMode();
    const ovoice = liveOfflineVoice();
    const omodel = liveOfflineModel();
    const callLabel = eng === 'offline'
      ? (mode === 'ptt' ? t('برای صحبت نگه دار', 'Hold to talk') : t('شروع گفتگوی آفلاین', 'Start offline chat'))
      : t('شروع گفتگوی زنده', 'Start live chat');
    root.innerHTML = `
      <div class="zz-live-call" id="lv-call-ui">
        <button type="button" class="zz-call-close" id="lv-close" aria-label="${t('بستن', 'Close')}" title="${t('بستن', 'Close')}">${IC.x}</button>
        <div class="zz-live-top">
          <div class="zz-live-engine" id="lv-engine">
            <button type="button" data-lv-engine="offline" class="${eng === 'offline' ? 'on' : ''}">${t('آفلاین', 'Offline')}</button>
            <button type="button" data-lv-engine="cloud" class="${eng === 'cloud' ? 'on' : ''}">${t('ابری', 'Cloud')}</button>
          </div>
          ${eng === 'cloud' ? `<button type="button" class="btn ghost zz-live-prov-btn" id="lv-model-btn">${IC.brain}<span id="lv-model-name">${esc(liveModelLabel())}</span><svg class="ic" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>` : ''}
          <button type="button" class="zz-live-ic-btn" id="lv-settings-btn" title="${t('تنظیمات Live', 'Live settings')}">${IC.gear}</button>
        </div>
        <div class="call-stage" id="lv-stage">
          <canvas id="lv-viz" aria-hidden="true"></canvas>
          <div class="call-av" id="lv-av"><agent-buddy color="${esc(charColor())}" mood="${liveMood()}" style="width:230px;height:230px"></agent-buddy></div>
        </div>
        <div class="call-name">${esc(cName)}</div>
        <div class="call-status"><span id="lv-status-txt">${esc(liveStatusText())}</span><span class="zz-live-time" id="lv-time"></span></div>
        <span class="call-live" id="lv-live-badge" hidden><span class="dt"></span><span id="lv-live-time">00:00</span></span>
        <div class="zz-live-partial" id="lv-partial"></div>
        <button class="hold-talk" id="lv-call" type="button" aria-label="${t('برای صحبت نگه دار', 'Hold to talk')}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4"/></svg>
          <span id="lv-call-txt">${esc(callLabel)}</span>
        </button>
        <div class="hold-hint">${t('تا وقتی نگه داشته‌ای صحبت کن؛ با رهاکردن، پاسخ شروع می‌شود.', 'Hold to speak; release and the reply starts.')}</div>
        <div class="call-actions">
          <div class="ca-wrap">
            <button type="button" class="call-btn mute" id="lv-mute" aria-label="${t('بی‌صدا کردن میکروفون', 'Mute microphone')}" title="${t('میکروفون', 'Microphone')}">${IC.mic}</button>
            <span class="ca-l">${t('میکروفون', 'Microphone')}</span>
          </div>
          <div class="ca-wrap" id="lv-interrupt-wrap" style="display:none">
            <button type="button" class="call-btn mute" id="lv-interrupt" aria-label="${t('قطع صحبت', 'Interrupt')}" title="${t('قطع صحبت', 'Interrupt')}">${IC.x}</button>
            <span class="ca-l">${t('قطع صحبت', 'Interrupt')}</span>
          </div>
          <div class="ca-wrap">
            <button type="button" class="call-btn end" id="lv-end" aria-label="${t('پایان تماس', 'End call')}" title="${t('پایان تماس', 'End call')}"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9z"/></svg></button>
            <span class="ca-l">${t('پایان تماس', 'End call')}</span>
          </div>
        </div>
        <div class="call-trans" id="lv-trans" aria-live="polite">${liveConvHTML()}</div>
        <details class="zz-live-more" id="lv-more">
          <summary>${t('گزینه‌های بیشتر', 'More options')}</summary>
          <div class="zz-live-more-body">
            ${eng === 'offline' ? `<div class="zz-live-opts" id="lv-offline-opts">
              <div class="zz-live-opt"><span class="zz-live-opt-l">${t('حالت', 'Mode')}</span><div class="zz-live-seg" id="lv-mode">
                <button type="button" data-lv-mode="auto" class="${mode === 'auto' ? 'on' : ''}">${t('تشخیص خودکار', 'Auto')}</button>
                <button type="button" data-lv-mode="ptt" class="${mode === 'ptt' ? 'on' : ''}">${t('نگه‌داشتن', 'Push to talk')}</button>
              </div></div>
              <label class="zz-live-opt"><span class="zz-live-opt-l">${t('صدا', 'Voice')}</span><select class="sel" id="lv-offline-voice">${liveVoiceOptions(ovoice)}</select></label>
              <label class="zz-live-opt"><span class="zz-live-opt-l">${t('زبان', 'Language')}</span><select class="sel" id="lv-offline-lang">
                <option value="auto" ${lang === 'auto' ? 'selected' : ''}>${t('خودکار', 'Auto')}</option>
                <option value="fa" ${lang === 'fa' ? 'selected' : ''}>${t('فارسی', 'Persian')}</option>
                <option value="en" ${lang === 'en' ? 'selected' : ''}>English</option>
              </select></label>
              <label class="zz-live-opt"><span class="zz-live-opt-l">${t('مغز', 'Brain')}</span><select class="sel" id="lv-offline-model">
                <option value="qwen3.5:0.8b" ${omodel === 'qwen3.5:0.8b' ? 'selected' : ''}>Qwen3.5-0.8B</option>
                <option value="qwen3.5:2b" ${omodel === 'qwen3.5:2b' ? 'selected' : ''}>Qwen3.5-2B</option>
              </select></label>
            </div>
            <div class="zz-live-offline-bar" id="lv-offline-bar">
              <button type="button" class="zz-link" id="lv-offline-setup">${t('مدل‌ها و دانلود', 'Models & download')}</button>
            </div>` : ''}
            <form class="zz-live-text" id="lv-text-form" autocomplete="off">
              <input id="lv-text" dir="auto" placeholder="${t('یا اینجا تایپ کن...', 'Or type here...')}">
              <button type="submit" class="zz-live-send" title="${t('ارسال', 'Send')}">${IC.send}</button>
            </form>
          </div>
        </details>
        ${eng === 'offline' ? `<div class="zz-live-warn" id="lv-offline-warn" style="display:none">${t('مدل‌های آفلاین نصب نیستند؛ از تنظیمات Live دانلودشان کن.', 'Offline models are missing; download them in Live settings.')} <button type="button" class="zz-link" id="lv-offline-setup2">${t('تنظیمات Live', 'Live settings')}</button></div>` : ''}
        ${eng === 'cloud' && !lp ? `<div class="zz-live-warn">${t('برای شروع، در تنظیمات Live کلید API را ثبت کن یا یک مدل لوکال انتخاب کن.', 'To start, set the Live API key or pick a local model in Settings.')} <button type="button" class="zz-link" id="lv-setup">${t('تنظیمات Live', 'Live settings')}</button></div>` : ''}
        ${!pluginsOn().voice ? `<div class="zz-live-warn">${t('پلاگین صدا و Live خاموش است. از منوی پرامپت ← پلاگین‌ها روشنش کن.', 'The Voice & Live plugin is off. Turn it on in the prompt menu → Plugins.')}</div>` : ''}
      </div>`;
    const callEl = root.querySelector('.zz-live-call');
    if (callEl) {
      const old = $('#zz-live-portal'); if (old) old.remove();
      const portal = document.createElement('div'); portal.id = 'zz-live-portal';
      portal.appendChild(callEl); document.body.appendChild(portal);
    }
    bindLive();
    updateLiveUI();
    startLiveViz();
    if (window.ZZ_OFFLINE_LIVE) { try { window.ZZ_OFFLINE_LIVE.refreshStatus(); } catch (e) {} }
  }
  function updateLiveUI() {
    const ui = $('#lv-call-ui'); const st = $('#lv-stage');
    if (!ui && !st) return;
    const eng = liveEngine();
    for (const el of [ui, st]) {
      if (!el) continue;
      el.classList.toggle('lv-active', LV.active);
      el.classList.remove('lv-idle', 'lv-listening', 'lv-thinking', 'lv-speaking', 'lv-error', 'lv-muted');
      el.classList.add('lv-' + LV.state);
      if (LV.muted) el.classList.add('lv-muted');
    }
    const stt = $('#lv-status-txt'); if (stt) stt.textContent = liveStatusText();
    const ct = $('#lv-call-txt');
    if (ct) {
      if (eng === 'offline') {
        if (liveMode() === 'ptt') ct.textContent = LV.active ? t('برای صحبت نگه دار', 'Hold to talk') : t('شروع گفتگوی آفلاین', 'Start offline chat');
        else ct.textContent = LV.active ? t('پایان گفتگوی زنده', 'End live chat') : t('شروع گفتگوی آفلاین', 'Start offline chat');
      } else ct.textContent = LV.active ? t('پایان گفتگوی زنده', 'End live chat') : t('شروع گفتگوی زنده', 'Start live chat');
    }
    const call = $('#lv-call'); if (call) { call.classList.toggle('on', LV.active); call.disabled = LV.active && LV.muted; }
    const mute = $('#lv-mute'); if (mute) { mute.classList.toggle('on', LV.muted); mute.disabled = !LV.active || LV.noMic; mute.innerHTML = LV.muted ? IC.eyeOff : IC.mic; }
    const ab = $('#lv-av agent-buddy'); if (ab) ab.setAttribute('mood', liveMood());
    const endB = $('#lv-end'); if (endB) endB.disabled = !LV.active;
    const intrWrap = $('#lv-interrupt-wrap'); if (intrWrap) intrWrap.style.display = (eng === 'offline' && LV.active && (LV.state === 'thinking' || LV.state === 'speaking')) ? '' : 'none';
    const mn = $('#lv-model-name'); if (mn) mn.textContent = liveModelLabel();
    const langSel = $('#lv-lang'); if (langSel && document.activeElement !== langSel) langSel.value = liveLang();
    const voiceSel = $('#lv-voice'); if (voiceSel && document.activeElement !== voiceSel) voiceSel.value = liveVoice();
    const badge = $('#lv-live-badge'); if (badge) badge.hidden = !LV.active;
    const ow = $('#lv-offline-warn');
    if (ow) {
      let missing = [];
      try { if (window.ZZ_OFFLINE_LIVE) missing = window.ZZ_OFFLINE_LIVE.missingFor(liveLang(), liveOfflineModel(), liveOfflineVoice()); } catch (e) {}
      ow.style.display = missing.length ? '' : 'none';
    }
  }
  function isLocalLp(lp) { return !!(lp && lp.local); }
  function liveModelLabel() {
    const lp = liveProvider();
    if (!lp) return t('انتخاب مدل', 'Choose model');
    return (lp.local ? t('لوکال: ', 'Local: ') : '') + (lp.model || lp.name || 'model');
  }
  const LVL = { detect: null, detecting: false };
  async function detectLiveLocal(manual) {
    if (!HASZ || LVL.detecting) return;
    LVL.detecting = true;
    try { const r = await Z.localModelsDetect({}); LVL.detect = r && r.ok ? r : { providers: [], apps: {} }; }
    catch (e) { LVL.detect = { providers: [], apps: {} }; }
    LVL.detecting = false;
    if (document.body.dataset.page === 'live') {
      if (manual) { renderLivePage(); toast(t('بازرسی انجام شد', 'Scan complete')); }
      const btn = $('#lv-model-btn'); if (btn) btn.dataset.scanned = '1';
    }
  }
  function openLiveModelMenu(anchor) {
    if (typeof window.zzOpenModelPicker === 'function') { window.zzOpenModelPicker({ anchor, mode: 'live' }); return; }
    const m = $('#menu-generic'); closeMenus();
    m.className = 'menu zz-lm-menu';
    const lp = liveProvider();
    const providers = (LVL.detect && LVL.detect.providers) || [];
    const running = providers.filter(p => p.running);
    const localRows = running.flatMap(p => (p.models || []).map(md =>
      `<button type="button" class="zz-ct-item" data-lv-local="${esc(p.endpoint)}|${esc(p.kind)}|${esc(md.id)}|${esc(p.name)}">
        <span class="zz-ct-ii">${IC.bolt}</span>
        <span class="wrap" style="flex:1;min-width:0"><b style="display:block;font-weight:600;direction:ltr;text-align:start;font-size:12.5px">${esc(md.id)}</b>
        <small style="color:var(--text-2);font-size:10.5px">${esc(p.name)}${md.vision ? ' · ' + t('بینایی', 'Vision') : ''}</small></span>
        ${lp && lp.local && lp.model === md.id ? `<span class="zz-pm-chk">${IC.check}</span>` : ''}
      </button>`)).join('');
    m.innerHTML = `
      <div class="zz-ct-hd"><span class="zz-ct-ic">${IC.brain}</span><div class="zz-ct-t"><div class="zz-ct-title">${t('مدل Live', 'Live model')}</div><div class="zz-ct-sub">${esc(liveModelLabel())}</div></div></div>
      <div class="zz-ct-sep"></div>
      <div class="zz-pm-hd" style="display:flex;align-items:center;justify-content:space-between;gap:8px">${t('مدل‌های لوکال این کامپیوتر', 'Local models on this computer')}<button type="button" class="zz-pm-change" id="lv-lm-scan">${LVL.detecting ? t('در حال جستجو…', 'Looking…') : t('بازرسی دوباره', 'Scan again')}</button></div>
      ${LVL.detect == null ? `<div class="zz-lm-empty">${t('در حال جست‌وجوی مدل‌های لوکال…', 'Looking for local models…')}</div>` : (localRows || `<div class="zz-lm-empty">${t('مدل لوکالی پیدا نشد. Ollama یا LM Studio را روشن کن.', 'No local model found. Start Ollama or LM Studio.')}</div>`)}
      <div class="zz-ct-sep"></div>
      <button type="button" class="zz-ct-item" data-lv-act="settings"><span class="zz-ct-ii">${IC.gear}</span><span>${t('تنظیمات Live و کلید API', 'Live settings and API key')}</span></button>`;
    showMenu(m, anchor, { align: 'left' });
    const scan = $('#lv-lm-scan', m); if (scan) scan.onclick = async e => { e.stopPropagation(); await detectLiveLocal(false); openLiveModelMenu(anchor); };
    $$('[data-lv-local]', m).forEach(b => b.onclick = () => {
      const parts = String(b.dataset.lvLocal).split('|');
      const ep = parts[0], kind = parts[1], model = parts[2], pname = parts[3];
      closeMenus();
      window.zzUseLocalForLive(model, ep, kind, pname);
    });
    const st = $('[data-lv-act="settings"]', m); if (st) st.onclick = () => { closeMenus(); go('settings'); renderSettings('live'); };
  }
  window.openLiveModelMenu = openLiveModelMenu;
  window.zzUseLocalForLive = function (model, endpoint, kind, providerName) {
    const baseUrl = /\/v1$/.test(endpoint) ? endpoint : String(endpoint).replace(/\/+$/, '') + '/v1';
    let p = (S.providers || []).find(x => x && x.local && x.baseUrl === baseUrl && x.model === model);
    if (!p) {
      p = { id: uid(), createdAt: now(), name: 'Local · ' + (providerName || ''), baseUrl, apiKey: kind === 'ollama' ? 'ollama' : '', model, sttModel: 'whisper-1', ttsModel: 'tts-1', voice: 'alloy', systemPrompt: '', local: true };
      S.providers.push(p);
    }
    S.settings.liveProviderId = p.id; save();
    if (document.body.dataset.page === 'live') renderLivePage();
    toast(t('مدل لوکال برای Live انتخاب شد', 'Local model selected for Live'));
    return p;
  };
  function pushLiveLine(role, text) {
    S.live = Object.assign({ companion: 'zuzo', conv: [] }, S.live || {});
    S.live.conv = Array.isArray(S.live.conv) ? S.live.conv : [];
    const line = { role, text, at: now() };
    S.live.conv.push(line);
    if (S.live.conv.length > 60) S.live.conv = S.live.conv.slice(-60);
    save();
    const tr = $('#lv-trans'); if (!tr) return;
    const empty = tr.querySelector('.zz-live-empty'); if (empty) empty.remove();
    const streaming = tr.querySelector('.zz-live-line.streaming'); if (streaming) streaming.remove();
    const wrap = document.createElement('div');
    wrap.innerHTML = liveLineHTML(line);
    const d = wrap.firstElementChild;
    if (d) { tr.appendChild(d); tr.scrollTop = tr.scrollHeight; }
  }
  function liveNotice(msg) {
    pushLiveLine('system', msg);
    toast(msg);
  }
  function liveError(msg) {
    LV.state = 'error'; updateLiveUI();
    toast(t('خطای Live: ', 'Live error: ') + msg);
    stopLive(true);
    LV.state = 'error'; updateLiveUI();
  }
  function liveResumeListening(delay) {
    const canListen = !LV.noMic && !LV.muted && (lvStream || (isLocalLp(liveProvider()) && browserSTT()));
    if (!LV.active || LV.ended || !canListen) { LV.state = 'idle'; updateLiveUI(); return; }
    LV.state = 'idle'; updateLiveUI();
    setTimeout(() => {
      if (LV.active && !LV.ended && LV.state === 'idle' && !LV.muted && !LV.busy) lvListen();
    }, delay == null ? 500 : delay);
  }
  function setLiveTimer() {
    clearInterval(LV.timer); LV.startedAt = Date.now();
    LV.timer = setInterval(() => {
      const el = $('#lv-time'); const lt = $('#lv-live-time');
      const s = Math.floor((Date.now() - LV.startedAt) / 1000);
      const txt = LV.active ? `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : '';
      if (el) el.textContent = txt;
      if (lt) lt.textContent = txt || '00:00';
    }, 500);
  }
  function liveSystemPrompt(lp) {
    const comp = liveCompanion();
    const lang = S.settings.agent && S.settings.agent.language;
    const parts = [];
    if (comp) parts.push(`You are “${comp.name}”, a Zuzo Bot.` + (comp.desc ? ` Your role: ${comp.desc}` : ''));
    else parts.push('You are ' + liveAssistantName() + ', a helpful AI assistant on the user’s Windows desktop.');
    parts.push('This is a LIVE VOICE conversation. Give a complete, helpful answer in 2–5 natural spoken sentences (about 40–90 words). Include the key details instead of a one-line reply. No markdown, no lists, no code blocks. Ask a short follow-up question only when useful.');
    const forced = liveLang();
    if (forced === 'fa') parts.push('Always answer in Persian.');
    else if (forced === 'en') parts.push('Always answer in English.');
    else parts.push(isFa() ? 'Answer in the user’s language (Persian if they speak Persian).' : `Reply in the user’s language. UI language is English; ${lang === 'fa' ? 'reply in Persian by default.' : 'reply in English by default.'}`);
    if (S.settings.agent && S.settings.agent.persona) parts.push('Tone: ' + S.settings.agent.persona);
    if (lp && lp.systemPrompt) parts.push(lp.systemPrompt);
    return parts.join('\n');
  }
  async function startLive(opts) {
    opts = opts || {};
    if (LV.active) return true;
    if (!pluginsOn().voice) { toast(t('پلاگین صدا و Live خاموش است', 'The Voice & Live plugin is off')); return false; }
    if (liveEngine() === 'offline') {
      if (!window.ZZ_OFFLINE_LIVE) { toast(t('موتور Live آفلاین در دسترس نیست', 'Offline Live engine is not available')); return false; }
      LV.active = true; LV.ended = false; LV.muted = false; LV.noMic = opts.mic === false; LV.state = 'idle';
      LV.seq++; LV.busy = false; LV.level = 0;
      setLiveTimer(); updateLiveUI();
      const r = await window.ZZ_OFFLINE_LIVE.start({ mic: opts.mic !== false, mode: liveMode(), voice: liveOfflineVoice(), lang: liveLang(), model: liveOfflineModel() });
      if (!r || !r.ok) {
        LV.active = false; LV.ended = true; LV.state = 'idle'; clearInterval(LV.timer); LV.timer = null; updateLiveUI();
        if (r && r.missing) toast(t('مدل‌های آفلاین نصب نیستند؛ از تنظیمات Live دانلودشان کن', 'Offline models are missing; download them in Live settings'));
        return false;
      }
      return true;
    }
    const lp = liveProvider();
    if (!lp) { toast(t('اول کلید API اختصاصی Live را ثبت کن', 'Register the dedicated Live API key first')); liveProviderModal(null, () => renderLivePage()); return false; }
    LV.active = true; LV.ended = false; LV.muted = false; LV.noMic = false; LV.state = 'idle';
    LV.seq++; LV.busy = false; LV.level = 0;
    setLiveTimer(); updateLiveUI();
    if (opts.mic === false) { LV.noMic = true; updateLiveUI(); return true; }
    if (isLocalLp(lp)) {
      if (browserSTT()) { LV.noMic = false; lvListen(); return true; }
      LV.noMic = true; updateLiveUI(); return true;
    }
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no mediaDevices');
      lvStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      LV.noMic = true; updateLiveUI();
      toast(t('میکروفون در دسترس نیست؛ می‌توانی تایپ کنی.', 'Microphone is not available; you can type instead.'));
      return true;
    }
    lvListen();
    return true;
  }
  function stopListening() {
    if (lvBrowserRec) {
      const br = lvBrowserRec; lvBrowserRec = null;
      try { br.onend = null; br.onresult = null; br.onerror = null; br.stop(); } catch (e) {}
    }
    if (!lvRec || lvStopping) return;
    lvStopping = true;
    if (lvRAF) { cancelAnimationFrame(lvRAF); lvRAF = null; }
    try { if (lvRec.state !== 'inactive') lvRec.stop(); } catch (e) {}
    if (lvSrc) { try { lvSrc.disconnect(); } catch (e) {} lvSrc = null; }
  }
  function lvListen() {
    if (!LV.active || LV.ended) return;
    if (LV.muted) { LV.state = 'idle'; updateLiveUI(); return; }
    const lp0 = liveProvider();
    const audioOk = lp0 && window.zzModelCaps ? window.zzModelCaps(lp0).audio : false;
    if (browserSTT() && (isLocalLp(lp0) || !audioOk)) { lvListenBrowser(); return; }
    if (!lvStream) return;
    stopListening();
    LV.state = 'listening'; LV.level = 0; updateLiveUI();
    lvChunks = []; lvSpoke = false; lvSilence = 0; lvStopping = false; lvIgnore = false; lvRecStart = performance.now();
    let rec;
    try {
      const mime = (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) ? 'audio/webm;codecs=opus' : ((window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('audio/webm')) ? 'audio/webm' : '');
      rec = mime ? new MediaRecorder(lvStream, { mimeType: mime }) : new MediaRecorder(lvStream);
    } catch (e) { liveError(t('ضبط صدا ممکن نشد', 'Could not start recording')); return; }
    lvRec = rec;
    rec.ondataavailable = e => { if (e.data && e.data.size) lvChunks.push(e.data); };
    rec.onstop = () => {
      if (LV.ended || LV.state !== 'listening' || lvIgnore || LV.muted) return;
      if (rec !== lvRec) return;
      const blob = new Blob(lvChunks, { type: rec.mimeType || 'audio/webm' });
      lvHandleAudio(blob);
    };
    try { rec.start(250); } catch (e) { liveError(t('ضبط صدا ممکن نشد', 'Could not start recording')); return; }
    /* silence detection + live level bars: stop after ~1.4s of silence (after speech) or 20s max */
    try {
      lvAC = lvAC || new (window.AudioContext || window.webkitAudioContext)();
      if (lvAC.state === 'suspended') lvAC.resume().catch(() => {});
      lvSrc = lvAC.createMediaStreamSource(lvStream);
      const an = lvAC.createAnalyser(); an.fftSize = 1024; lvSrc.connect(an);
      const data = new Uint8Array(an.fftSize);
      const barEls = $$('#lv-bars i');
      const tick = () => {
        if (!LV.active || LV.state !== 'listening' || lvStopping) return;
        an.getByteTimeDomainData(data);
        let sum = 0; for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
        const rms = Math.sqrt(sum / data.length);
        LV.level = rms;
        if (barEls.length) {
          const base = Math.min(1, rms * 9);
          barEls.forEach((el, i) => {
            const wave = 0.35 + 0.65 * Math.abs(Math.sin(performance.now() / 160 + i * 0.9));
            el.style.height = Math.max(12, Math.min(100, base * wave * 100)) + '%';
          });
        }
        const nowT = performance.now();
        if (rms > 0.035) { lvSpoke = true; lvSilence = 0; }
        else if (lvSpoke && !lvSilence) lvSilence = nowT;
        const dur = nowT - lvRecStart;
        if ((lvSpoke && lvSilence && nowT - lvSilence > 1400) || dur > 20000) { stopListening(); return; }
        lvRAF = requestAnimationFrame(tick);
      };
      lvRAF = requestAnimationFrame(tick);
    } catch (e) { /* analyser is optional */ }
  }
  function lvListenBrowser() {
    if (!LV.active || LV.ended || LV.muted) return;
    if (!browserSTT()) { LV.noMic = true; updateLiveUI(); return; }
    stopListening();
    if (lvBrowserRec) { try { lvBrowserRec.onend = null; lvBrowserRec.stop(); } catch (e) {} lvBrowserRec = null; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let rec;
    try { rec = new SR(); } catch (e) { LV.noMic = true; updateLiveUI(); return; }
    lvBrowserRec = rec;
    const lg = liveLang();
    rec.lang = lg === 'fa' ? 'fa-IR' : (lg === 'en' ? 'en-US' : (isFa() ? 'fa-IR' : 'en-US'));
    rec.continuous = false; rec.interimResults = false; rec.maxAlternatives = 1;
    LV.state = 'listening'; LV.level = 0; updateLiveUI();
    let got = false;
    rec.onresult = (ev) => {
      if (!LV.active || LV.ended || LV.muted) return;
      let text = '';
      try { for (let i = ev.resultIndex; i < ev.results.length; i++) text += ev.results[i][0].transcript; } catch (e) {}
      text = String(text || '').trim();
      if (!text) return;
      got = true;
      try { rec.stop(); } catch (e) {}
      const seq = LV.seq;
      LV.busy = true; LV.state = 'thinking'; updateLiveUI();
      pushLiveLine('user', text);
      lvAnswer(text, seq, true);
    };
    rec.onerror = (ev) => {
      const err = (ev && ev.error) || '';
      if (err === 'no-speech' || err === 'aborted') return;
      LV.noMic = true; LV.state = 'idle'; updateLiveUI();
      liveNotice(t('تشخیص گفتار مرورگر در دسترس نیست؛ می‌توانی تایپ کنی.', 'Browser speech recognition is not available; you can type instead.'));
    };
    rec.onend = () => {
      if (lvBrowserRec === rec) lvBrowserRec = null;
      if (!LV.active || LV.ended || LV.muted) return;
      if (got || LV.state !== 'listening') return;
      setTimeout(() => { if (LV.active && !LV.ended && !LV.muted && LV.state === 'listening' && !LV.busy) lvListenBrowser(); }, 350);
    };
    try { rec.start(); } catch (e) { LV.noMic = true; LV.state = 'idle'; updateLiveUI(); }
  }
  async function lvHandleAudio(blob) {
    if (!LV.active || LV.ended) return;
    const seq = LV.seq;
    if (!lvSpoke || !blob || blob.size < 1500) { liveResumeListening(120); return; }
    LV.busy = true;
    LV.state = 'thinking'; updateLiveUI();
    const lp = liveProvider(); if (!lp) { LV.busy = false; liveError(t('پرووایدر Live تنظیم نشده', 'Live provider is not set up')); return; }
    let text = '';
    try {
      const b64 = await blobToB64(blob);
      const r = await Z.liveTranscribe(lp, b64, blob.type || 'audio/webm', liveLang());
      if (!LV.active || LV.ended || seq !== LV.seq) { if (seq === LV.seq) LV.busy = false; return; }
      if (!r || !r.ok) {
        LV.busy = false;
        liveNotice(t('تبدیل گفتار به متن ناموفق بود: ', 'Speech-to-text failed: ') + ((r && r.error) || ''));
        liveResumeListening(900);
        return;
      }
      text = String(r.text || '').trim();
    } catch (e) {
      if (!LV.active || LV.ended || seq !== LV.seq) return;
      LV.busy = false;
      liveNotice(t('تبدیل گفتار به متن ناموفق بود: ', 'Speech-to-text failed: ') + (e.message || String(e)));
      liveResumeListening(900);
      return;
    }
    if (!text) { LV.busy = false; liveResumeListening(120); return; }
    pushLiveLine('user', text);
    await lvAnswer(text, seq, true);
  }
  async function lvAnswer(text, seq, alreadyBusy) {
    if (!LV.active || LV.ended || seq !== LV.seq) { if (alreadyBusy) LV.busy = false; return; }
    if (!alreadyBusy && LV.busy) return;
    LV.busy = true;
    try {
      const lp = liveProvider(); if (!lp) { liveError(t('پرووایدر Live تنظیم نشده', 'Live provider is not set up')); return; }
      LV.state = 'thinking'; updateLiveUI();
      const conv = (S.live && S.live.conv) || [];
      const history = conv.filter(l => l.role === 'user' || l.role === 'assistant').slice(-13, -1).map(l => ({ role: l.role === 'user' ? 'user' : 'assistant', content: l.text }));
      const messages = [{ role: 'system', content: liveSystemPrompt(lp) }, ...history, { role: 'user', content: text }];
      let answer = '';
      try {
        const r = await Z.providerChatOnce(lp, messages, { maxTokens: 700 });
        if (!LV.active || LV.ended || seq !== LV.seq) return;
        if (!r || !r.ok) {
          liveNotice(t('پاسخ مدل دریافت نشد: ', 'No answer from the model: ') + ((r && r.error) || ''));
          liveResumeListening(900);
          return;
        }
        answer = String(r.text || '').trim();
      } catch (e) {
        if (!LV.active || LV.ended || seq !== LV.seq) return;
        liveNotice(t('خطا در پاسخ مدل: ', 'Model reply error: ') + (e.message || String(e)));
        liveResumeListening(900);
        return;
      }
      if (!answer) answer = t('متوجه نشدم؛ دوباره بگو.', 'I did not catch that; say it again.');
      pushLiveLine('assistant', answer);
      await lvSpeak(answer, seq);
    } finally {
      LV.busy = false;
    }
  }
  function lvSpeak(text, seq) {
    return new Promise((resolve) => {
      if (!LV.active || LV.ended || seq !== LV.seq) { resolve(); return; }
      const lp = liveProvider();
      LV.state = 'speaking'; updateLiveUI();
      let done = false;
      const finish = () => {
        if (done) return; done = true;
        if (!LV.active || LV.ended || seq !== LV.seq) { resolve(); return; }
        const canListen = !LV.noMic && !LV.muted && (lvStream || (isLocalLp(lp) && browserSTT()));
        if (!canListen) { LV.state = 'idle'; updateLiveUI(); resolve(); return; }
        LV.state = 'idle'; updateLiveUI(); lvListen(); resolve();
      };
      if (lvAudio) { try { lvAudio.pause(); } catch (e) {} lvAudio = null; }
      const fallback = () => {
        if (!LV.active || LV.ended || seq !== LV.seq) { finish(); return; }
        speakLocal(text, finish);
      };
      if (isLocalLp(lp)) { fallback(); return; }
      (async () => {
        try {
          const r = await Z.liveSpeak(lp, text, liveVoice());
          if (!LV.active || LV.ended || seq !== LV.seq) { finish(); return; }
          if (r && r.ok && r.audio) {
            const blob = b64ToBlob(r.audio, r.mime || 'audio/mpeg');
            if (lvAudioUrl) { try { URL.revokeObjectURL(lvAudioUrl); } catch (e) {} }
            lvAudioUrl = URL.createObjectURL(blob);
            lvAudio = new Audio(lvAudioUrl);
            lvAudio.onended = () => { lvAudio = null; finish(); };
            lvAudio.onerror = () => { lvAudio = null; fallback(); };
            try { await lvAudio.play(); } catch (e) { lvAudio = null; fallback(); }
            return;
          }
        } catch (e) { /* fall back to local speech */ }
        fallback();
      })();
    });
  }
  function speakLocal(text, done) {
    let called = false;
    const fin = () => { if (called) return; called = true; done && done(); };
    try {
      if (!('speechSynthesis' in window)) { fin(); return; }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = FA_RE.test(text) ? 'fa-IR' : 'en-US';
      u.rate = 1; u.pitch = 1;
      u.onend = fin; u.onerror = fin;
      window.speechSynthesis.speak(u);
      /* safety: if the engine never fires onend */
      setTimeout(fin, Math.min(45000, 3500 + text.length * 95));
    } catch (e) { fin(); }
  }
  function stopLive(silent) {
    if (!LV.active && !LV.ended && !lvStream) return;
    try { if (window.ZZ_OFFLINE_LIVE) window.ZZ_OFFLINE_LIVE.stop(); } catch (e) {}
    LV.ended = true; LV.active = false; LV.state = 'idle'; LV.muted = false; LV.noMic = false;
    LV.seq++; LV.busy = false; LV.level = 0;
    clearInterval(LV.timer); LV.timer = null;
    if (lvRAF) { cancelAnimationFrame(lvRAF); lvRAF = null; }
    lvStopping = true; lvIgnore = true;
    if (lvBrowserRec) { const br = lvBrowserRec; lvBrowserRec = null; try { br.onend = null; br.onresult = null; br.onerror = null; br.stop(); } catch (e) {} }
    try { if (lvRec && lvRec.state !== 'inactive') lvRec.stop(); } catch (e) {}
    lvRec = null;
    if (lvSrc) { try { lvSrc.disconnect(); } catch (e) {} lvSrc = null; }
    if (lvStream) { try { lvStream.getTracks().forEach(tr => tr.stop()); } catch (e) {} lvStream = null; }
    if (lvAudio) { try { lvAudio.pause(); } catch (e) {} lvAudio = null; }
    if (lvAudioUrl) { try { URL.revokeObjectURL(lvAudioUrl); } catch (e) {} lvAudioUrl = ''; }
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
    const bars = $('#lv-bars'); if (bars) $$('i', bars).forEach(i => { i.style.height = ''; });
    updateLiveUI();
    if (!silent) toast(t('گفتگوی زنده تمام شد', 'Live chat ended'));
  }
  window.__zzLiveBridge = {
    state(s) { LV.state = s; updateLiveUI(); },
    partial(t) { const el = $('#lv-partial'); if (el) { el.textContent = t || ''; el.classList.toggle('on', !!t); } },
    user(t) { pushLiveLine('user', t); },
    assistant(t) { pushLiveLine('assistant', t); },
    assistantPartial(t) {
      const tr = $('#lv-trans'); if (!tr) return;
      let el = tr.querySelector('.zz-live-line.assistant.streaming');
      if (!el) {
        const empty = tr.querySelector('.zz-live-empty'); if (empty) empty.remove();
        el = document.createElement('div');
        el.className = 'zz-live-line assistant streaming';
        el.innerHTML = '<div class="zz-live-line-h">' + esc(liveAssistantName()) + '</div><div class="zz-live-line-t" dir="auto"></div>';
        tr.appendChild(el);
      }
      const tx = el.querySelector('.zz-live-line-t'); if (tx) tx.textContent = t || '';
      tr.scrollTop = tr.scrollHeight;
    },
    notice(m) { liveNotice(m); },
    error(m) { liveError(m); },
    status(t) { const el = $('#lv-status-txt'); if (el) el.textContent = t; },
    level(rms) {
      LV.level = rms;
      const barEls = $$('#lv-bars i'); if (!barEls.length) return;
      const base = Math.min(1, rms * 9);
      barEls.forEach((el, i) => { const wave = 0.35 + 0.65 * Math.abs(Math.sin(performance.now() / 160 + i * 0.9)); el.style.height = Math.max(12, Math.min(100, base * wave * 100)) + '%'; });
    },
  };
  function bindLive() {
    const root = $('#zz-live-portal') || $('#live-root'); if (!root) return;
    const eng = liveEngine();
    const mbtn = $('#lv-model-btn', root); if (mbtn) mbtn.onclick = e => { e.stopPropagation(); openLiveModelMenu(e.currentTarget); };
    const sbtn = $('#lv-settings-btn', root); if (sbtn) sbtn.onclick = () => { go('settings'); renderSettings('live'); };
    const closeB = $('#lv-close', root); if (closeB) closeB.onclick = () => { if (LV.active) stopLive(true); go('home'); };
    const setup = $('#lv-setup', root); if (setup) setup.onclick = () => { go('settings'); renderSettings('live'); };
    const setup2 = $('#lv-offline-setup', root); if (setup2) setup2.onclick = () => { go('settings'); renderSettings('live'); };
    const setup3 = $('#lv-offline-setup2', root); if (setup3) setup3.onclick = () => { go('settings'); renderSettings('live'); };
    $$('[data-lv-engine]', root).forEach(b => b.onclick = () => {
      const e = b.dataset.lvEngine === 'cloud' ? 'cloud' : 'offline';
      S.live = Object.assign({ companion: 'zuzo', conv: [] }, S.live || {}, { engine: e });
      save();
      if (LV.active) stopLive(true);
      renderLivePage();
    });
    $$('[data-lv-mode]', root).forEach(b => b.onclick = () => {
      const m = b.dataset.lvMode === 'ptt' ? 'ptt' : 'auto';
      S.live = Object.assign({ companion: 'zuzo', conv: [] }, S.live || {}, { mode: m });
      save();
      if (window.ZZ_OFFLINE_LIVE) window.ZZ_OFFLINE_LIVE.setMode(m);
      renderLivePage();
    });
    const ov = $('#lv-offline-voice', root); if (ov) ov.onchange = () => {
      S.live = Object.assign({ companion: 'zuzo', conv: [] }, S.live || {}, { offlineVoice: ov.value });
      save(); if (window.ZZ_OFFLINE_LIVE) window.ZZ_OFFLINE_LIVE.setVoice(ov.value);
      if (LV.active) { stopLive(true); renderLivePage(); } else updateLiveUI();
      toast(t('صدای Live ذخیره شد', 'Live voice saved'));
    };
    const ol = $('#lv-offline-lang', root); if (ol) ol.onchange = () => {
      S.live = Object.assign({ companion: 'zuzo', conv: [] }, S.live || {}, { lang: ol.value });
      save(); if (window.ZZ_OFFLINE_LIVE) window.ZZ_OFFLINE_LIVE.setLang(ol.value);
      if (LV.active) { stopLive(true); renderLivePage(); }
      toast(t('زبان Live ذخیره شد', 'Live language saved'));
    };
    const om = $('#lv-offline-model', root); if (om) om.onchange = () => {
      S.live = Object.assign({ companion: 'zuzo', conv: [] }, S.live || {}, { offlineModel: om.value });
      save(); if (window.ZZ_OFFLINE_LIVE) window.ZZ_OFFLINE_LIVE.setModel(om.value);
      if (LV.active) { stopLive(true); renderLivePage(); }
      toast(t('مدل مغز Live ذخیره شد', 'Live brain model saved'));
    };
    const call = $('#lv-call', root);
    if (call) {
      if (eng === 'offline' && liveMode() === 'ptt') {
        let held = false;
        const down = async (e) => { if (e && e.preventDefault) e.preventDefault(); if (!LV.active) { const ok = await startLive(); if (!ok) return; } held = true; if (window.ZZ_OFFLINE_LIVE) window.ZZ_OFFLINE_LIVE.pttDown(); };
        const up = (e) => { if (e && e.preventDefault) e.preventDefault(); if (!held) return; held = false; if (window.ZZ_OFFLINE_LIVE) window.ZZ_OFFLINE_LIVE.pttUp(); };
        call.addEventListener('pointerdown', down);
        call.addEventListener('pointerup', up);
        call.addEventListener('pointercancel', up);
        call.addEventListener('pointerleave', up);
        call.onclick = (e) => { if (e) e.preventDefault(); };
      } else {
        call.onclick = () => { if (LV.active) stopLive(); else startLive(); };
      }
    }
    const endB = $('#lv-end', root); if (endB) endB.onclick = () => stopLive();
    const intr = $('#lv-interrupt', root); if (intr) intr.onclick = () => { if (window.ZZ_OFFLINE_LIVE) window.ZZ_OFFLINE_LIVE.interrupt(); };
    const mute = $('#lv-mute', root);
    if (mute) mute.onclick = () => {
      if (!LV.active) return;
      LV.muted = !LV.muted;
      if (eng === 'offline') { if (window.ZZ_OFFLINE_LIVE && window.ZZ_OFFLINE_LIVE.setMuted) window.ZZ_OFFLINE_LIVE.setMuted(LV.muted); updateLiveUI(); return; }
      if (LV.muted) { lvIgnore = true; stopListening(); LV.state = 'idle'; }
      else if (!LV.noMic && LV.state === 'idle' && (lvStream || (isLocalLp(liveProvider()) && browserSTT()))) { lvListen(); }
      updateLiveUI();
    };
    const form = $('#lv-text-form', root), inp = $('#lv-text', root);
    if (form) form.onsubmit = async e => {
      e.preventDefault();
      const text = (inp.value || '').trim(); if (!text) return;
      if (eng === 'offline') {
        if (!LV.active) { const ok = await startLive({ mic: false }); if (!ok) return; }
        inp.value = '';
        if (window.ZZ_OFFLINE_LIVE) await window.ZZ_OFFLINE_LIVE.sendText(text);
        return;
      }
      if (LV.busy || LV.state === 'thinking' || LV.state === 'speaking') { toast(t('صبر کن تا پاسخ فعلی تمام شود', 'Wait for the current reply to finish')); return; }
      if (!(await startLive({ mic: false }))) return;   /* keeps existing mic session if already active */
      inp.value = '';
      const seq = LV.seq;
      pushLiveLine('user', text);
      await lvAnswer(text, seq);
    };
  }

  /* ============================================================
     DICTATION (composer mic buttons) — offline TinyASR, cloud STT or browser
  ============================================================ */
  const DICT = { busy: false, rec: null, stream: null, stop: null, mode: '' };
  function dictBtn(key) {
    const map = { home: '#home-mic', chat: '#chat-mic', bot: '#bot-mic', vision: '#vs-mic', agent: '#agent-mic', mouse: '#zm-mic' };
    return $(map[key] || '#home-mic');
  }
  function appendDictation(inputSel, key, text) {
    const inp = $(inputSel); if (!inp) return;
    const val = String(text || '').trim(); if (!val) return;
    inp.value = (inp.value ? inp.value + ' ' : '') + val;
    if (typeof syncComposer === 'function' && (key === 'home' || key === 'chat' || key === 'bot')) syncComposer(key);
    else inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.focus();
  }
  function browserDictate(inputSel, key, btn) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast(t('دیکته در این مرورگر پشتیبانی نمی‌شود', 'Dictation is not supported in this browser')); return; }
    let rec;
    try { rec = new SR(); } catch (e) { toast(t('دیکته در این مرورگر پشتیبانی نمی‌شود', 'Dictation is not supported in this browser')); return; }
    const lg = liveLang();
    rec.lang = lg === 'en' ? 'en-US' : (lg === 'fa' ? 'fa-IR' : (isFa() ? 'fa-IR' : 'en-US'));
    rec.continuous = false; rec.interimResults = false; rec.maxAlternatives = 1;
    DICT.busy = true; DICT.mode = 'browser';
    DICT.stop = () => { try { rec.stop(); } catch (e) {} };
    if (btn) btn.classList.add('rec');
    toast(t('در حال شنیدن... دوباره روی میکروفون بزن تا تمام شود', 'Listening… click the mic again to stop'));
    rec.onresult = ev => {
      let text = '';
      try { for (let i = ev.resultIndex; i < ev.results.length; i++) text += ev.results[i][0].transcript; } catch (e) {}
      appendDictation(inputSel, key, text);
    };
    rec.onerror = () => { toast(t('دیکته ناموفق بود', 'Dictation failed')); };
    rec.onend = () => { DICT.busy = false; DICT.stop = null; DICT.mode = ''; if (btn) btn.classList.remove('rec'); };
    try { rec.start(); } catch (e) { DICT.busy = false; DICT.stop = null; DICT.mode = ''; if (btn) btn.classList.remove('rec'); }
  }
  async function dictateTo(inputSel, key) {
    if (!pluginsOn().voice) { toast(t('پلاگین صدا و Live خاموش است', 'The Voice & Live plugin is off')); return; }
    if (DICT.busy) { if (DICT.stop) DICT.stop(); return; }
    const btn = dictBtn(key);
    const lang = liveLang();
    if (HASZ && window.ZZ_OFFLINE_LIVE && window.ZZ_OFFLINE_LIVE.canDictate && window.ZZ_OFFLINE_LIVE.canDictate(lang)) {
      DICT.busy = true; DICT.mode = 'offline';
      DICT.stop = () => { try { window.ZZ_OFFLINE_LIVE.stopDictation(); } catch (e) {} };
      if (btn) btn.classList.add('rec');
      toast(t('در حال شنیدن... دوباره روی میکروفون بزن تا تمام شود', 'Listening… click the mic again to stop'));
      const r = await window.ZZ_OFFLINE_LIVE.dictateStart({
        lang,
        onPartial: text => { if (btn) btn.title = text ? t('شنیدم: ', 'Heard: ') + text : t('دیکته', 'Dictate'); },
        onDone: text => {
          DICT.busy = false; DICT.stop = null; DICT.mode = '';
          if (btn) { btn.classList.remove('rec'); btn.title = t('دیکته', 'Dictate'); }
          if (text) appendDictation(inputSel, key, text);
          else toast(t('صدایی تشخیص داده نشد', 'No speech detected'));
        },
      });
      if (!r || !r.ok) {
        DICT.busy = false; DICT.stop = null; DICT.mode = '';
        if (btn) btn.classList.remove('rec');
        toast(t('دیکته آفلاین ناموفق بود: ', 'Offline dictation failed: ') + ((r && r.error) || ''));
      }
      return;
    }
    const lp = liveProvider();
    if (!lp || !HASZ) { browserDictate(inputSel, key, btn); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let rec;
      try { rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm' }); }
      catch (e) { rec = new MediaRecorder(stream); }
      const chunks = [];
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      DICT.busy = true; DICT.rec = rec; DICT.stream = stream; DICT.mode = 'cloud';
      DICT.stop = () => { try { if (rec.state !== 'inactive') rec.stop(); } catch (e) {} };
      if (btn) btn.classList.add('rec');
      toast(t('در حال شنیدن... دوباره روی میکروفون بزن تا تمام شود', 'Listening… click the mic again to stop'));
      rec.onstop = async () => {
        DICT.busy = false; DICT.stop = null; DICT.mode = ''; if (btn) btn.classList.remove('rec');
        try { stream.getTracks().forEach(tr => tr.stop()); } catch (e) {}
        if (!chunks.length) return;
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        if (blob.size < 800) return;
        try {
          const b64 = await blobToB64(blob);
          const r = await Z.liveTranscribe(lp, b64, blob.type || 'audio/webm', lang);
          if (r && r.ok && r.text) appendDictation(inputSel, key, r.text);
          else toast(t('دیکته ناموفق بود: ', 'Dictation failed: ') + ((r && r.error) || ''));
        } catch (e) { toast(t('دیکته ناموفق بود: ', 'Dictation failed: ') + (e.message || '')); }
      };
      rec.start();
    } catch (e) { toast(t('دسترسی به میکروفون ممکن نشد', 'Could not access the microphone')); }
  }
  window.zzDictateTo = dictateTo;

  /* ============================================================
     SETTINGS HOOKS (appearance + live provider)
  ============================================================ */
  async function loadBgPresets(body) {
    const box = $('#zz-bg-presets', body); if (!box) return;
    if (!HASZ || !Z.backgroundsList) { box.innerHTML = `<div class="zz-hint">${t('فقط در نسخه دسکتاپ', 'Desktop app only')}</div>`; return; }
    let list = [];
    try { list = await Z.backgroundsList(); } catch (e) {}
    if (!list || !list.length) { box.innerHTML = `<div class="zz-hint">${t('پس‌زمینه آماده‌ای پیدا نشد', 'No preset backgrounds found')}</div>`; return; }
    const cur = (S.appearance && S.appearance.chatBgImage) || '';
    box.innerHTML = list.map(b => `<button type="button" class="zz-bg-preset${cur === b.url ? ' on' : ''}" data-bg-preset="${esc(b.url)}" title="${esc(t(b.nameFa, b.nameEn))}"><span class="zz-bg-preset-img" style="background-image:url('${esc(b.url)}')"></span><span class="zz-bg-preset-nm">${esc(t(b.nameFa, b.nameEn))}</span></button>`).join('');
    $$('[data-bg-preset]', box).forEach(btn => btn.onclick = () => setAppearance({ chatBgImage: btn.dataset.bgPreset, chatBg: 'none' }, true));
  }
  window.__zzAfterSettings = function (section, body) {
    if (section === 'appearance') {
      loadBgPresets(body);
      $$('[data-app-toggle]', body).forEach(r => r.onclick = () => { const k = r.dataset.appToggle; setAppearance({ [k]: !(S.appearance && S.appearance[k]) }, true); });
      $$('[data-acc]', body).forEach(b => b.onclick = () => setAppearance({ accent: b.dataset.acc }, true));
      $$('[data-charc]', body).forEach(b => b.onclick = () => setAppearance({ charColor: b.dataset.charc }, true));
      const cch = $('#zz-char-custom', body);
      if (cch) { cch.oninput = () => setAppearance({ charColor: cch.value }, false); cch.onchange = () => setAppearance({ charColor: cch.value }, true); }
      const cc = $('#zz-accent-custom', body);
      if (cc) { cc.oninput = () => setAppearance({ accent: cc.value }, false); cc.onchange = () => setAppearance({ accent: cc.value }, true); }
      $$('[data-icon-style]', body).forEach(b => b.onclick = () => setAppearance({ iconStyle: b.dataset.iconStyle }, true));
      $$('[data-theme-preset]', body).forEach(b => b.onclick = () => setAppearance({ themePreset: b.dataset.themePreset }, true));
      $$('[data-bg]', body).forEach(b => b.onclick = () => setAppearance({ chatBg: b.dataset.bg, chatBgImage: '' }, true));
      const fitSel = $('#zz-bg-fit', body);
      if (fitSel) fitSel.onchange = () => setAppearance({ chatBgFit: fitSel.value }, false);
      const blurR = $('#zz-bg-blur', body);
      if (blurR) blurR.oninput = () => setAppearance({ chatBgBlur: Math.max(0, Math.min(20, Number(blurR.value) || 0)) }, false);
      const bp = $('#zz-bg-pick', body);
      if (bp) bp.onclick = async () => {
        if (!HASZ) { toast(t('فقط در نسخه دسکتاپ', 'Desktop app only')); return; }
        const paths = await Z.pickFiles(); if (!paths || !paths[0]) return;
        const p = paths[0];
        try {
          const items = await Z.addLibraryPaths([p]);
          let url = '';
          if (items && items[0] && items[0].file) { S.library.push(items[0]); url = Z.libraryUrl(items[0].file); }
          else { const r = await Z.readAttachment(p); if (r && r.ok && r.dataUrl) url = r.dataUrl; }
          if (!url) { toast(t('تصویر انتخاب نشد', 'No image selected')); return; }
          S.appearance = Object.assign({ accent: '#1d9bf0', iconStyle: 'default', chatBg: 'none', chatBgImage: '', chatBgDim: 0.34, themePreset: 'default', chatBgBlur: 0, chatBgFit: 'cover' }, S.appearance || {}, { chatBgImage: url }); save(); applyAppearance(); renderSettings('appearance');
          toast(t('پس‌زمینه چت ذخیره شد', 'Chat background saved'));
        } catch (e) { toast(t('ذخیره تصویر نشد', 'Could not save the image')); }
      };
      const bc = $('#zz-bg-clear', body); if (bc) bc.onclick = () => setAppearance({ chatBgImage: '' }, true);
      const dim = $('#zz-bg-dim', body);
      if (dim) { dim.oninput = () => setAppearance({ chatBgDim: Math.max(0.1, Math.min(0.85, Number(dim.value) / 100)) }, false); }
    }
    if (section === 'chat') {
      const add = $('#zz-live-add', body); if (add) add.onclick = () => liveProviderModal(null, () => { if (document.body.dataset.page === 'settings') renderSettings('chat'); });
      const ed = $('#zz-live-edit', body); if (ed) ed.onclick = () => liveProviderModal(liveProvider(), () => { if (document.body.dataset.page === 'settings') renderSettings('chat'); });
      const del = $('#zz-live-del', body); if (del) del.onclick = () => {
        const lp = liveProvider(); if (!lp) return;
        confirmModal(t('حذف پرووایدر Live؟', 'Delete Live provider?'), `«${esc(lp.name)}» ${t('و کلید API آن حذف می‌شود.', 'and its API key will be deleted.')}`, t('حذف', 'Delete'), () => {
          S.providers = S.providers.filter(p => p.id !== lp.id); if (S.settings.liveProviderId === lp.id) S.settings.liveProviderId = ''; save(); renderSettings('chat'); toast(t('پرووایدر Live حذف شد', 'Live provider deleted'));
        });
      };
    }
    if (section === 'live') {
      const add = $('#zz-live-add', body); if (add) add.onclick = () => liveProviderModal(null, () => { if (document.body.dataset.page === 'settings') renderSettings('live'); });
      const ed = $('#zz-live-edit', body); if (ed) ed.onclick = () => liveProviderModal(liveProvider(), () => { if (document.body.dataset.page === 'settings') renderSettings('live'); });
      const del = $('#zz-live-del', body); if (del) del.onclick = () => {
        const lp = liveProvider(); if (!lp) return;
        confirmModal(t('حذف پرووایدر Live؟', 'Delete Live provider?'), `«${esc(lp.name)}» ${t('و کلید API آن حذف می‌شود.', 'and its API key will be deleted.')}`, t('حذف', 'Delete'), () => {
          S.providers = S.providers.filter(p => p.id !== lp.id); if (S.settings.liveProviderId === lp.id) S.settings.liveProviderId = ''; save(); renderSettings('live'); toast(t('پرووایدر Live حذف شد', 'Live provider deleted'));
        });
      };
      const langSel = $('#zz-live-lang', body);
      if (langSel) langSel.onchange = () => { S.live = Object.assign({ companion: 'zuzo', conv: [], lang: 'auto', voice: '' }, S.live || {}); S.live.lang = langSel.value; save(); toast(t('زبان Live ذخیره شد', 'Live language saved')); };
      const voiceSel = $('#zz-live-voice', body);
      if (voiceSel) voiceSel.onchange = () => { S.live = Object.assign({ companion: 'zuzo', conv: [], lang: 'auto', voice: '' }, S.live || {}); S.live.voice = voiceSel.value; save(); toast(t('صدای Live ذخیره شد', 'Live voice saved')); };
      const compSel = $('#zz-live-comp', body);
      if (compSel) compSel.onchange = () => { S.live = Object.assign({ companion: 'zuzo', conv: [], lang: 'auto', voice: '' }, S.live || {}); S.live.companion = compSel.value; save(); toast(t('همراه Live ذخیره شد', 'Live companion saved')); };
      const nameInp = $('#zz-live-name', body);
      if (nameInp) nameInp.onchange = () => { S.live = Object.assign({ companion: 'zuzo', conv: [] }, S.live || {}); S.live.assistantName = nameInp.value.trim(); save(); toast(t('نام دستیار ذخیره شد', 'Assistant name saved')); };
      $$('[data-live-vname]', body).forEach(inp => inp.onchange = () => {
        S.live = Object.assign({ companion: 'zuzo', conv: [] }, S.live || {});
        S.live.voiceNames = Object.assign({}, S.live.voiceNames || {});
        const v = inp.value.trim();
        if (v) S.live.voiceNames[inp.dataset.liveVname] = v; else delete S.live.voiceNames[inp.dataset.liveVname];
        save(); toast(t('نام صدا ذخیره شد', 'Voice name saved'));
      });
      const scan = $('#zz-live-local-scan', body); if (scan) scan.onclick = () => loadLiveLocalBox(body, true);
      loadLiveLocalBox(body, false);
    }
  };

  let LIVE_LOCAL = null;
  async function loadLiveLocalBox(body, force) {
    const box = $('#zz-live-local-box', body); if (!box) return;
    if (!HASZ) { box.innerHTML = `<div class="zz-hint">${t('فقط در نسخه دسکتاپ', 'Desktop app only')}</div>`; return; }
    if (!LIVE_LOCAL || force) {
      box.innerHTML = `<div class="zz-hint">${t('در حال جست‌وجوی مدل‌های لوکال…', 'Looking for local models…')}</div>`;
      let det = null, hw = null;
      try { det = await Z.localModelsDetect({}); } catch (e) {}
      try { hw = await Z.systemInfo(); } catch (e) {}
      LIVE_LOCAL = { det, hw };
    }
    const det = LIVE_LOCAL.det, hw = LIVE_LOCAL.hw;
    const rows = [];
    ((det && det.providers) || []).filter(p => p.running).forEach(p => (p.models || []).forEach(m => rows.push({ id: m.id, size: m.size, vision: m.vision, endpoint: p.endpoint, kind: p.kind, providerName: p.name })));
    const rec = hw && hw.ok && hw.recommendations && hw.recommendations.live ? hw.recommendations.live : [];
    let html = '';
    if (rec.length) html += `<div class="zz-live-local-rec"><b>${t('پیشنهاد برای سیستم تو', 'Recommended for your system')}</b><div class="zz-live-local-rec-list">${rec.map(m => `<span class="zz-pchip zz-pchip-accent" dir="ltr">${esc(m.id)}</span>`).join('')}</div></div>`;
    if (!rows.length) html += `<div class="zz-hint">${t('مدل لوکالی پیدا نشد. Ollama یا LM Studio را روشن کن.', 'No local model found. Start Ollama or LM Studio.')}</div>`;
    else html += `<div class="zz-live-local-list">${rows.map(r => `<button type="button" class="zz-live-local-item" data-live-local-use="${esc(r.id)}" data-live-local-ep="${esc(r.endpoint)}" data-live-local-kind="${esc(r.kind)}" data-live-local-pn="${esc(r.providerName)}"><span class="zz-live-local-ic">${IC.bolt}</span><span class="zz-live-local-inf"><b dir="ltr">${esc(r.id)}</b><small>${esc(r.providerName)}${r.size ? ' · ' + fmtSize(r.size) : ''}${r.vision ? ' · ' + t('بینایی', 'Vision') : ''}</small></span><span class="zz-live-local-go">${t('انتخاب', 'Use')}</span></button>`).join('')}</div>`;
    box.innerHTML = html;
    $$('[data-live-local-use]', box).forEach(b => b.onclick = () => {
      window.zzUseLocalForLive(b.dataset.liveLocalUse, b.dataset.liveLocalEp, b.dataset.liveLocalKind, b.dataset.liveLocalPn);
      renderSettings('live');
    });
  }

  /* ============================================================
     NAVIGATION + BOOT
  ============================================================ */
  const _go = window.go;
  window.go = function (page) {
    if (typeof _go === 'function') _go.apply(this, arguments);
    if (page === 'live') { renderLivePage(); if (LVL.detect == null) detectLiveLocal(false); }
    else { stopLiveViz(); const p = $('#zz-live-portal'); if (p) p.remove(); if (LV.active) stopLive(true); }
    if (sidePanelOpen()) setTimeout(() => { try { renderSidePanel(); } catch (e) {} }, 40);
  };

  function initFeatures() {
    applyAppearance();
    applyPluginUI();
    bindSidePanelChrome();
    /* background layer behind the whole app so the glass sidebar blurs it too */
    const app = $('#app');
    if (app && !app.querySelector('#zz-chat-bg')) {
      const layer = document.createElement('div'); layer.id = 'zz-chat-bg'; app.insertBefore(layer, app.firstChild);
    }
    const bgLayer = app && app.querySelector('#zz-chat-bg');
    if (bgLayer && !bgLayer.querySelector('#zz-fluted')) { const fl = document.createElement('div'); fl.id = 'zz-fluted'; bgLayer.appendChild(fl); }
    /* sidebar live row */
    const nl = $('#nav-live');
    if (nl) nl.onclick = () => {
      if (!pluginsOn().voice) { toast(t('پلاگین صدا و Live خاموش است', 'The Voice & Live plugin is off')); return; }
      go('live');
    };
    /* composer dictation uses real STT via Live provider */
    const hm = $('#home-mic'); if (hm) hm.onclick = () => dictateTo('#home-input', 'home');
    const cm = $('#chat-mic'); if (cm) cm.onclick = () => dictateTo('#chat-input', 'chat');
    const bm = $('#bot-mic'); if (bm) bm.onclick = () => dictateTo('#bot-input', 'bot');
    const am = $('#agent-mic'); if (am) am.onclick = () => dictateTo('#agent-input', 'agent');
    /* bot replies -> Windows notification when window is hidden */
    if (typeof window.sendBotMsg === 'function') {
      const _sbm = window.sendBotMsg;
      window.sendBotMsg = async function () {
        const r = await _sbm.apply(this, arguments);
        if (S.settings.notifyWin !== false && document.hidden && HASZ) { try { if (window.zzNotify) window.zzNotify('Zuzo Bot', t('پاسخ آماده شد', 'Reply ready'), 'reply'); else Z.notify('Zuzo Bot', t('پاسخ آماده شد', 'Reply ready')); } catch (e) {} }
        return r;
      };
    }
    /* restore panel state */
    applySidePanel();
    if (HASZ && S.desktop && S.desktop.startup) { try { Z.setAutoStart(true); } catch (e) {} }
    if (document.body.dataset.page === 'live') { renderLivePage(); detectLiveLocal(false); }
  }

  async function start() {
    try { if (window.__bootDone) await window.__bootDone; } catch (e) {}
    try { initFeatures(); } catch (e) { console.error('features init error', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
  else setTimeout(start, 0);

  /* expose for tests / other scripts */
  window.ZZ_FEATURES = { startLive, stopLive, renderLivePage, liveProvider, openSidePanel: () => toggleSidePanel(true), SP, LV, pluginsModal };
})();
