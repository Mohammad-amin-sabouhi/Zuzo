/* Zuzo — next layer: browser-style chat tabs, unified model picker (local + providers),
   scheduled tasks, vision/screen analysis, motion settings, scroll fades. */
(function () {
  'use strict';
  const Z = window.zuzo || null;
  const HASZ = !!Z;
  function isEn() { return !!(S && S.settings && S.settings.lang === 'English'); }
  function T(fa, en) { return isEn() ? en : fa; }
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return [...(el || document).querySelectorAll(s)]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function now() { return Date.now(); }
  function fmtSize(n) {
    n = Number(n) || 0;
    if (!n) return '';
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(0) + ' MB';
    return (n / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  }
  function fmtDT(ts) {
    if (!ts) return '—';
    try { return new Date(ts).toLocaleString(isEn() ? 'en-US' : 'fa-IR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return '—'; }
  }
  function baseName(p) {
    const s = String(p || '').replace(/[\\/]+$/, '');
    if (!s) return '';
    const parts = s.split(/[\\/]/);
    return parts[parts.length - 1] || s;
  }

  /* ============================================================
     LOCAL MODELS CACHE
  ============================================================ */
  const LM = { data: null, loading: false, at: 0 };
  async function detectLocal(force) {
    if (!HASZ || !Z.localModelsDetect) { LM.data = { providers: [], apps: {} }; LM.at = Date.now(); return LM.data; }
    if (LM.loading) return LM.data;
    if (!force && LM.data && Date.now() - LM.at < 60000) return LM.data;
    LM.loading = true;
    try { const r = await Z.localModelsDetect({}); LM.data = r && r.ok ? r : { providers: [], apps: {} }; }
    catch (e) { LM.data = LM.data || { providers: [], apps: {} }; }
    LM.loading = false; LM.at = Date.now();
    return LM.data;
  }
  function localModels() {
    const d = LM.data || { providers: [] };
    const out = [];
    (d.providers || []).filter(p => p.running).forEach(p => (p.models || []).forEach(m => out.push({
      id: m.id, size: m.size, vision: !!m.vision, endpoint: p.endpoint, kind: p.kind, providerName: p.name, version: p.version || '',
    })));
    return out;
  }
  function modelCaps(p) {
    const raw = (p && p.raw) || p || {};
    const text = ((raw.model || '') + ' ' + (raw.name || '') + ' ' + (raw.baseUrl || '')).toLowerCase();
    const vision = /(gpt-4o|gpt-4\.1|gpt-4-turbo|gpt-4-vision|claude-3|claude-4|claude-sonnet|claude-opus|gemini|vision|llava|qwen[^ ]*vl|vl-|pixtral|llama[^ ]*vision|moondream|minicpm-v|gemma[^ ]*3|internvl)/.test(text);
    const audio = /(whisper|tts|audio|speech|voice|realtime|transcribe)/.test(text) || !!(raw.sttModel || raw.ttsModel);
    const coding = /(code|coder|deepseek|devstral|starcoder)/.test(text);
    return { vision, audio, coding, chat: true };
  }
  window.zzModelCaps = modelCaps;

  function providerModels(opts) {
    opts = opts || {};
    return (S.providers || []).filter(p => p && p.baseUrl).map(p => ({
      id: p.id, name: p.name || 'Provider', model: p.model || '', baseUrl: p.baseUrl, apiKey: p.apiKey || '', live: !!p.live, local: !!p.local, raw: p,
    }));
  }
  function modelLabel(id) {
    if (!id) return T('انتخاب مدل', 'Choose model');
    const m = MODES.find(x => x.id === id);
    if (m) return m.name;
    const p = getProvider(id);
    if (p) return p.name + (p.model ? ' · ' + p.model : '');
    return String(id);
  }
  window.zzModelLabel = modelLabel;

  function ensureLocalProvider(lm) {
    const baseUrl = /\/v1$/.test(lm.endpoint) ? lm.endpoint : String(lm.endpoint).replace(/\/+$/, '') + '/v1';
    const apiKey = lm.kind === 'ollama' ? 'ollama' : '';
    const mid = lm.id || lm.model; let p = (S.providers || []).find(x => x && x.local && x.baseUrl === baseUrl && x.model === mid);
    if (!p) {
      p = { id: uid(), createdAt: now(), name: 'Local · ' + (lm.providerName || 'Ollama'), baseUrl, apiKey, model: mid, systemPrompt: '', local: true };
      S.providers.push(p);
    }
    return p;
  }
  function ensureLiveProvider(pm) {
    const raw = pm.raw || pm;
    const existing = (S.providers || []).find(x => x && (x.id === raw.id || (x.baseUrl === raw.baseUrl && x.model === raw.model)));
    if (existing) { if (raw.apiKey && !existing.apiKey) existing.apiKey = raw.apiKey; return existing; }
    return raw;
  }

  /* ============================================================
     UNIFIED MODEL PICKER (local + provider)
  ============================================================ */
  function pickLocal(lm, mode) {
    if (mode === 'chat') {
      const p = ensureLocalProvider(lm);
      save(); setMode(p.id);
      toast(T('مدل لوکال انتخاب شد: ', 'Local model selected: ') + lm.model);
    } else if (mode === 'mouse') {
      if (window.ZZ_MOUSE && window.ZZ_MOUSE.saveConfig) window.ZZ_MOUSE.saveConfig({ endpoint: lm.endpoint, kind: lm.kind, providerName: lm.providerName, model: lm.model, apiKey: lm.kind === 'ollama' ? '' : (S.mouse && S.mouse.apiKey) || '' });
      if (window.ZZ_MOUSE && window.ZZ_MOUSE.enterMouse) window.ZZ_MOUSE.enterMouse();
      if (document.body.dataset.page === 'settings') renderSettings('mouse');
      toast(lm.model + ' ' + T('انتخاب شد', 'selected'));
    } else if (mode === 'live') {
      if (typeof window.zzUseLocalForLive === 'function') window.zzUseLocalForLive(lm.model, lm.endpoint, lm.kind, lm.providerName);
      if (document.body.dataset.page === 'settings') renderSettings('live');
    } else if (mode === 'vision') {
      const p = ensureLocalProvider(lm);
      S.vision = Object.assign({ providerId: '', conv: [] }, S.vision || {}, { providerId: p.id });
      save(); renderVisionPage();
      toast(T('مدل تحلیل تصویر انتخاب شد', 'Vision model selected'));
    }
  }
  function pickProvider(pm, mode) {
    const raw = pm.raw || pm;
    if (mode === 'chat') {
      save(); setMode(pm.id);
      toast(T('مدل انتخاب شد: ', 'Model selected: ') + pm.name);
    } else if (mode === 'mouse') {
      if (window.ZZ_MOUSE && window.ZZ_MOUSE.saveConfig) window.ZZ_MOUSE.saveConfig({ endpoint: raw.baseUrl, kind: 'openai-compat', providerName: raw.name, model: raw.model, apiKey: raw.apiKey || '' });
      if (window.ZZ_MOUSE && window.ZZ_MOUSE.enterMouse) window.ZZ_MOUSE.enterMouse();
      if (document.body.dataset.page === 'settings') renderSettings('mouse');
      toast(pm.name + ' ' + T('انتخاب شد', 'selected'));
    } else if (mode === 'live') {
      const lp = ensureLiveProvider(pm);
      S.settings.liveProviderId = lp.id; save();
      if (document.body.dataset.page === 'live' && window.ZZ_FEATURES) window.ZZ_FEATURES.renderLivePage();
      if (document.body.dataset.page === 'settings') renderSettings('live');
      toast(T('مدل Live انتخاب شد: ', 'Live model selected: ') + pm.name);
    } else if (mode === 'vision') {
      S.vision = Object.assign({ providerId: '', conv: [] }, S.vision || {}, { providerId: pm.id });
      save(); renderVisionPage();
      toast(T('مدل تحلیل تصویر انتخاب شد', 'Vision model selected'));
    }
  }

  function openModelPicker(opts) {
    opts = opts || {};
    const mode = opts.mode || 'chat';
    const anchor = opts.anchor || null;
    const m = $('#menu-generic');
    if (!m) return;
    closeMenus();
    m.className = 'menu zz-mp-menu';
    const state = { q: '', scanning: false };
    const active = () => {
      if (mode === 'chat') {
        const page = document.body.dataset.page;
        const chat = page === 'chat' ? currentChat() : null;
        return (chat && chat.provider) || S.settings.defaultProvider || S.mode || 'auto';
      }
      if (mode === 'mouse') { const ms = S.mouse || {}; return { endpoint: ms.endpoint, kind: ms.kind, model: ms.model }; }
      if (mode === 'live') return (S.providers || []).find(p => p.id === S.settings.liveProviderId) || null;
      if (mode === 'vision') return (S.vision && S.vision.providerId) || '';
      return '';
    };
    const isLocalActive = lm => {
      const a = active();
      if (mode === 'chat') { const p = getProvider(a); return !!(p && p.local && p.model === lm.id && p.baseUrl && p.baseUrl.includes(String(lm.endpoint).replace(/\/+$/, '').replace(/\/v1$/, ''))); }
      if (mode === 'mouse') return !!(a && a.model === lm.id && a.endpoint === lm.endpoint && a.kind === lm.kind);
      if (mode === 'live') return !!(a && a.local && a.model === lm.id);
      if (mode === 'vision') { const p = getProvider(a); return !!(p && p.local && p.model === lm.id); }
      return false;
    };
    const isProvActive = pm => {
      const a = active();
      if (mode === 'chat') return a === pm.id;
      if (mode === 'mouse') { const ms = S.mouse || {}; return ms.model === pm.model && ms.endpoint === pm.baseUrl && ms.kind === 'openai-compat'; }
      if (mode === 'live') return !!(a && a.id === pm.id);
      if (mode === 'vision') return a === pm.id;
      return false;
    };
    const render = () => {
      const q = state.q.trim().toLowerCase();
      const locals = localModels().filter(lm => (mode !== 'vision' || lm.vision) && (!q || (lm.id + ' ' + lm.providerName).toLowerCase().includes(q)));
      const provs = providerModels({ live: mode === 'live' }).filter(pm => !q || (pm.name + ' ' + pm.model + ' ' + pm.baseUrl).toLowerCase().includes(q));
      const modes = mode === 'chat' ? MODES.filter(md => !q || (md.name + ' ' + md.desc).toLowerCase().includes(q)) : [];
      let html = `
        <div class="zz-mp-hd">
          <span class="zz-mp-hd-ic">${IC.brain}</span>
          <div class="zz-mp-hd-t"><b>${T('انتخاب مدل', 'Choose model')}</b><small>${mode === 'live' ? T('مدل گفتگوی Live', 'Live conversation model') : mode === 'mouse' ? T('مدل کنترل دسکتاپ', 'Desktop control model') : mode === 'vision' ? T('مدل تحلیل تصویر', 'Vision model') : T('مدل گفتگو', 'Chat model')}</small></div>
          <button type="button" class="zz-mp-scan" id="zz-mp-scan" ${state.scanning ? 'disabled' : ''}>${state.scanning ? T('در حال جستجو…', 'Scanning…') : T('بازرسی لوکال', 'Scan local')}</button>
        </div>
        <div class="zz-mp-search"><span>${IC.search}</span><input id="zz-mp-q" dir="auto" placeholder="${T('جستجوی مدل…', 'Search models…')}" value="${esc(state.q)}"></div>
        <div class="zz-mp-scroll">`;
      if (mode === 'chat' && modes.length) {
        html += `<div class="zz-mp-sec-hd">${T('حالت‌های داخلی', 'Built-in modes')}</div><div class="zz-mp-grid">` + modes.map(md => `<button type="button" class="zz-mp-mode ${active() === md.id ? 'on' : ''}" data-mp-mode="${md.id}"><span>${md.icon}</span><b>${md.name}</b></button>`).join('') + `</div>`;
      }
      html += `<div class="zz-mp-sec-hd">${T('مدل‌های لوکال', 'Local models')}<span>${locals.length}</span></div>`;
      if (!LM.data) html += `<div class="zz-mp-empty">${T('در حال جست‌وجوی مدل‌های لوکال…', 'Looking for local models…')}</div>`;
      else if (!locals.length) html += `<div class="zz-mp-empty">${T('مدل لوکالی پیدا نشد. Ollama یا LM Studio را روشن کن.', 'No local model found. Start Ollama or LM Studio.')}</div>`;
      else html += locals.map(lm => `<button type="button" class="zz-mp-item ${isLocalActive(lm) ? 'on' : ''}" data-mp-local="${esc(lm.endpoint)}|${esc(lm.kind)}|${esc(lm.id)}|${esc(lm.providerName)}">
        <span class="zz-mp-item-ic">${IC.bolt}</span>
        <span class="zz-mp-item-t"><b dir="ltr">${esc(lm.id)}</b><small>${esc(lm.providerName)}${lm.size ? ' · ' + fmtSize(lm.size) : ''}${lm.vision ? ' · ' + T('بینایی', 'Vision') : ''}</small></span>
        ${isLocalActive(lm) ? `<span class="zz-mp-chk">${IC.check}</span>` : ''}
      </button>`).join('');
      html += `<div class="zz-mp-sec-hd">${T('مدل‌های پروایدر', 'Provider models')}<span>${provs.length}</span></div>`;
      if (!provs.length) html += `<div class="zz-mp-empty">${T('هنوز پروایدری ثبت نشده. از تنظیمات یک پروایدر اضافه کن.', 'No providers yet. Add one in Settings.')}</div>`;
      else html += provs.map(pm => {
        const c = modelCaps(pm);
        const tags = [c.vision ? T('بینایی', 'Vision') : '', c.audio ? T('صدا', 'Audio') : '', c.coding ? T('کد', 'Code') : ''].filter(Boolean);
        return `<button type="button" class="zz-mp-item ${isProvActive(pm) ? 'on' : ''}" data-mp-prov="${esc(pm.id)}">
        <span class="zz-mp-item-ic">${IC.plug}</span>
        <span class="zz-mp-item-t"><b>${esc(pm.name)}</b><small dir="auto">${esc(pm.model || pm.baseUrl)}${tags.length ? ' · ' + esc(tags.join(' · ')) : ''}</small></span>
        ${isProvActive(pm) ? `<span class="zz-mp-chk">${IC.check}</span>` : ''}
      </button>`;
      }).join('');
      html += `</div><div class="zz-mp-foot"><button type="button" class="zz-mp-manage" id="zz-mp-manage">${IC.gear}<span>${T('مدیریت پروایدرها', 'Manage providers')}</span></button></div>`;
      m.innerHTML = html;
      showMenu(m, anchor, { align: 'left' });
      const qInp = $('#zz-mp-q', m);
      if (qInp) {
        qInp.oninput = () => {
          state.q = qInp.value; const pos = qInp.selectionStart;
          render();
          const nq = $('#zz-mp-q', m);
          if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
        };
      }
      const scan = $('#zz-mp-scan', m);
      if (scan) scan.onclick = async e => { e.stopPropagation(); state.scanning = true; render(); await detectLocal(true); state.scanning = false; render(); };
      const mg = $('#zz-mp-manage', m);
      if (mg) mg.onclick = () => { closeMenus(); go('settings'); renderSettings(mode === 'live' ? 'live' : mode === 'mouse' ? 'mouse' : 'chat'); };
      $$('[data-mp-mode]', m).forEach(b => b.onclick = () => { closeMenus(); if (opts.onPick) opts.onPick({ type: 'mode', id: b.dataset.mpMode }); else setMode(b.dataset.mpMode); });
      $$('[data-mp-local]', m).forEach(b => b.onclick = () => {
        const [endpoint, kind, model, providerName] = String(b.dataset.mpLocal).split('|');
        const lm = { endpoint, kind, id: model, model, providerName };
        closeMenus();
        if (opts.onPick) { opts.onPick({ type: 'local', ...lm }); return; }
        pickLocal(lm, mode);
      });
      $$('[data-mp-prov]', m).forEach(b => b.onclick = () => {
        const pm = providerModels({ live: mode === 'live' }).find(x => x.id === b.dataset.mpProv);
        if (!pm) return;
        closeMenus();
        if (opts.onPick) { opts.onPick({ type: 'provider', provider: pm }); return; }
        pickProvider(pm, mode);
      });
    };
    render();
    detectLocal(false).then(() => { if (m.classList.contains('open')) render(); });
  }
  window.zzOpenModelPicker = openModelPicker;

  /* ============================================================
     BROWSER-STYLE CHAT TABS
  ============================================================ */
  function ensureTabs() {
    if (!Array.isArray(S.openTabs)) S.openTabs = [];
    S.openTabs = S.openTabs.filter(id => S.chats.some(c => c.id === id));
    return S.openTabs;
  }
  function renderTabs() {
    const box = $('#tb-tabs'); if (!box || !S) return;
    const tabs = ensureTabs();
    const active = document.body.dataset.page === 'chat' ? S.activeChatId : null;
    const key = tabs.map(id => id + (id === active ? '*' : '') + (typeof busy !== 'undefined' && busy.has(id) ? '!' : '')).join('|');
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.innerHTML = tabs.map(id => {
      const c = S.chats.find(x => x.id === id); if (!c) return '';
      const on = id === active, run = typeof busy !== 'undefined' && busy.has(id);
      return `<div class="tb-tab${on ? ' on' : ''}${run ? ' running' : ''}" role="tab" aria-selected="${on}" data-tab-chat="${esc(id)}" title="${esc(c.title)}">
        <span class="tb-tab-dot"></span><span class="tb-tab-t" dir="auto">${esc(c.title)}</span>
        <button type="button" class="tb-tab-x" data-tab-close="${esc(id)}" title="${T('بستن تب', 'Close tab')}">${IC.x}</button>
      </div>`;
    }).join('') + `<button type="button" class="tb-tab-add" id="tb-tab-add" title="${T('گفتگوی جدید', 'New chat')}">${IC.plus}</button>`;
    $$('[data-tab-chat]', box).forEach(el => {
      el.onclick = e => { if (e.target.closest('[data-tab-close]')) return; openChat(el.dataset.tabChat); };
      el.oncontextmenu = e => { e.preventDefault(); const c = S.chats.find(x => x.id === el.dataset.tabChat); if (c && window.openChatTitleMenu) window.openChatTitleMenu(el); };
      el.onauxclick = e => { if (e.button === 1) { e.preventDefault(); closeTab(el.dataset.tabChat); } };
    });
    $$('[data-tab-close]', box).forEach(b => b.onclick = e => { e.stopPropagation(); closeTab(b.dataset.tabClose); });
    const add = $('#tb-tab-add', box); if (add) add.onclick = () => newChat();
  }
  function closeTab(id) {
    const tabs = ensureTabs();
    const idx = tabs.indexOf(id);
    if (idx < 0) return;
    tabs.splice(idx, 1);
    const wasActive = S.activeChatId === id && document.body.dataset.page === 'chat';
    save();
    if (wasActive) {
      const next = tabs[Math.min(idx, tabs.length - 1)];
      if (next) openChat(next);
      else { S.activeChatId = null; save(); renderSidebar(); go('home'); }
    }
    renderTabs();
  }
  window.__zzRenderTabs = renderTabs;

  /* ============================================================
     SCHEDULED TASKS (cron)
  ============================================================ */
  const CRON_RUNNING = new Set();
  const WD_FA = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
  const WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function ensureCron() {
    if (!Array.isArray(S.cronTasks)) S.cronTasks = [];
    if (!Array.isArray(S.cronHistory)) S.cronHistory = [];
  }
  function parseHM(str) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(str || ''));
    return m ? [Math.min(23, +m[1]), Math.min(59, +m[2])] : [9, 0];
  }
  function computeNext(task, from) {
    from = from || Date.now();
    if (task.type === 'once') { const at = Number(task.at) || 0; return at > from ? at : 0; }
    if (task.type === 'interval') { const ms = Math.max(1, Number(task.everyMinutes) || 60) * 60000; return from + ms; }
    const [hh, mm] = parseHM(task.time);
    if (task.type === 'daily') {
      const d = new Date(from); d.setHours(hh, mm, 0, 0);
      if (d.getTime() <= from) d.setDate(d.getDate() + 1);
      return d.getTime();
    }
    if (task.type === 'weekly') {
      const days = Array.isArray(task.days) && task.days.length ? task.days.map(Number) : [new Date(from).getDay()];
      for (let i = 0; i <= 7; i++) {
        const d = new Date(from); d.setDate(d.getDate() + i); d.setHours(hh, mm, 0, 0);
        if (d.getTime() > from && days.includes(d.getDay())) return d.getTime();
      }
      return from + 7 * 86400000;
    }
    return from + 86400000;
  }
  function cronSummary(task) {
    if (task.type === 'once') return T('یک‌بار · ', 'Once · ') + fmtDT(task.at);
    if (task.type === 'interval') return T('هر ', 'Every ') + (Number(task.everyMinutes) || 60) + T(' دقیقه', ' min');
    if (task.type === 'daily') return T('هر روز ', 'Daily ') + (task.time || '09:00');
    if (task.type === 'weekly') {
      const days = (task.days || []).map(d => (isEn() ? WD_EN : WD_FA)[d] || '').filter(Boolean).join(isEn() ? ', ' : '، ');
      return T('هفتگی ', 'Weekly ') + (days || '—') + ' · ' + (task.time || '09:00');
    }
    return '';
  }
  function cronHTML() {
    ensureCron();
    const tasks = S.cronTasks.slice().sort((a, b) => (Number(a.nextRunAt) || Infinity) - (Number(b.nextRunAt) || Infinity));
    const hist = S.cronHistory.slice(-12).reverse();
    let html = `<div class="zz-cron-top"><div class="inf"><div class="n">${T('تسک‌های من', 'My tasks')}</div><div class="d">${tasks.length ? tasks.length + T(' تسک ثبت شده', ' tasks') : T('هنوز تسکی نساخته‌ای', 'No tasks yet')}</div></div><button type="button" class="btn primary" id="zz-cron-add">${IC.plus}<span>${T('تسک جدید', 'New task')}</span></button></div>`;
    if (!tasks.length) html += `<div class="zz-cron-empty">${IC.clock}<div>${T('یک تسک زمان‌دار یا دوره‌ای بساز؛ مثلاً هر روز صبح خلاصه اخبار را بساز و در یک گفتگوی جدید ذخیره کن.', 'Create a scheduled or recurring task; for example, summarize the news every morning in a new chat.')}</div></div>`;
    else html += `<div class="zz-cron-list">` + tasks.map(t => {
      const st = t.lastStatus === 'error' ? `<span class="zz-badge err">${T('خطا', 'Error')}</span>` : t.lastStatus === 'done' ? `<span class="zz-badge ok">${T('انجام شد', 'Done')}</span>` : t.lastStatus === 'running' ? `<span class="zz-badge">${T('در حال اجرا', 'Running')}</span>` : '';
      return `<div class="zz-cron-row${t.enabled === false ? ' off' : ''}" data-cron-id="${esc(t.id)}">
        <div class="zz-cron-main">
          <div class="zz-cron-n">${esc(t.name || T('تسک بدون نام', 'Untitled task'))} ${st}</div>
          <div class="zz-cron-meta"><span>${IC.clock} ${esc(cronSummary(t))}</span><span>${IC.brain} ${esc(modelLabel(t.model || S.settings.defaultProvider || S.mode))}</span>${t.nextRunAt && t.enabled !== false ? `<span>${T('اجرای بعدی: ', 'Next: ')}${esc(fmtDT(t.nextRunAt))}</span>` : ''}</div>
          <div class="zz-cron-prompt" dir="auto">${esc(String(t.prompt || '').slice(0, 160))}</div>
        </div>
        <div class="zz-cron-acts">
          <button type="button" class="tgl ${t.enabled !== false ? 'on' : ''}" data-cron-toggle="${esc(t.id)}" title="${T('روشن/خاموش', 'Enable/disable')}"></button>
          <button type="button" class="btn ghost" data-cron-run="${esc(t.id)}">${IC.bolt}<span>${T('اجرا', 'Run')}</span></button>
          <button type="button" class="btn ghost" data-cron-edit="${esc(t.id)}">${IC.pencil}</button>
          <button type="button" class="btn ghost" data-cron-del="${esc(t.id)}" style="color:var(--danger)">${IC.trash}</button>
        </div>
      </div>`;
    }).join('') + `</div>`;
    html += `<div class="zz-cron-hist-hd">${T('تاریخچه اجراها', 'Run history')}</div>`;
    if (!hist.length) html += `<div class="zz-hint">${T('هنوز اجرایی ثبت نشده.', 'No runs yet.')}</div>`;
    else html += `<div class="zz-cron-hist">` + hist.map(h => `<div class="zz-cron-hrow">
      <span class="zz-cron-hst ${h.status}">${h.status === 'error' ? T('خطا', 'Error') : h.status === 'running' ? T('در حال اجرا', 'Running') : T('انجام شد', 'Done')}</span>
      <span class="zz-cron-hn">${esc(h.taskName || '')}</span>
      <span class="zz-cron-ht">${esc(fmtDT(h.at))}</span>
      ${h.chatId && S.chats.some(c => c.id === h.chatId) ? `<button type="button" class="zz-link" data-cron-open="${esc(h.chatId)}">${T('باز کردن گفتگو', 'Open chat')}</button>` : ''}
    </div>`).join('') + `</div>`;
    return html;
  }
  window.__zzCronHTML = cronHTML;

  function bindCron(body) {
    const root = $('#zz-cron-root', body); if (!root) return;
    const add = $('#zz-cron-add', root); if (add) add.onclick = () => openCronModal(null);
    $$('[data-cron-toggle]', root).forEach(b => b.onclick = () => {
      const t = S.cronTasks.find(x => x.id === b.dataset.cronToggle); if (!t) return;
      t.enabled = t.enabled === false;
      if (t.enabled && !t.nextRunAt) t.nextRunAt = computeNext(t, Date.now());
      save(); renderSettings('cron');
    });
    $$('[data-cron-run]', root).forEach(b => b.onclick = () => { const t = S.cronTasks.find(x => x.id === b.dataset.cronRun); if (t) runCronTask(t, true); });
    $$('[data-cron-edit]', root).forEach(b => b.onclick = () => { const t = S.cronTasks.find(x => x.id === b.dataset.cronEdit); if (t) openCronModal(t); });
    $$('[data-cron-del]', root).forEach(b => b.onclick = () => {
      const t = S.cronTasks.find(x => x.id === b.dataset.cronDel); if (!t) return;
      confirmModal(T('حذف تسک؟', 'Delete task?'), `«${esc(t.name || '')}» ${T('حذف می‌شود. گفتگوهای قبلی آن باقی می‌مانند.', 'will be removed. Its previous chats stay.')}`, T('حذف', 'Delete'), () => {
        S.cronTasks = S.cronTasks.filter(x => x.id !== t.id);
        S.cronHistory = S.cronHistory.filter(h => h.taskId !== t.id);
        save(); renderSettings('cron'); toast(T('تسک حذف شد', 'Task deleted'));
      });
    });
    $$('[data-cron-open]', root).forEach(b => b.onclick = () => openChat(b.dataset.cronOpen));
  }

  function toLocalInput(ts) {
    const d = new Date(ts || Date.now() + 3600000);
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  function openCronModal(task) {
    const edit = !!task;
    const d = Object.assign({
      name: '', prompt: '', type: 'daily', at: Date.now() + 3600000, time: '09:00', days: [new Date().getDay()], everyMinutes: 60,
      model: S.settings.defaultProvider || S.mode || 'auto', workspace: '', notify: true,
    }, edit ? JSON.parse(JSON.stringify(task)) : {});
    const dayBoxes = [0, 1, 2, 3, 4, 5, 6].map(i => `<label class="zz-cron-day"><input type="checkbox" value="${i}" ${(d.days || []).includes(i) ? 'checked' : ''}><span>${(isEn() ? WD_EN : WD_FA)[i]}</span></label>`).join('');
    openModal(`
      <div class="m-hd"><h3>${edit ? T('ویرایش تسک', 'Edit task') : T('تسک زمان‌بندی‌شده جدید', 'New scheduled task')}</h3><button class="sb-icon" id="cr-x" style="width:30px;height:30px">${IC.x}</button></div>
      <div class="m-bd">
        <label class="fld">${T('نام تسک', 'Task name')}</label>
        <input class="inp" id="cr-name" dir="auto" maxlength="80" placeholder="${T('مثلاً خلاصه اخبار صبح', 'e.g. Morning news summary')}" value="${esc(d.name)}">
        <label class="fld">${T('دستور / پرامپت', 'Prompt')}</label>
        <textarea class="inp" id="cr-prompt" dir="auto" rows="4" placeholder="${T('مدل چه کاری انجام دهد؟', 'What should the model do?')}">${esc(d.prompt)}</textarea>
        <label class="fld">${T('زمان‌بندی', 'Schedule')}</label>
        <select class="inp" id="cr-type">
          <option value="once" ${d.type === 'once' ? 'selected' : ''}>${T('یک‌بار در زمان مشخص', 'Once at a specific time')}</option>
          <option value="daily" ${d.type === 'daily' ? 'selected' : ''}>${T('هر روز', 'Every day')}</option>
          <option value="weekly" ${d.type === 'weekly' ? 'selected' : ''}>${T('هفتگی', 'Weekly')}</option>
          <option value="interval" ${d.type === 'interval' ? 'selected' : ''}>${T('دوره‌ای (هر چند دقیقه)', 'Interval (every N minutes)')}</option>
        </select>
        <div id="cr-f-once" class="zz-cron-field"><label class="fld">${T('تاریخ و ساعت', 'Date & time')}</label><input class="inp" type="datetime-local" id="cr-at" value="${toLocalInput(d.at)}"></div>
        <div id="cr-f-daily" class="zz-cron-field"><label class="fld">${T('ساعت', 'Time')}</label><input class="inp" type="time" id="cr-time" value="${esc(d.time || '09:00')}"></div>
        <div id="cr-f-weekly" class="zz-cron-field"><label class="fld">${T('روزهای هفته', 'Days of week')}</label><div class="zz-cron-days">${dayBoxes}</div><label class="fld">${T('ساعت', 'Time')}</label><input class="inp" type="time" id="cr-wtime" value="${esc(d.time || '09:00')}"></div>
        <div id="cr-f-interval" class="zz-cron-field"><label class="fld">${T('هر چند دقیقه', 'Every N minutes')}</label><input class="inp" type="number" min="1" max="10080" id="cr-every" value="${Number(d.everyMinutes) || 60}"></div>
        <label class="fld">${T('مدل', 'Model')}</label>
        <button type="button" class="zz-cron-model-btn" id="cr-model"><span class="zz-cron-model-ic">${IC.brain}</span><span id="cr-model-label">${esc(modelLabel(d.model))}</span><span class="zz-pm-chev">${IC.chevR}</span></button>
        <label class="fld">${T('پوشه کاری (اختیاری)', 'Working folder (optional)')}</label>
        <div class="zz-pd-ws-row"><input class="inp mono-inp" id="cr-ws" dir="ltr" readonly value="${esc(d.workspace || '')}" placeholder="${T('پوشه پیش‌فرض Zuzo', 'Zuzo default folder')}"><button type="button" class="btn" id="cr-ws-pick">${IC.folder}<span>${T('انتخاب', 'Choose')}</span></button><button type="button" class="btn ghost" id="cr-ws-clear">${IC.x}</button></div>
        <div class="zz-row" style="border-top:none"><div class="inf"><div class="n">${T('اعلان ویندوز', 'Windows notification')}</div><div class="d">${T('وقتی اجرا تمام شد نوتیفیکیشن بده', 'Notify when the run finishes')}</div></div><button type="button" class="tgl ${d.notify !== false ? 'on' : ''}" id="cr-notify"></button></div>
      </div>
      <div class="m-ft"><button class="btn ghost" id="cr-cancel">${T('انصراف', 'Cancel')}</button><button class="btn primary" id="cr-save">${edit ? T('ذخیره', 'Save') : T('ساخت تسک', 'Create task')}</button></div>`, m => {
      const q = s => $(s, m);
      const syncFields = () => {
        const type = q('#cr-type').value;
        ['once', 'daily', 'weekly', 'interval'].forEach(k => { const el = q('#cr-f-' + k); if (el) el.style.display = k === type ? '' : 'none'; });
      };
      syncFields();
      q('#cr-type').onchange = syncFields;
      q('#cr-x').onclick = closeModal; q('#cr-cancel').onclick = closeModal;
      q('#cr-model').onclick = e => {
        e.stopPropagation();
        openModelPicker({
          anchor: q('#cr-model'), mode: 'chat',
          onPick: pick => {
            if (pick.type === 'mode') d.model = pick.id;
            else if (pick.type === 'local') d.model = ensureLocalProvider(pick).id;
            else if (pick.type === 'provider') d.model = pick.provider.id;
            const lbl = q('#cr-model-label'); if (lbl) lbl.textContent = modelLabel(d.model);
          },
        });
      };
      q('#cr-ws-pick').onclick = async () => {
        if (!HASZ) { toast(T('فقط در نسخه دسکتاپ', 'Desktop app only')); return; }
        const f = await Z.pickFolder(T('انتخاب پوشه کاری تسک', 'Choose the task working folder'));
        if (f) q('#cr-ws').value = f;
      };
      q('#cr-ws-clear').onclick = () => { q('#cr-ws').value = ''; };
      q('#cr-notify').onclick = () => { d.notify = d.notify === false; q('#cr-notify').classList.toggle('on', d.notify !== false); };
      q('#cr-save').onclick = () => {
        const name = q('#cr-name').value.trim();
        const prompt = q('#cr-prompt').value.trim();
        if (!name) { q('#cr-name').focus(); toast(T('نام تسک را وارد کن', 'Enter a task name')); return; }
        if (!prompt) { q('#cr-prompt').focus(); toast(T('دستور تسک را وارد کن', 'Enter the task prompt')); return; }
        const type = q('#cr-type').value;
        const patch = { name, prompt, type, model: d.model, workspace: q('#cr-ws').value.trim(), notify: d.notify !== false };
        const nowT = Date.now();
        if (type === 'once') {
          const at = new Date(q('#cr-at').value).getTime();
          if (!at || at <= nowT) { toast(T('زمان باید در آینده باشد', 'Time must be in the future')); return; }
          patch.at = at; patch.nextRunAt = at;
        } else if (type === 'daily') {
          patch.time = q('#cr-time').value || '09:00'; patch.nextRunAt = computeNext({ type: 'daily', time: patch.time }, nowT);
        } else if (type === 'weekly') {
          const days = $$('.zz-cron-day input:checked', m).map(x => Number(x.value));
          if (!days.length) { toast(T('حداقل یک روز هفته را انتخاب کن', 'Pick at least one day')); return; }
          patch.days = days; patch.time = q('#cr-wtime').value || '09:00'; patch.nextRunAt = computeNext({ type: 'weekly', days, time: patch.time }, nowT);
        } else {
          patch.everyMinutes = Math.max(1, Math.min(10080, parseInt(q('#cr-every').value, 10) || 60));
          patch.nextRunAt = nowT + patch.everyMinutes * 60000;
        }
        if (edit) Object.assign(task, patch);
        else S.cronTasks.push(Object.assign({ id: uid(), createdAt: nowT, enabled: true, lastRunAt: 0, lastStatus: '', lastChatId: '' }, patch));
        save(); closeModal(); renderSettings('cron');
        toast(edit ? T('تسک ذخیره شد', 'Task saved') : T('تسک ساخته شد', 'Task created'));
      };
    });
  }

  async function runCronTask(task, manual) {
    if (!task || CRON_RUNNING.has(task.id)) return;
    ensureCron();
    CRON_RUNNING.add(task.id);
    const chat = {
      id: uid(), title: '⏰ ' + (task.name || T('تسک زمان‌بندی‌شده', 'Scheduled task')), pinned: false, projectId: task.projectId || null, priv: false,
      createdAt: now(), msgs: [], provider: task.model || S.settings.defaultProvider || S.mode, workspace: task.workspace || '', cronTaskId: task.id,
    };
    S.chats.push(chat);
    const hist = { id: uid(), taskId: task.id, taskName: task.name || '', at: now(), status: 'running', chatId: chat.id, error: '' };
    S.cronHistory.push(hist);
    if (S.cronHistory.length > 100) S.cronHistory = S.cronHistory.slice(-100);
    task.lastRunAt = now(); task.lastStatus = 'running'; task.lastChatId = chat.id;
    save();
    const onCron = () => document.body.dataset.page === 'settings' && document.querySelector('.zz-set-nav button.on')?.dataset.setTab === 'cron';
    if (onCron()) renderSettings('cron');
    let ok = false, err = '';
    try {
      if (typeof window.sendChat === 'function') await window.sendChat(task.prompt || '', [], { chatId: chat.id, background: true });
      const c = S.chats.find(x => x.id === chat.id);
      const last = c && [...(c.msgs || [])].reverse().find(m => m.role === 'grok' || m.role === 'assistant');
      ok = !!(last && !last.failed && !/^⚠️/.test(String(last.text || '')));
      if (!ok) err = (last && String(last.text || '').slice(0, 200)) || T('پاسخی دریافت نشد', 'No reply');
    } catch (e) { err = e.message || String(e); }
    CRON_RUNNING.delete(task.id);
    hist.status = ok ? 'done' : 'error'; hist.error = err;
    task.lastStatus = ok ? 'done' : 'error';
    if (task.type === 'once') { task.enabled = false; task.nextRunAt = 0; }
    else task.nextRunAt = computeNext(task, Date.now());
    save();
    const preview = ok ? T('تسک با موفقیت اجرا شد', 'Task finished') : (T('خطا: ', 'Error: ') + err.slice(0, 100));
    if (task.notify !== false && S.settings.notifyWin !== false) {
      try { if (window.zzNotify) window.zzNotify('Zuzo — ' + (task.name || T('تسک زمان‌بندی‌شده', 'Scheduled task')), preview, ok ? 'reply' : 'error'); } catch (e) {}
    }
    if (onCron()) renderSettings('cron');
    if (document.body.dataset.page === 'chat' && S.activeChatId === chat.id) renderChat();
    renderTabs();
    if (manual) toast(preview);
  }
  async function tickCron() {
    if (!S) return;
    ensureCron();
    const nowT = Date.now();
    let changed = false;
    for (const task of S.cronTasks) {
      if (task.enabled === false) continue;
      if (!task.nextRunAt) { task.nextRunAt = computeNext(task, nowT); changed = true; }
      if (task.nextRunAt && task.nextRunAt <= nowT && !CRON_RUNNING.has(task.id)) {
        if (task.type === 'once' || nowT - task.nextRunAt < 6 * 3600000) runCronTask(task, false);
        else { task.nextRunAt = computeNext(task, nowT); changed = true; }
      }
    }
    if (changed) save();
  }

  /* ============================================================
     VISION / SCREEN ASK
  ============================================================ */
  const VIS = { image: '', name: '', busy: false };
  function visionProvider() {
    const id = S.vision && S.vision.providerId;
    const p = id ? getProvider(id) : null;
    if (p && p.baseUrl) return p;
    const all = (S.providers || []).filter(x => x && x.baseUrl);
    const dp = S.settings.defaultProvider || S.mode;
    const d = getProvider(dp);
    if (d && d.baseUrl && modelCaps(d).vision) return d;
    const auto = all.find(x => modelCaps(x).vision);
    if (auto) return auto;
    if (d && d.baseUrl) return d;
    return all[0] || null;
  }
  function renderVisionPage() {
    const root = $('#vision-root'); if (!root) return;
    const p = visionProvider();
    const conv = (S.vision && S.vision.conv) || [];
    root.innerHTML = `
      <div class="zz-vs-head">
        <div><h2>${T('تحلیل تصویر و صفحه', 'Image & screen analysis')}</h2><p class="zz-vs-sub">${T('اسکرین‌شات صفحه یا هر عکسی را بفرست و از مدل بینایی بپرس؛ الگوگرفته از OpenBot Screen Ask', 'Send a screenshot or any image and ask the vision model; inspired by OpenBot Screen Ask')}</p></div>
        <div class="sp"></div>
        <button type="button" class="btn ghost zz-vs-model-btn" id="vs-model-btn">${IC.brain}<span id="vs-model-name">${esc(p ? (p.name + (p.model ? ' · ' + p.model : '')) : T('انتخاب مدل', 'Choose model'))}</span><svg class="ic" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
      </div>
      <div class="zz-vs-grid">
        <div class="zz-vs-card">
          <div class="zz-vs-card-hd"><b>${T('تصویر', 'Image')}</b><div class="zz-vs-acts"><button type="button" class="btn primary" id="vs-capture">${IC.eye}<span>${T('گرفتن اسکرین‌شات صفحه', 'Capture screen')}</span></button><button type="button" class="btn ghost" id="vs-pick">${IC.upload}<span>${T('انتخاب تصویر', 'Choose image')}</span></button>${VIS.image ? `<button type="button" class="btn ghost" id="vs-clear">${IC.x}</button>` : ''}</div></div>
          <div class="zz-vs-preview" id="vs-preview">${VIS.image ? `<img src="${esc(VIS.image)}" alt="">` : `<div class="zz-vs-empty">${IC.eye}<span>${T('هنوز تصویری انتخاب نشده. اسکرین‌شات بگیر یا عکس انتخاب کن.', 'No image yet. Capture the screen or choose an image.')}</span></div>`}</div>
        </div>
        <div class="zz-vs-card">
          <div class="zz-vs-card-hd"><b>${T('گفتگو', 'Conversation')}</b>${conv.length ? `<button type="button" class="zz-link" id="vs-clear-conv">${T('پاک کردن', 'Clear')}</button>` : ''}</div>
          <div class="zz-vs-conv" id="vs-conv">${conv.length ? conv.map(l => `<div class="zz-vs-line ${l.role}"><div class="zz-vs-line-h">${l.role === 'user' ? T('تو', 'You') : T('مدل', 'Model')}</div><div class="zz-vs-line-t" dir="auto">${esc(l.text)}</div></div>`).join('') : `<div class="zz-vs-empty">${IC.chat}<span>${T('سوال خودت را درباره تصویر بنویس.', 'Write your question about the image.')}</span></div>`}</div>
          <form class="zz-vs-form" id="vs-form" autocomplete="off">
            <textarea class="txt" id="vs-q" rows="2" dir="auto" placeholder="${T('سوال خود را درباره تصویر بنویس...', 'Ask a question about the image...')}"></textarea>
            <button type="button" class="ib-btn" id="vs-mic" title="دیکته"><svg class="ic" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
            <button type="submit" class="btn primary" id="vs-send" ${VIS.busy ? 'disabled' : ''}>${VIS.busy ? T('در حال تحلیل…', 'Analyzing…') : T('تحلیل کن', 'Analyze')}</button>
          </form>
        </div>
      </div>`;
    bindVision();
  }
  function bindVision() {
    const root = $('#vision-root'); if (!root) return;
    const mb = $('#vs-model-btn', root); if (mb) mb.onclick = e => { e.stopPropagation(); openModelPicker({ anchor: e.currentTarget, mode: 'vision' }); };
    const cap = $('#vs-capture', root);
    if (cap) cap.onclick = async () => {
      if (!HASZ || !Z.captureScreen) { toast(T('گرفتن اسکرین‌شات فقط در نسخه دسکتاپ فعال است', 'Screen capture is only available in the desktop app')); return; }
      cap.disabled = true;
      try {
        const r = await Z.captureScreen();
        if (r && r.ok && r.dataUrl) { VIS.image = r.dataUrl; VIS.name = r.name || 'screen'; renderVisionPage(); toast(T('اسکرین‌شات گرفته شد', 'Screen captured')); }
        else toast(T('خطا: ', 'Error: ') + ((r && r.error) || T('گرفتن اسکرین‌شات ممکن نشد', 'Could not capture the screen')));
      } catch (e) { toast(T('خطا: ', 'Error: ') + (e.message || String(e))); }
      cap.disabled = false;
    };
    const pick = $('#vs-pick', root);
    if (pick) pick.onclick = async () => {
      if (!HASZ) { toast(T('فقط در نسخه دسکتاپ', 'Desktop app only')); return; }
      const paths = await Z.pickFiles(); if (!paths || !paths[0]) return;
      const r = await Z.readAttachment(paths[0]);
      if (r && r.ok && r.isImage && r.dataUrl) { VIS.image = r.dataUrl; VIS.name = r.name || 'image'; renderVisionPage(); }
      else toast(T('فایل تصویری انتخاب کن', 'Choose an image file'));
    };
    const clr = $('#vs-clear', root); if (clr) clr.onclick = () => { VIS.image = ''; VIS.name = ''; renderVisionPage(); };
    const cc = $('#vs-clear-conv', root); if (cc) cc.onclick = () => { S.vision = Object.assign({ providerId: '', conv: [] }, S.vision || {}, { conv: [] }); save(); renderVisionPage(); };
    const vm = $('#vs-mic', root); if (vm) vm.onclick = () => { if (window.zzDictateTo) window.zzDictateTo('#vs-q', 'vision'); };
    const form = $('#vs-form', root);
    if (form) form.onsubmit = e => { e.preventDefault(); sendVision(); };
    const q = $('#vs-q', root);
    if (q) q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendVision(); } });
    const conv = $('#vs-conv', root); if (conv) conv.scrollTop = conv.scrollHeight;
  }
  async function sendVision() {
    if (VIS.busy) return;
    const inp = $('#vs-q'); const q = (inp && inp.value || '').trim();
    if (!VIS.image) { toast(T('اول یک تصویر انتخاب یا اسکرین‌شات بگیر', 'Choose an image or capture the screen first')); return; }
    if (!q) { toast(T('سوال خود را بنویس', 'Write your question')); return; }
    const p = visionProvider();
    if (!p) { toast(T('اول یک پروایدر یا مدل بینایی انتخاب کن', 'Select a provider or vision model first')); go('settings'); renderSettings('chat'); return; }
    VIS.busy = true;
    S.vision = Object.assign({ providerId: '', conv: [] }, S.vision || {});
    S.vision.conv.push({ role: 'user', text: q, at: now() });
    save(); renderVisionPage();
    const history = S.vision.conv.slice(-9, -1).map(l => ({ role: l.role === 'user' ? 'user' : 'assistant', content: l.text }));
    const messages = [
      { role: 'system', content: 'You are a vision assistant inside Zuzo. Analyze the provided image or screenshot carefully and answer in the user’s language. Be specific and concise. If the user writes Persian, answer in Persian.' },
      ...history,
      { role: 'user', content: [{ type: 'text', text: q }, { type: 'image_url', image_url: { url: VIS.image } }] },
    ];
    let answer = '', err = '';
    try {
      const r = await Z.providerChatOnce(p, messages, { maxTokens: 1400 });
      if (r && r.ok) answer = String(r.text || '').trim();
      else err = (r && r.error) || T('پاسخی دریافت نشد', 'No reply');
    } catch (e) { err = e.message || String(e); }
    VIS.busy = false;
    if (answer) S.vision.conv.push({ role: 'assistant', text: answer, at: now() });
    else S.vision.conv.push({ role: 'assistant', text: '⚠️ ' + T('خطا: ', 'Error: ') + err, at: now() });
    if (S.vision.conv.length > 40) S.vision.conv = S.vision.conv.slice(-40);
    save(); renderVisionPage();
    const convEl = $('#vs-conv'); if (convEl) convEl.scrollTop = convEl.scrollHeight;
  }

  /* ============================================================
     MOTION SETTINGS
  ============================================================ */
  function applyMotion() {
    const mo = Object.assign({ icons: true, menus: true, startup: true, thinking: true, blur: true }, (S && S.motion) || {});
    const h = document.documentElement;
    h.dataset.motionIcons = mo.icons === false ? '0' : '1';
    h.dataset.motionMenus = mo.menus === false ? '0' : '1';
    h.dataset.motionStartup = mo.startup === false ? '0' : '1';
    h.dataset.motionThinking = mo.thinking === false ? '0' : '1';
    h.dataset.motionBlur = mo.blur === false ? '0' : '1';
  }
  window.__zzApplyMotion = applyMotion;
  function bindMotion(body) {
    $$('[data-motion-toggle]', body).forEach(r => r.onclick = () => {
      const k = r.dataset.motionToggle;
      S.motion = Object.assign({ icons: true, menus: true, startup: true, thinking: true, blur: true }, S.motion || {});
      S.motion[k] = !(S.motion[k] !== false);
      save(); applyMotion(); renderSettings('appearance');
    });
  }

  /* ============================================================
     SIDEBAR SCROLL FADES
  ============================================================ */
  function updateFade(el) {
    if (!el) return;
    const top = el.scrollTop > 2;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 2;
    el.dataset.fade = top && bottom ? 'both' : top ? 'top' : bottom ? 'bottom' : '';
  }
  function initScrollFades() {
    const sb = $('#sidebar'); if (!sb || sb.__zzFadeBound) return;
    sb.__zzFadeBound = true;
    sb.addEventListener('scroll', e => {
      const el = e.target;
      if (el && el.classList && (el.classList.contains('zz-sb-body') || el.classList.contains('zz-sb-acc'))) updateFade(el);
    }, true);
    const refresh = () => { $$('.zz-sb-body, .zz-sb-acc', sb).forEach(updateFade); };
    try {
      const obs = new MutationObserver(() => requestAnimationFrame(refresh));
      obs.observe(sb, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    } catch (e) {}
    refresh();
    window.__zzRefreshScrollFades = refresh;
  }

  /* ============================================================
     SETTINGS: PROVIDER MODEL LISTS + HOOKS
  ============================================================ */
  function renderProviderModelList(box, mode) {
    if (!box) return;
    const provs = (S.providers || []).filter(p => p && p.baseUrl);
    if (!provs.length) { box.innerHTML = `<div class="zz-hint">${T('هنوز پروایدری ثبت نشده. از بخش «چت و مدل‌ها» یک پروایدر اضافه کن.', 'No providers yet. Add one in Chat & models.')}</div>`; return; }
    box.innerHTML = `<div class="zz-prov-pick-list">` + provs.map(p => {
      const active = mode === 'live' ? (S.settings.liveProviderId === p.id) : (mode === 'mouse' ? (S.mouse && S.mouse.endpoint === p.baseUrl && S.mouse.model === p.model && S.mouse.kind === 'openai-compat') : false);
      return `<button type="button" class="zz-prov-pick${active ? ' on' : ''}" data-prov-pick="${esc(p.id)}" data-prov-mode="${mode}">
        <span class="zz-prov-pick-ic">${IC.plug}</span>
        <span class="zz-prov-pick-t"><b>${esc(p.name)}</b><small dir="ltr">${esc(p.model || p.baseUrl)}</small></span>
        ${active ? `<span class="zz-mp-chk">${IC.check}</span>` : `<span class="zz-prov-pick-go">${T('انتخاب', 'Use')}</span>`}
      </button>`;
    }).join('') + `</div>`;
    $$('[data-prov-pick]', box).forEach(b => b.onclick = () => {
      const p = getProvider(b.dataset.provPick); if (!p) return;
      if (mode === 'live') {
        const lp = ensureLiveProvider({ id: p.id, name: p.name, model: p.model, baseUrl: p.baseUrl, apiKey: p.apiKey, raw: p });
        S.settings.liveProviderId = lp.id; save();
        if (document.body.dataset.page === 'live' && window.ZZ_FEATURES) window.ZZ_FEATURES.renderLivePage();
        renderSettings('live');
        toast(T('مدل Live انتخاب شد', 'Live model selected'));
      } else if (mode === 'mouse') {
        if (window.ZZ_MOUSE && window.ZZ_MOUSE.saveConfig) window.ZZ_MOUSE.saveConfig({ endpoint: p.baseUrl, kind: 'openai-compat', providerName: p.name, model: p.model, apiKey: p.apiKey || '' });
        if (window.ZZ_MOUSE && window.ZZ_MOUSE.enterMouse) window.ZZ_MOUSE.enterMouse();
        renderSettings('mouse');
        toast(T('مدل Mouse انتخاب شد', 'Mouse model selected'));
      }
    });
  }

  const origAfterSettings = window.__zzAfterSettings;
  window.__zzAfterSettings = function (section, body) {
    if (typeof origAfterSettings === 'function') origAfterSettings.apply(this, arguments);
    try {
      if (section === 'cron') bindCron(body);
      if (section === 'live') renderProviderModelList($('#zz-live-prov-models', body), 'live');
      if (section === 'mouse') renderProviderModelList($('#zz-mouse-prov-models', body), 'mouse');
      if (section === 'appearance') bindMotion(body);
    } catch (e) { console.error('next settings hook', e); }
  };

  /* ============================================================
     WRAPPERS + BOOT
  ============================================================ */
  function wrapFn(name, after) {
    const orig = window[name];
    if (typeof orig !== 'function' || orig.__zzNextWrapped) return;
    const wrapped = function () {
      const r = orig.apply(this, arguments);
      try { after && after.apply(this, arguments); } catch (e) {}
      return r;
    };
    wrapped.__zzNextWrapped = true;
    window[name] = wrapped;
  }
  function wrapAll() {
    wrapFn('renderChat', renderTabs);
    wrapFn('renderSidebar', renderTabs);
    wrapFn('openChat', renderTabs);
    wrapFn('newChat', renderTabs);
    wrapFn('sendChat', renderTabs);
    const origTopRuns = window.__zzTopRuns;
    if (typeof origTopRuns === 'function' && !origTopRuns.__zzNextWrapped) {
      const w = function () { const r = origTopRuns.apply(this, arguments); try { renderTabs(); } catch (e) {} return r; };
      w.__zzNextWrapped = true; window.__zzTopRuns = w;
    }
    const origGo = window.go;
    if (typeof origGo === 'function' && !origGo.__zzNextWrapped) {
      const w = function (page) {
        const r = origGo.apply(this, arguments);
        try { if (page === 'vision') renderVisionPage(); renderTabs(); } catch (e) {}
        return r;
      };
      w.__zzNextWrapped = true; window.go = w;
    }
  }

  async function start() {
    try { if (window.__bootDone) await window.__bootDone; } catch (e) {}
    try {
      ensureTabs(); ensureCron();
      applyMotion();
      initScrollFades();
      wrapAll();
      renderTabs();
      const nv = $('#nav-vision'); if (nv) nv.onclick = () => go('vision');
      if (document.body.dataset.page === 'vision') renderVisionPage();
      const app = $('#app'); if (app) app.classList.add('zz-ready');
      setTimeout(() => { try { tickCron(); } catch (e) {} }, 3500);
      setInterval(() => { try { tickCron(); } catch (e) {} }, 15000);
    } catch (e) { console.error('next init error', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
  else setTimeout(start, 0);

  window.ZZ_NEXT = { openModelPicker, renderTabs, closeTab, cronHTML, runCronTask, tickCron, renderVisionPage, applyMotion, detectLocal, localModels, providerModels, modelLabel };
})();
