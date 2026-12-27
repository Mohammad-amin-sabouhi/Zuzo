/* Zuzo — upgrade layer: richer topbar, projects workspace, sidebar polish.
   Loaded after mouse.js so it can wrap the final navigation chain. */
(function () {
  'use strict';
  const Z = window.zuzo || null;
  const HASZ = !!Z;

  function isEn() { return !!(S && S.settings && S.settings.lang === 'English'); }
  function T(fa, en) { return isEn() ? en : fa; }
  function fmtDate(ts) {
    if (!ts) return '—';
    try { return new Date(ts).toLocaleDateString(isEn() ? 'en-US' : 'fa-IR', { year: 'numeric', month: 'short', day: 'numeric' }); }
    catch (e) { return '—'; }
  }
  function fmtTime(ts) {
    if (!ts) return '';
    try { return new Date(ts).toLocaleTimeString(isEn() ? 'en-US' : 'fa-IR', { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function baseName(p) {
    const s = String(p || '').replace(/[\\/]+$/, '');
    if (!s) return '';
    const parts = s.split(/[\\/]/);
    return parts[parts.length - 1] || s;
  }
  function projectColor(p) { return /^#[0-9a-f]{6}$/i.test((p && p.color) || '') ? p.color : '#7c5cff'; }
  function projectIcon(p) { return IC[(p && p.emoji) || 'folder'] || IC.folder; }
  function projectChats(p) { return S.chats.filter(c => c.projectId === p.id && !c.priv); }
  function projectBots(p) { return (p.bots || []).map(id => S.bots.find(b => b.id === id)).filter(Boolean); }
  function projectUpdated(p) {
    let t = Number(p.updatedAt || p.createdAt || 0);
    for (const c of projectChats(p)) t = Math.max(t, Number(c.createdAt || 0));
    return t;
  }
  function touchProject(p) { p.updatedAt = Date.now(); }

  /* ============================================================
     TOPBAR
  ============================================================ */
  function topbarWorkspace() {
    const page = document.body.dataset.page || 'home';
    const chat = page === 'chat' ? currentChat() : null;
    const proj = page === 'project' ? S.projects.find(p => p.id === S.activeProjectId) : null;
    const pending = S.pendingProject ? S.projects.find(p => p.id === S.pendingProject) : null;
    return (chat && chat.workspace) || (proj && proj.workspace) || (pending && pending.workspace) || S.settings.workspace || '';
  }
  function topbarModelLabel() {
    const page = document.body.dataset.page || 'home';
    const chat = page === 'chat' ? currentChat() : null;
    const dp = (chat && chat.provider) || S.settings.defaultProvider || S.mode || 'auto';
    const m = MODES.find(x => x.id === dp);
    if (m) return m.name;
    const p = getProvider(dp);
    return p ? (p.name + (p.model ? ' · ' + p.model : '')) : 'Auto';
  }
  function updateTopbar() {
    if (!S || !document.body) return;
    const page = document.body.dataset.page || 'home';
    const chat = page === 'chat' ? currentChat() : null;
    const proj = page === 'project' ? S.projects.find(p => p.id === S.activeProjectId) : null;
    const chatTitle = $('#chat-title-btn');
    const tbPage = $('#tb-page');
    const tbTxt = $('#tb-page-txt');
    const tbIc = $('#tb-page-ic');
    if (chatTitle) {
      if (page === 'chat' && chat) { chatTitle.style.display = 'inline-flex'; chatTitle.textContent = chat.title; }
      else chatTitle.style.display = 'none';
    }
    if (tbPage && tbTxt && tbIc) {
      const titles = {
        home: [T('خانه', 'Home'), IC.grokLogo],
        live: ['Live', IC.mic],
        mouse: ['Mouse', IC.bolt],
        library: [T('کتابخانه', 'Library'), IC.lib],
        projects: [T('پروژه‌ها', 'Projects'), IC.folder],
        project: [proj ? proj.name : T('پروژه', 'Project'), proj ? projectIcon(proj) : IC.folder],
        history: [T('تاریخچه', 'History'), IC.clock],
        settings: [T('تنظیمات', 'Settings'), IC.gear],
        bots: ['Zuzo Bot', IC.bot],
      };
      const info = titles[page];
      if (page !== 'chat' && page !== 'botchat' && info) {
        tbPage.style.display = 'inline-flex';
        tbTxt.textContent = info[0];
        tbIc.innerHTML = info[1] || '';
      } else {
        tbPage.style.display = 'none';
      }
    }
    const ws = topbarWorkspace();
    const wsTxt = $('#tb-ws-txt');
    const wsBtn = $('#tb-ws');
    if (wsTxt) wsTxt.textContent = ws ? baseName(ws) : T('ورک‌اسپیس', 'Workspace');
    if (wsBtn) {
      wsBtn.classList.toggle('on', !!ws);
      wsBtn.title = ws ? (T('پوشه کاری', 'Working folder') + ': ' + ws) : T('انتخاب پوشه کاری', 'Choose working folder');
    }
    const modelTxt = $('#tb-model-txt');
    if (modelTxt) modelTxt.textContent = topbarModelLabel();
    const modelBtn = $('#tb-model');
    if (modelBtn) modelBtn.title = T('مدل', 'Model') + ': ' + topbarModelLabel();
    const themeBtn = $('#tb-theme');
    if (themeBtn) {
      themeBtn.innerHTML = S.theme === 'dark' ? IC.sun : IC.moon;
      themeBtn.title = S.theme === 'dark' ? T('حالت روشن', 'Light mode') : T('حالت تاریک', 'Dark mode');
    }
    const botBtn = $('#tb-bot');
    if (botBtn) botBtn.classList.toggle('on', page === 'bots' || page === 'botchat');
    const privBtn = $('#tb-private');
    if (privBtn) {
      privBtn.classList.toggle('on', !!S.privateMode);
      privBtn.title = S.privateMode ? T('چت خصوصی روشن است — گفتگوهای جدید ذخیره نمی‌شوند', 'Private chat is on — new chats are not saved') : T('چت خصوصی', 'Private chat');
    }
    const newBtn = $('#tb-new'); if (newBtn) newBtn.title = T('گفتگوی جدید (Ctrl+N)', 'New chat (Ctrl+N)');
    const searchBtn = $('#tb-search'); if (searchBtn) searchBtn.title = T('جستجو (Ctrl+K)', 'Search (Ctrl+K)');
    const moreBtn = $('#tb-more'); if (moreBtn) moreBtn.title = T('بیشتر', 'More');
  }

  function openWorkspaceMenu(anchor) {
    const m = $('#menu-generic');
    closeMenus();
    m.className = 'menu zz-ws-menu';
    const ws = topbarWorkspace();
    const page = document.body.dataset.page || 'home';
    const chat = page === 'chat' ? currentChat() : null;
    const projs = [...S.projects].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || projectUpdated(b) - projectUpdated(a));
    m.innerHTML = `
      <div class="zz-ws-hero">
        <span class="zz-ws-hero-ic">${IC.workspace || IC.folder}</span>
        <div class="zz-ws-hero-t"><b>${T('پوشه کاری', 'Working folder')}</b><small dir="ltr">${esc(ws || T('پیش‌فرض Zuzo', 'Zuzo default'))}</small></div>
        ${ws ? `<span class="zz-ws-badge">${T('فعال', 'Active')}</span>` : ''}
      </div>
      <div class="zz-ws-actions">
        <button type="button" class="zz-ws-act" data-ws-act="pick"><span class="zz-ws-act-ic">${IC.folder}</span><span><b>${T('انتخاب پوشه', 'Choose folder')}</b><small>${T('تغییر پوشه کاری', 'Change working folder')}</small></span></button>
        ${ws ? `<button type="button" class="zz-ws-act" data-ws-act="open"><span class="zz-ws-act-ic">${IC.upload}</span><span><b>${T('باز کردن در Explorer', 'Open in Explorer')}</b><small>${T('نمایش پوشه در ویندوز', 'Show folder in Windows')}</small></span></button>` : ''}
        ${chat && chat.workspace ? `<button type="button" class="zz-ws-act" data-ws-act="reset"><span class="zz-ws-act-ic">${IC.refresh}</span><span><b>${T('پوشه پیش‌فرض', 'Default folder')}</b><small>${T('برگشت به پیش‌فرض', 'Use default')}</small></span></button>` : ''}
      </div>
      <div class="zz-ws-sec-hd"><span>${T('پروژه‌ها', 'Projects')}</span><button type="button" class="zz-link" data-ws-act="allproj">${T('همه', 'All')}</button></div>
      <div class="zz-ws-projs">
        ${projs.length ? projs.slice(0, 8).map(p => `<button type="button" class="zz-ws-proj" data-ws-proj="${esc(p.id)}"><span class="zz-ws-proj-ic" style="background:${projectColor(p)}22;color:${projectColor(p)}">${projectIcon(p)}</span><span class="zz-ws-proj-t"><b>${esc(p.name)}</b><small dir="ltr">${esc(p.workspace || T('بدون پوشه', 'No folder'))}</small></span><span class="zz-ws-proj-n">${projectChats(p).length}</span></button>`).join('') : `<div class="zz-ws-empty">${T('هنوز پروژه‌ای نیست', 'No projects yet')}</div>`}
      </div>
      <div class="zz-ws-foot"><button type="button" class="zz-ws-new" data-ws-act="newproj">${IC.plus}<span>${T('پروژه جدید', 'New project')}</span></button></div>`;
    showMenu(m, anchor, { align: 'left' });
    $$('[data-ws-act]', m).forEach(b => b.onclick = async () => {
      const act = b.dataset.wsAct;
      if (act === 'pick') {
        closeMenus();
        if (typeof window.zzChoosePromptFolder === 'function') await window.zzChoosePromptFolder();
        else if (HASZ) {
          const f = await Z.pickFolder(T('انتخاب پوشه کاری', 'Choose working folder'));
          if (f) { S.settings.workspace = f; save(); toast(T('پوشه کاری ذخیره شد', 'Working folder saved')); }
        }
        updateTopbar();
      } else if (act === 'open') {
        closeMenus();
        if (HASZ && ws) Z.openPath(ws);
      } else if (act === 'reset') {
        closeMenus();
        if (chat) chat.workspace = '';
        save(); renderChatBanner && renderChatBanner(); updateTopbar();
        toast(T('به پوشه پیش‌فرض برگشت', 'Switched to the default folder'));
      } else if (act === 'newproj') {
        closeMenus(); newProjectModal();
      } else if (act === 'allproj') {
        closeMenus(); go('projects'); renderProjectsPage();
      }
    });
    $$('[data-ws-proj]', m).forEach(b => b.onclick = () => { closeMenus(); openProject(b.dataset.wsProj); });
  }

  function openMoreMenu(anchor) {
    const m = $('#menu-generic');
    closeMenus();
    m.className = 'menu zz-more-menu';
    const item = (act, icon, label, hint) => `<button type="button" class="zz-ct-item" data-more="${act}"><span class="zz-ct-ii">${icon}</span><span class="zz-more-l">${label}</span>${hint ? `<span class="zz-more-h">${hint}</span>` : ''}</button>`;
    m.innerHTML = `
      <div class="zz-more-hd"><span class="zz-more-hd-ic">${IC.gear}</span><div><b>Zuzo</b><small>${T('منو و میان‌برها', 'Menu & shortcuts')}</small></div></div>
      <div class="zz-pm-hd">${T('رفتن به', 'Go to')}</div>
      <div class="zz-more-grid">
        ${item('home', IC.chat, T('خانه', 'Home'))}
        ${item('projects', IC.folder, T('پروژه‌ها', 'Projects'))}
        ${item('library', IC.lib, T('کتابخانه', 'Library'))}
        ${item('history', IC.clock, T('تاریخچه', 'History'))}
        ${item('live', IC.mic, 'Live')}
        ${item('mouse', IC.bolt, 'Mouse')}
        ${item('bots', IC.bot, 'Zuzo Bot')}
        ${item('settings', IC.gear, T('تنظیمات', 'Settings'))}
      </div>
      <div class="zz-ct-sep"></div>
      <div class="zz-pm-hd">${T('ابزارها', 'Tools')}</div>
      ${item('newchat', IC.plus, T('گفتگوی جدید', 'New chat'), 'Ctrl+N')}
      ${item('newproj', IC.folder, T('پروژه جدید', 'New project'))}
      ${item('search', IC.search, T('جستجو', 'Search'), 'Ctrl+K')}
      ${item('terminal', IC.tools, T('باز کردن ترمینال', 'Open terminal'))}
      ${item('workspace', IC.folder, T('پوشه کاری', 'Working folder'))}
      ${item('model', IC.brain, T('انتخاب مدل', 'Choose model'))}
      <div class="zz-ct-sep"></div>
      <div class="zz-pm-hd">${T('تنظیمات سریع', 'Quick settings')}</div>
      ${item('profile', IC.users, T('پروفایل من', 'My profile'))}
      ${item('appearance', IC.sun, T('ظاهر و تم', 'Appearance & theme'))}
      ${item('live-settings', IC.mic, T('Live و صدا', 'Live & voice'))}
      ${item('hardware', IC.bolt, T('سخت‌افزار و مدل لوکال', 'Hardware & local models'))}
      ${item('shortcuts', IC.key, T('میانبرهای صفحه‌کلید', 'Keyboard shortcuts'))}
      ${item('about', IC.info || IC.priv, T('درباره Zuzo', 'About Zuzo'))}`;
    showMenu(m, anchor, { align: 'left' });
    $$('[data-more]', m).forEach(b => b.onclick = () => {
      const act = b.dataset.more;
      closeMenus();
      if (act === 'home') go('home');
      else if (act === 'projects') { go('projects'); renderProjectsPage(); }
      else if (act === 'settings') { go('settings'); renderSettings('general'); }
      else if (act === 'library') { go('library'); renderLibrary(); }
      else if (act === 'history') { go('history'); renderHistory(); }
      else if (act === 'live') go('live');
      else if (act === 'mouse') go('mouse');
      else if (act === 'bots') { go('bots'); renderBotsPage(); }
      else if (act === 'newchat') newChat();
      else if (act === 'newproj') newProjectModal();
      else if (act === 'search') searchModal();
      else if (act === 'terminal') { if (typeof window.zzOpenSideTerminal === 'function') window.zzOpenSideTerminal(); else if (HASZ && Z.openTerminal) Z.openTerminal(topbarWorkspace() || ''); }
      else if (act === 'workspace') { const a = $('#tb-ws'); if (a) openWorkspaceMenu(a); }
      else if (act === 'model') { const a = $('#tb-model'); if (a && typeof window.openModelMenu === 'function') window.openModelMenu(a); }
      else if (act === 'profile') { go('settings'); renderSettings('profile'); }
      else if (act === 'appearance') { go('settings'); renderSettings('appearance'); }
      else if (act === 'live-settings') { go('settings'); renderSettings('live'); }
      else if (act === 'hardware') { go('settings'); renderSettings('hardware'); }
      else if (act === 'shortcuts') { go('settings'); renderSettings('shortcuts'); }
      else if (act === 'about') { go('settings'); renderSettings('about'); }
    });
  }

  function bindTopbar() {
    const on = (sel, fn) => { const el = $(sel); if (el) el.onclick = fn; };
    on('#tb-new', () => newChat());
    on('#tb-search', () => searchModal());
    on('#tb-theme', () => setTheme(S.theme === 'dark' ? 'light' : 'dark'));
    on('#tb-model', e => { e.stopPropagation(); if (typeof window.openModelMenu === 'function') window.openModelMenu(e.currentTarget); });
    on('#tb-ws', e => { e.stopPropagation(); openWorkspaceMenu(e.currentTarget); });
    on('#tb-more', e => { e.stopPropagation(); openMoreMenu(e.currentTarget); });
    on('#tb-bot', () => { go('bots'); renderBotsPage(); });
    on('#tb-private', () => setPrivate(!S.privateMode));
    on('#tb-panel', () => { if (typeof window.toggleSidePanel === 'function') window.toggleSidePanel(); });
  }

  /* ============================================================
     PROJECTS
  ============================================================ */
  function startProjectChat(p) {
    if (!p) return;
    S.pendingProject = p.id; S.activeChatId = null; save();
    renderSidebar(); go('home');
    toast(T('گفتگوی جدید در «' + p.name + '»', 'New chat in “' + p.name + '”'));
    setTimeout(() => { const inp = $('#home-input'); if (inp) inp.focus(); }, 60);
  }
  window.zzStartProjectChat = startProjectChat;

  function projectMenu(anchor, proj) {
    const m = $('#menu-generic');
    closeMenus();
    m.className = 'menu zz-proj-menu';
    const item = (act, icon, label, danger) => `<button type="button" class="zz-ct-item ${danger ? 'danger' : ''}" data-pact="${act}"><span class="zz-ct-ii">${icon}</span><span>${label}</span></button>`;
    m.innerHTML = `
      <div class="zz-ct-hd"><span class="zz-ct-ic" style="background:${projectColor(proj)}26;color:${projectColor(proj)}">${projectIcon(proj)}</span><div class="zz-ct-t"><div class="zz-ct-title">${esc(proj.name)}</div><div class="zz-ct-sub">${projectChats(proj).length} ${T('گفتگو', 'chats')} · ${projectBots(proj).length} Bot</div></div></div>
      <div class="zz-ct-sep"></div>
      ${item('open', IC.folder, T('باز کردن پروژه', 'Open project'))}
      ${item('newchat', IC.plus, T('گفتگوی جدید در پروژه', 'New chat in project'))}
      ${item('edit', IC.pencil, T('ویرایش پروژه', 'Edit project'))}
      ${item('pin', IC.pin, proj.pinned ? T('برداشتن سنجاق', 'Unpin') : T('سنجاق کردن', 'Pin'))}
      ${proj.workspace ? item('folder', IC.upload, T('باز کردن پوشه', 'Open folder')) : ''}
      ${item('dup', IC.copy, T('تکثیر پروژه', 'Duplicate project'))}
      <div class="zz-ct-sep"></div>
      ${item('del', IC.trash, T('حذف پروژه', 'Delete project'), true)}`;
    showMenu(m, anchor, { align: 'left' });
    $$('[data-pact]', m).forEach(b => b.onclick = () => {
      const act = b.dataset.pact;
      closeMenus();
      if (act === 'open') openProject(proj.id);
      else if (act === 'newchat') startProjectChat(proj);
      else if (act === 'edit') newProjectModal(proj);
      else if (act === 'pin') { proj.pinned = !proj.pinned; touchProject(proj); save(); renderSidebar(); renderProjectsPage(); if (S.activeProjectId === proj.id && document.body.dataset.page === 'project') renderProjectPage(); toast(proj.pinned ? T('سنجاق شد', 'Pinned') : T('سنجاق برداشته شد', 'Unpinned')); }
      else if (act === 'folder') { if (HASZ) Z.openPath(proj.workspace); }
      else if (act === 'dup') {
        const copy = JSON.parse(JSON.stringify(proj));
        copy.id = uid(); copy.name = proj.name + T(' (کپی)', ' (copy)'); copy.pinned = false; copy.createdAt = now(); copy.updatedAt = now();
        copy.bots = (proj.bots || []).slice();
        S.projects.push(copy);
        copy.bots.forEach(bid => { const b = S.bots.find(x => x.id === bid); if (b) { b.projects = b.projects || []; if (!b.projects.includes(copy.id)) b.projects.push(copy.id); } });
        save(); renderSidebar(); renderProjectsPage(); toast(T('پروژه تکثیر شد', 'Project duplicated'));
      } else if (act === 'del') {
        confirmModal(T('حذف پروژه؟', 'Delete project?'), `«${esc(proj.name)}» ${T('حذف می‌شود. گفتگوهای داخل آن در تاریخچه باقی می‌مانند.', 'will be deleted. Its chats stay in history.')}`, T('حذف', 'Delete'), () => {
          deleteProject(proj.id);
          if (S.activeProjectId === proj.id) { S.activeProjectId = null; go('projects'); }
          save(); renderSidebar(); renderProjectsPage(); toast(T('پروژه حذف شد', 'Project deleted'));
        });
      }
    });
  }
  window.projectMenu = projectMenu;

  function projectCardHTML(p) {
    const color = projectColor(p);
    const chats = projectChats(p);
    const bots = projectBots(p);
    const ws = p.workspace || '';
    return `<article class="zz-proj-card${p.pinned ? ' pinned' : ''}" data-proj="${esc(p.id)}" style="--pc:${color}">
      <div class="zz-proj-glow"></div>
      <div class="zz-proj-top">
        <div class="zz-proj-ic" style="background:${color}26;color:${color}">${projectIcon(p)}</div>
        <div class="zz-proj-ttl">
          <h3 dir="auto">${esc(p.name)}</h3>
          <div class="zz-proj-sub">${ws ? `<code dir="ltr">${esc(ws)}</code>` : `<span>${T('بدون پوشه کاری', 'No working folder')}</span>`}</div>
        </div>
        <button type="button" class="zz-proj-pin${p.pinned ? ' on' : ''}" data-ppin="${esc(p.id)}" title="${p.pinned ? T('برداشتن سنجاق', 'Unpin') : T('سنجاق کردن', 'Pin')}">${IC.pin}</button>
        <button type="button" class="zz-proj-more" data-pmenu="${esc(p.id)}" title="${T('گزینه‌ها', 'Options')}">${IC.dots}</button>
      </div>
      <p class="zz-proj-desc" dir="auto">${esc(p.desc || T('بدون توضیح — برای این پروژه یک توضیح کوتاه بنویس.', 'No description — add a short one for this project.'))}</p>
      <div class="zz-proj-chips">
        <span class="zz-pchip">${IC.chat} ${chats.length} ${T('گفتگو', 'chats')}</span>
        <span class="zz-pchip">${IC.users} ${bots.length} Bot</span>
        ${p.instructions ? `<span class="zz-pchip zz-pchip-accent">${IC.brain} ${T('دستورالعمل', 'Instructions')}</span>` : ''}
        ${ws ? `<span class="zz-pchip zz-pchip-ok">${IC.folder} ${T('ورک‌اسپیس', 'Workspace')}</span>` : ''}
      </div>
      <div class="zz-proj-foot">
        <span class="zz-proj-time">${IC.clock} ${fmtDate(projectUpdated(p))}</span>
        <div class="zz-proj-actions">
          <button type="button" class="zz-proj-act primary" data-pnewchat="${esc(p.id)}">${IC.plus} ${T('گفتگو', 'Chat')}</button>
          <button type="button" class="zz-proj-act" data-popen="${esc(p.id)}">${T('باز کردن', 'Open')} ${IC.chevR}</button>
        </div>
      </div>
    </article>`;
  }

  function renderProjectsPage() {
    const grid = $('#proj-grid');
    if (!grid) return;
    const search = $('#proj-search');
    const sort = $('#proj-sort');
    if (search && search.value !== (S.projSearch || '')) search.value = S.projSearch || '';
    if (sort && sort.value !== (S.projSort || 'recent')) sort.value = S.projSort || 'recent';
    if (search) search.oninput = () => { S.projSearch = search.value; renderProjectsPage(); };
    if (sort) sort.onchange = () => { S.projSort = sort.value; save(); renderProjectsPage(); };
    const q = String(S.projSearch || '').trim().toLowerCase();
    const all = S.projects || [];
    const totalChats = all.reduce((n, p) => n + projectChats(p).length, 0);
    const totalBots = all.reduce((n, p) => n + projectBots(p).length, 0);
    const totalWs = all.filter(p => p.workspace).length;
    const setTxt = (id, v) => { const el = $(id); if (el) el.textContent = String(v); };
    setTxt('#proj-stat-total', all.length); setTxt('#proj-stat-chats', totalChats); setTxt('#proj-stat-bots', totalBots); setTxt('#proj-stat-ws', totalWs);
    let list = all.filter(p => {
      if (!q) return true;
      return [p.name, p.desc, p.instructions, p.workspace].some(v => String(v || '').toLowerCase().includes(q));
    });
    const sortMode = S.projSort || 'recent';
    list.sort((a, b) => {
      const pin = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pin) return pin;
      if (sortMode === 'name') return String(a.name || '').localeCompare(String(b.name || ''), isEn() ? 'en' : 'fa');
      if (sortMode === 'chats') return projectChats(b).length - projectChats(a).length;
      return projectUpdated(b) - projectUpdated(a);
    });
    if (!all.length) {
      grid.innerHTML = `<div class="zz-proj-empty">
        <div class="zz-proj-empty-ic">${IC.folder}</div>
        <div class="t">${T('هنوز پروژه‌ای نساخته‌ای', 'No projects yet')}</div>
        <div class="d">${T('پروژه‌ها گفتگوها، فایل‌ها، Botها و دستورالعمل‌های مرتبط را یک‌جا و منظم نگه می‌دارند.', 'Projects keep related chats, files, Bots and instructions together.')}</div>
        <button type="button" class="btn primary" id="proj-empty-new">${IC.plus} ${T('ساخت اولین پروژه', 'Create your first project')}</button>
      </div>`;
      const b = $('#proj-empty-new'); if (b) b.onclick = () => newProjectModal();
      return;
    }
    if (!list.length) {
      grid.innerHTML = `<div class="zz-proj-empty"><div class="zz-proj-empty-ic">${IC.search}</div><div class="t">${T('پروژه‌ای پیدا نشد', 'No project found')}</div><div class="d">${T('عبارت جستجو را تغییر بده.', 'Try a different search.')}</div></div>`;
      return;
    }
    grid.innerHTML = list.map(projectCardHTML).join('');
    $$('[data-proj]', grid).forEach(el => el.onclick = e => {
      if (e.target.closest('button')) return;
      openProject(el.dataset.proj);
    });
    $$('[data-ppin]', grid).forEach(b => b.onclick = e => {
      e.stopPropagation();
      const p = S.projects.find(x => x.id === b.dataset.ppin); if (!p) return;
      p.pinned = !p.pinned; touchProject(p); save(); renderSidebar(); renderProjectsPage();
      toast(p.pinned ? T('سنجاق شد', 'Pinned') : T('سنجاق برداشته شد', 'Unpinned'));
    });
    $$('[data-pmenu]', grid).forEach(b => b.onclick = e => {
      e.stopPropagation();
      const p = S.projects.find(x => x.id === b.dataset.pmenu); if (p) projectMenu(b, p);
    });
    $$('[data-pnewchat]', grid).forEach(b => b.onclick = e => {
      e.stopPropagation();
      const p = S.projects.find(x => x.id === b.dataset.pnewchat); if (p) startProjectChat(p);
    });
    $$('[data-popen]', grid).forEach(b => b.onclick = e => { e.stopPropagation(); openProject(b.dataset.popen); });
  }
  window.renderProjectsPage = renderProjectsPage;

  function newProjectModal(editProj) {
    const edit = !!editProj;
    const d = Object.assign({ name: '', desc: '', color: '#7c5cff', emoji: 'folder', workspace: '', instructions: '', bots: [] }, edit ? JSON.parse(JSON.stringify(editProj)) : {});
    const colors = ['#7c5cff', '#2dd4bf', '#f472b6', '#fb923c', '#60a5fa', '#34d399', '#f87171', '#facc15', '#a78bfa', '#22d3ee'];
    const emojis = ['folder', 'globe', 'bolt', 'brain', 'tools', 'file', 'video', 'star', 'bot', 'lib', 'key', 'shield', 'mic', 'clock', 'plug', 'search'];
    const templates = [
      { id: 'blank', name: T('خالی', 'Blank'), emoji: 'folder', color: '#7c5cff', desc: '', instructions: '' },
      { id: 'web', name: T('برنامه وب', 'Web app'), emoji: 'globe', color: '#60a5fa', desc: T('ساخت و بهبود یک برنامه وب', 'Build and improve a web app'), instructions: T('قبل از تغییر کد، ساختار پروژه را بررسی کن. تغییرات را کوچک و قابل بازبینی نگه دار و بعد از هر تغییر خروجی را تست کن.', 'Inspect the project structure before changing code. Keep changes small and reviewable and test after each change.') },
      { id: 'bot', name: T('ربات و ایجنت', 'Bot & agent'), emoji: 'bot', color: '#f472b6', desc: T('ساخت ربات یا ایجنت هوش مصنوعی', 'Build an AI bot or agent'), instructions: T('روی تجربه کاربری، پایداری و مدیریت خطا تمرکز کن. هر قابلیت جدید را با تست ساده بررسی کن.', 'Focus on UX, reliability and error handling. Verify each new feature with a simple test.') },
      { id: 'research', name: T('تحقیق و محتوا', 'Research & content'), emoji: 'brain', color: '#34d399', desc: T('جمع‌آوری، تحلیل و تولید محتوا', 'Research, analyze and write content'), instructions: T('منابع را بررسی کن، خلاصه‌های دقیق و ساختارمند بنویس و ادعاهای بدون منبع را مشخص کن.', 'Check sources, write accurate structured summaries and flag unsupported claims.') },
    ];
    const selBots = new Set(d.bots || []);
    openModal(`
      <div class="m-hd"><h3>${edit ? T('ویرایش پروژه', 'Edit project') : T('پروژه جدید', 'New project')}</h3><button class="sb-icon" id="np-x" style="width:30px;height:30px">${IC.x}</button></div>
      <div class="m-bd zz-pd-modal">
        ${!edit ? `<label class="fld">${T('شروع سریع با قالب', 'Quick start template')}</label>
        <div class="zz-pd-tpls">${templates.map(tp => `<button type="button" class="zz-pd-tpl" data-tpl="${tp.id}"><span class="zz-pd-tpl-ic" style="background:${tp.color}26;color:${tp.color}">${IC[tp.emoji] || IC.folder}</span><span>${esc(tp.name)}</span></button>`).join('')}</div>` : ''}
        <label class="fld">${T('نام پروژه', 'Project name')}</label>
        <input class="inp" id="np-name" dir="auto" placeholder="${T('مثلاً موسیقی هوش مصنوعی من', 'e.g. My AI music project')}" value="${esc(d.name)}" maxlength="60">
        <label class="fld">${T('توضیحات', 'Description')}</label>
        <textarea class="inp" id="np-desc" dir="auto" placeholder="${T('این پروژه درباره چیست؟', 'What is this project about?')}" rows="2">${esc(d.desc)}</textarea>
        <label class="fld">${T('آیکون', 'Icon')}</label>
        <div class="shape-row zz-pd-icons" id="np-emojis">${emojis.map(s => `<button type="button" class="shape${s === d.emoji ? ' sel' : ''}" data-e="${s}" style="border-radius:12px">${IC[s] || IC.folder}</button>`).join('')}</div>
        <label class="fld">${T('رنگ', 'Color')}</label>
        <div class="color-row" id="np-colors">${colors.map(c => `<button type="button" class="swatch${String(c).toLowerCase() === String(d.color).toLowerCase() ? ' sel' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}</div>
        <label class="fld">${T('پوشه کاری پروژه', 'Project working folder')}</label>
        <div class="zz-pd-ws-row">
          <input class="inp mono-inp" id="np-ws" dir="ltr" readonly value="${esc(d.workspace || '')}" placeholder="${T('پوشه پیش‌فرض Zuzo', 'Zuzo default folder')}">
          <button type="button" class="btn" id="np-ws-pick">${IC.folder}<span>${T('انتخاب', 'Choose')}</span></button>
          <button type="button" class="btn ghost" id="np-ws-clear" title="${T('حذف پوشه', 'Clear folder')}">${IC.x}</button>
        </div>
        <label class="fld">${T('دستورالعمل پروژه (اختیاری)', 'Project instructions (optional)')}</label>
        <textarea class="inp" id="np-ins" dir="auto" rows="3" placeholder="${T('قواعد و نکاتی که ایجنت در گفتگوهای این پروژه باید رعایت کند...', 'Rules and notes the agent should follow in this project’s chats...')}">${esc(d.instructions || '')}</textarea>
        <label class="fld">${T('افزودن Zuzo Bot به پروژه (اختیاری)', 'Add Zuzo Bots to the project (optional)')}</label>
        <div class="zz-pd-botpick">
          ${S.bots.map(b => `<button type="button" class="mem-pill${selBots.has(b.id) ? ' on' : ''}" data-addb="${esc(b.id)}">${face(b.color, 22)}<span class="mp-n">${esc(b.name)}</span><span class="mp-x">${selBots.has(b.id) ? IC.check : IC.plus}</span></button>`).join('') || `<span class="zz-hint">${T('هنوز Botی نساخته‌ای', 'No Bots yet')}</span>`}
        </div>
      </div>
      <div class="m-ft"><button class="btn ghost" id="np-cancel">${T('انصراف', 'Cancel')}</button><button class="btn primary" id="np-ok">${edit ? T('ذخیره', 'Save') : T('ساخت پروژه', 'Create project')}</button></div>`, m => {
      let emoji = d.emoji || 'folder', color = d.color || '#7c5cff';
      const pickIcon = ic => { emoji = ic; $$('.shape', m).forEach(x => x.classList.toggle('sel', x.dataset.e === ic)); };
      const pickColor = c => { color = c; $$('.swatch', m).forEach(x => x.classList.toggle('sel', x.dataset.c === c)); };
      $$('.shape', m).forEach(s => s.onclick = () => pickIcon(s.dataset.e));
      $$('.swatch', m).forEach(s => s.onclick = () => pickColor(s.dataset.c));
      $$('.mem-pill[data-addb]', m).forEach(b => b.onclick = () => {
        const id = b.dataset.addb;
        if (selBots.has(id)) selBots.delete(id); else selBots.add(id);
        b.classList.toggle('on', selBots.has(id));
        const x = b.querySelector('.mp-x'); if (x) x.innerHTML = selBots.has(id) ? IC.check : IC.plus;
      });
      $$('[data-tpl]', m).forEach(b => b.onclick = () => {
        const tp = templates.find(x => x.id === b.dataset.tpl); if (!tp) return;
        $$('[data-tpl]', m).forEach(x => x.classList.toggle('sel', x === b));
        if (tp.id !== 'blank') {
          const nameInp = $('#np-name', m), descInp = $('#np-desc', m), insInp = $('#np-ins', m);
          if (nameInp && !nameInp.value.trim()) nameInp.value = tp.name;
          if (descInp) descInp.value = tp.desc;
          if (insInp) insInp.value = tp.instructions;
          pickIcon(tp.emoji); pickColor(tp.color);
        }
      });
      $('#np-x', m).onclick = closeModal;
      $('#np-cancel', m).onclick = closeModal;
      const wsInp = $('#np-ws', m);
      $('#np-ws-pick', m).onclick = async () => {
        if (!HASZ) { toast(T('فقط در نسخه دسکتاپ', 'Desktop app only')); return; }
        const f = await Z.pickFolder(T('انتخاب پوشه کاری پروژه', 'Choose the project working folder'));
        if (f) wsInp.value = f;
      };
      $('#np-ws-clear', m).onclick = () => { wsInp.value = ''; };
      const nameInp = $('#np-name', m); if (nameInp) setTimeout(() => nameInp.focus(), 50);
      $('#np-ok', m).onclick = () => {
        const name = $('#np-name', m).value.trim();
        if (!name) { $('#np-name', m).focus(); toast(T('نام پروژه را وارد کن', 'Enter a project name')); return; }
        const patch = {
          name, desc: $('#np-desc', m).value.trim(), color, emoji,
          workspace: wsInp.value.trim(), instructions: $('#np-ins', m).value.trim(),
        };
        let proj;
        if (edit) {
          proj = editProj;
          Object.assign(proj, patch, { updatedAt: now() });
          const prev = new Set(proj.bots || []);
          proj.bots = [...selBots];
          S.bots.forEach(b => {
            const had = prev.has(b.id), has = selBots.has(b.id);
            if (had && !has) b.projects = (b.projects || []).filter(id => id !== proj.id);
            if (!had && has) { b.projects = b.projects || []; if (!b.projects.includes(proj.id)) b.projects.push(proj.id); }
          });
        } else {
          proj = Object.assign({ id: uid(), bots: [...selBots], pinned: false, createdAt: now(), updatedAt: now() }, patch);
          S.projects.push(proj);
          selBots.forEach(bid => { const b = S.bots.find(x => x.id === bid); if (b) { b.projects = b.projects || []; if (!b.projects.includes(proj.id)) b.projects.push(proj.id); } });
        }
        save(); closeModal(); renderSidebar(); renderProjectsPage();
        if (edit) {
          if (S.activeProjectId === proj.id && document.body.dataset.page === 'project') renderProjectPage();
          toast(T('پروژه ذخیره شد', 'Project saved'));
        } else {
          openProject(proj.id);
          toast(T('پروژه ساخته شد', 'Project created'));
        }
      };
    });
  }
  window.newProjectModal = newProjectModal;

  function editProjectInstructions(p) {
    openModal(`
      <div class="m-hd"><h3>${T('دستورالعمل پروژه', 'Project instructions')}</h3><button class="sb-icon" id="pi-x" style="width:30px;height:30px">${IC.x}</button></div>
      <div class="m-bd">
        <p style="margin-bottom:8px">${T('این متن به دستور سیستمی ایجنت در همه گفتگوهای این پروژه اضافه می‌شود.', 'This text is added to the agent system prompt in every chat of this project.')}</p>
        <textarea class="zz-area" id="pi-inp" dir="auto" style="min-height:180px" placeholder="${T('مثلاً: همیشه فارسی جواب بده و قبل از تغییر فایل توضیح بده', 'e.g. Always answer in Persian and explain before changing files')}">${esc(p.instructions || '')}</textarea>
      </div>
      <div class="m-ft"><button class="btn ghost" id="pi-cancel">${T('انصراف', 'Cancel')}</button><button class="btn primary" id="pi-save">${T('ذخیره', 'Save')}</button></div>`, m => {
      $('#pi-x', m).onclick = closeModal; $('#pi-cancel', m).onclick = closeModal;
      $('#pi-save', m).onclick = () => {
        p.instructions = $('#pi-inp', m).value.trim(); touchProject(p); save(); closeModal(); renderProjectPage(); toast(T('دستورالعمل ذخیره شد', 'Instructions saved'));
      };
    });
  }

  async function loadProjectFiles(p, force) {
    const box = $('#zz-pd-files'); if (!box) return;
    const count = $('#zz-pd-filecount');
    if (!p.workspace) {
      box.innerHTML = `<div class="zz-pd-empty">${IC.folder}<span>${T('برای این پروژه پوشه کاری انتخاب نشده است.', 'No working folder is set for this project.')}</span><button type="button" class="zz-link" id="zz-pd-pick-ws">${T('انتخاب پوشه', 'Choose folder')}</button></div>`;
      const b = $('#zz-pd-pick-ws'); if (b) b.onclick = () => pickProjectWorkspace(p);
      if (count) count.textContent = '—';
      return;
    }
    if (!HASZ) { box.innerHTML = `<div class="zz-pd-empty">${T('فقط در نسخه دسکتاپ', 'Desktop app only')}</div>`; return; }
    box.innerHTML = `<div class="zz-pd-empty">${T('در حال بارگذاری…', 'Loading…')}</div>`;
    let r;
    try { r = await Z.listDir(p.workspace, '', 2); } catch (e) { r = { ok: false, error: e.message || String(e) }; }
    if (!r || !r.ok) {
      box.innerHTML = `<div class="zz-pd-empty">${IC.folder}<span>${esc((r && r.error) || T('خواندن پوشه ممکن نشد', 'Could not read the folder'))}</span></div>`;
      if (count) count.textContent = '—';
      return;
    }
    const entries = (r.entries || []).slice(0, 80);
    if (count) count.textContent = String((r.entries || []).length);
    if (!entries.length) { box.innerHTML = `<div class="zz-pd-empty">${IC.folder}<span>${T('این پوشه خالی است.', 'This folder is empty.')}</span></div>`; return; }
    box.innerHTML = `<div class="zz-pd-filelist">` + entries.map(e => `<button type="button" class="zz-pd-file${e.dir ? ' dir' : ''}" data-pf="${esc(e.path)}" data-pdir="${e.dir ? 1 : 0}" style="padding-inline-start:${8 + e.depth * 14}px">${e.dir ? IC.folder : IC.file}<span class="zz-pd-file-nm" dir="auto">${esc(e.name)}</span>${e.dir ? '' : `<span class="zz-pd-file-sz">${fmtSize(e.size)}</span>`}</button>`).join('') + `</div>`;
    $$('[data-pf]', box).forEach(el => el.onclick = () => {
      const rel = el.dataset.pf;
      if (el.dataset.pdir === '1') {
        if (HASZ) Z.openPath(String(p.workspace).replace(/[\\/]+$/, '') + '/' + rel);
        return;
      }
      if (typeof window.zzOpenSideFile === 'function') window.zzOpenSideFile(rel, p.workspace);
      else if (HASZ) Z.openPath(String(p.workspace).replace(/[\\/]+$/, '') + '/' + rel);
    });
  }
  function fmtSize(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }
  async function pickProjectWorkspace(p) {
    if (!HASZ) { toast(T('فقط در نسخه دسکتاپ', 'Desktop app only')); return; }
    const f = await Z.pickFolder(T('انتخاب پوشه کاری پروژه', 'Choose the project working folder'));
    if (!f) return;
    p.workspace = f; touchProject(p); save(); renderProjectPage(); renderProjectsPage(); toast(T('ورک‌اسپیس پروژه ذخیره شد', 'Project workspace saved'));
  }

  function renderProjectPage() {
    const p = S.projects.find(x => x.id === S.activeProjectId);
    const body = $('#pd-body');
    if (!body) return;
    if (!p) { const t = $('#pd-title'); if (t) t.textContent = ''; body.innerHTML = ''; return; }
    const color = projectColor(p);
    const chats = projectChats(p).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const members = projectBots(p);
    const title = $('#pd-title');
    if (title) title.innerHTML = `<span class="proj-ic" style="background:${color}26;width:34px;height:34px;font-size:15px;color:${color}">${projectIcon(p)}</span> <span dir="auto">${esc(p.name)}</span>`;
    body.innerHTML = `
      <div class="zz-pd-hero" style="--pc:${color}">
        <div class="zz-pd-hero-glow"></div>
        <div class="zz-pd-hero-main">
          <div class="zz-pd-ic" style="background:${color}26;color:${color}">${projectIcon(p)}</div>
          <div class="zz-pd-info">
            <div class="zz-pd-desc" dir="auto">${esc(p.desc || T('بدون توضیح — از دکمه ویرایش برای اضافه کردن توضیح استفاده کن.', 'No description — use Edit to add one.'))}</div>
            <div class="zz-pd-meta">
              <span class="zz-pd-chip">${IC.clock} ${T('ساخته‌شده', 'Created')} ${fmtDate(p.createdAt)}</span>
              <span class="zz-pd-chip">${IC.folder} <code dir="ltr">${esc(p.workspace || T('پوشه پیش‌فرض', 'Default folder'))}</code></span>
              ${p.pinned ? `<span class="zz-pd-chip zz-pd-chip-accent">${IC.pin} ${T('سنجاق‌شده', 'Pinned')}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="zz-pd-hero-actions">
          <button type="button" class="btn primary" id="zz-pd-newchat">${IC.plus} ${T('گفتگوی جدید', 'New chat')}</button>
          <button type="button" class="btn" id="zz-pd-addbot">${IC.plus} ${T('افزودن Bot', 'Add Bot')}</button>
          <button type="button" class="btn" id="zz-pd-edit">${IC.pencil} ${T('ویرایش', 'Edit')}</button>
          <button type="button" class="btn" id="zz-pd-folder">${IC.folder} ${T('باز کردن پوشه', 'Open folder')}</button>
          <button type="button" class="btn ghost" id="zz-pd-pin">${IC.pin} ${p.pinned ? T('برداشتن سنجاق', 'Unpin') : T('سنجاق', 'Pin')}</button>
        </div>
      </div>
      <div class="zz-pd-stats">
        <div class="zz-pd-stat"><b>${chats.length}</b><span>${T('گفتگو', 'Chats')}</span></div>
        <div class="zz-pd-stat"><b>${members.length}</b><span>Zuzo Bot</span></div>
        <div class="zz-pd-stat"><b id="zz-pd-filecount">—</b><span>${T('فایل', 'Files')}</span></div>
        <div class="zz-pd-stat"><b>${p.instructions ? T('فعال', 'Set') : T('خالی', 'Empty')}</b><span>${T('دستورالعمل', 'Instructions')}</span></div>
      </div>
      <div class="zz-pd-grid">
        <div class="zz-pd-col">
          <section class="zz-pd-card">
            <div class="zz-pd-card-hd"><h3>${IC.bot} ${T('گفتگوهای پروژه', 'Project chats')}</h3><span class="zz-pd-count">${chats.length}</span></div>
            <div class="zz-pd-chats">
              ${chats.length ? chats.map(c => `<div class="zz-pd-chat" data-openchat="${esc(c.id)}">
                <div class="zz-pd-chat-ic">${IC.grokLogo}</div>
                <div class="zz-pd-chat-inf"><div class="zz-pd-chat-n" dir="auto">${c.pinned ? `<span class="tic sm">${IC.pin}</span> ` : ''}${esc(c.title)}</div><div class="zz-pd-chat-m">${fmtDate(c.createdAt)} · ${(c.msgs || []).length} ${T('پیام', 'messages')}</div></div>
                <button type="button" class="zz-pd-chat-x" data-rmchat="${esc(c.id)}" title="${T('خروج از پروژه', 'Remove from project')}">${IC.x}</button>
              </div>`).join('') : `<div class="zz-pd-empty">${IC.bot}<span>${T('هنوز گفتگویی در این پروژه نیست. با «گفتگوی جدید» شروع کن.', 'No chats in this project yet. Start with “New chat”.')}</span></div>`}
            </div>
          </section>
          <section class="zz-pd-card">
            <div class="zz-pd-card-hd"><h3>${IC.folder} ${T('فایل‌های ورک‌اسپیس', 'Workspace files')}</h3><button type="button" class="zz-pd-mini" id="zz-pd-files-refresh" title="${T('به‌روزرسانی', 'Refresh')}">${IC.refresh}</button></div>
            <div id="zz-pd-files" class="zz-pd-files"><div class="zz-pd-empty">${T('در حال بارگذاری…', 'Loading…')}</div></div>
          </section>
        </div>
        <div class="zz-pd-col">
          <section class="zz-pd-card">
            <div class="zz-pd-card-hd"><h3>${IC.users} ${T('عضوهای Zuzo Bot', 'Zuzo Bot members')}</h3><button type="button" class="zz-pd-mini" id="zz-pd-addbot" title="${T('افزودن Bot', 'Add Bot')}">${IC.plus}</button></div>
            <div class="mem-grid">
              ${members.map(b => `<span class="mem-pill" data-openbot="${esc(b.id)}">${face(b.color, 26)}<span class="mp-n">${esc(b.name)}</span><span class="mp-x" data-rmbot="${esc(b.id)}" title="${T('حذف از پروژه', 'Remove from project')}">${IC.x}</span></span>`).join('')}
              <button type="button" class="mem-add" id="pd-add2">${IC.plus}<span>${T('افزودن Bot', 'Add Bot')}</span></button>
            </div>
            ${members.length ? `<p class="zz-pd-note">${T('این Botها محتوای پروژه را می‌بینند و در گفتگوی اتاق مشترک پروژه شرکت می‌کنند.', 'These Bots see the project content and join the shared project room.')}</p>` : ''}
          </section>
          <section class="zz-pd-card">
            <div class="zz-pd-card-hd"><h3>${IC.brain} ${T('دستورالعمل پروژه', 'Project instructions')}</h3><button type="button" class="zz-pd-mini" id="zz-pd-edit-ins" title="${T('ویرایش', 'Edit')}">${IC.pencil}</button></div>
            <div class="zz-pd-ins" dir="auto">${p.instructions ? esc(p.instructions) : `<span class="zz-pd-empty">${T('هنوز دستورالعمل نداری. قواعد و نکات مهم پروژه را اینجا بنویس تا ایجنت در گفتگوها رعایت کند.', 'No instructions yet. Write the project rules here so the agent follows them in chats.')}</span>`}</div>
          </section>
          <div class="zz-proj-ws zz-pd-ws">
            <div class="inf"><div class="n">${IC.folder} ${T('ورک‌اسپیس پروژه', 'Project workspace')}</div><div class="p">${esc(p.workspace || T('پوشه پیش‌فرض Zuzo', 'Zuzo default folder'))}</div></div>
            <button type="button" class="btn primary" id="zz-proj-ws-pick">${IC.folder}<span>${p.workspace ? T('تغییر پوشه', 'Change folder') : T('انتخاب پوشه', 'Choose folder')}</span></button>
            ${p.workspace ? `<button type="button" class="btn ghost" id="zz-proj-ws-clear">${T('حذف', 'Clear')}</button>` : ''}
          </div>
          <section class="zz-pd-card">
            <div class="zz-pd-card-hd"><h3>${IC.users} ${T('اتاق گفتگوی پروژه', 'Project room')}</h3></div>
            <p class="zz-pd-note">${T('یک اتاق مشترک از همه Botهای عضو بساز تا با هم در این پروژه صحبت کنند.', 'Create a shared room from all member Bots so they can work together in this project.')}</p>
            <button type="button" class="btn primary" id="pd-room">${IC.users} ${T('ساخت اتاق از عضوها', 'Create room from members')}</button>
          </section>
        </div>
      </div>`;
    const q = sel => $(sel, body);
    const newChatB = q('#zz-pd-newchat'); if (newChatB) newChatB.onclick = () => startProjectChat(p);
    const addBotHero = q('#zz-pd-addbot'); if (addBotHero) addBotHero.onclick = () => projectBotsModal(p);
    const editB = q('#zz-pd-edit'); if (editB) editB.onclick = () => newProjectModal(p);
    const folderB = q('#zz-pd-folder'); if (folderB) folderB.onclick = () => { if (p.workspace && HASZ) Z.openPath(p.workspace); else pickProjectWorkspace(p); };
    const pinB = q('#zz-pd-pin'); if (pinB) pinB.onclick = () => { p.pinned = !p.pinned; touchProject(p); save(); renderSidebar(); renderProjectPage(); renderProjectsPage(); toast(p.pinned ? T('سنجاق شد', 'Pinned') : T('سنجاق برداشته شد', 'Unpinned')); };
    const insB = q('#zz-pd-edit-ins'); if (insB) insB.onclick = () => editProjectInstructions(p);
    const addBotB = q('#zz-pd-addbot'); if (addBotB) addBotB.onclick = () => projectBotsModal(p);
    const addBot2 = q('#pd-add2'); if (addBot2) addBot2.onclick = () => projectBotsModal(p);
    const filesRefresh = q('#zz-pd-files-refresh'); if (filesRefresh) filesRefresh.onclick = () => loadProjectFiles(p, true);
    const wsPick = q('#zz-proj-ws-pick'); if (wsPick) wsPick.onclick = () => pickProjectWorkspace(p);
    const wsClear = q('#zz-proj-ws-clear'); if (wsClear) wsClear.onclick = () => { p.workspace = ''; touchProject(p); save(); renderProjectPage(); renderProjectsPage(); toast(T('به پوشه پیش‌فرض برگشت', 'Switched to the default folder')); };
    const roomB = q('#pd-room'); if (roomB) roomB.onclick = () => {
      if (!(p.bots || []).length) { toast(T('اول یک Bot به پروژه اضافه کن', 'Add a Bot to the project first')); return; }
      let room = S.rooms.find(r => r.projectId === p.id);
      if (!room) { room = { id: uid(), name: T('اتاق ', 'Room ') + p.name, bots: [...p.bots], msgs: [], projectId: p.id, createdAt: now() }; S.rooms.push(room); save(); toast(T('اتاق پروژه ساخته شد', 'Project room created')); }
      openRoom(room.id);
    };
    $$('[data-openchat]', body).forEach(el => el.onclick = e => { if (e.target.closest('[data-rmchat]')) return; openChat(el.dataset.openchat); });
    $$('[data-rmchat]', body).forEach(el => el.onclick = e => {
      e.stopPropagation();
      const c = S.chats.find(x => x.id === el.dataset.rmchat); if (c) c.projectId = null;
      save(); renderProjectPage(); renderProjectsPage(); renderSidebar(); toast(T('گفتگو از پروژه خارج شد', 'Chat removed from project'));
    });
    $$('[data-openbot]', body).forEach(el => el.onclick = e => { if (e.target.closest('[data-rmbot]')) return; openBot(el.dataset.openbot); });
    $$('[data-rmbot]', body).forEach(el => el.onclick = e => {
      e.stopPropagation();
      p.bots = (p.bots || []).filter(id => id !== el.dataset.rmbot);
      const b = S.bots.find(x => x.id === el.dataset.rmbot); if (b) b.projects = (b.projects || []).filter(id => id !== p.id);
      touchProject(p); save(); renderProjectPage(); renderProjectsPage(); toast(T('Bot از پروژه حذف شد', 'Bot removed from project'));
    });
    loadProjectFiles(p);
  }
  window.renderProjectPage = renderProjectPage;

  /* ============================================================
     SIDEBAR (project pin + count polish)
  ============================================================ */
  function renderSidebar() {
    if (!S) return;
    const bl = $('#bot-list');
    if (bl) {
      bl.innerHTML = S.bots.length ? '' : `<div class="zz-sb-empty">${T('هنوز Botی ساخته نشده', 'No Bots yet')}</div>`;
      S.bots.forEach(b => {
        const row = document.createElement('div');
        row.className = 'chat-row' + (b.id === S.activeBotId && document.body.dataset.page === 'botchat' ? ' active' : '');
        row.innerHTML = `<span class="mini-ic">${face(b.color, 16)}</span><span class="nm">${esc(b.name)}</span><button class="menu-btn" data-bm="${esc(b.id)}">${IC.dots}</button>`;
        row.addEventListener('click', e => { if (e.target.closest('[data-bm]')) return; openBot(b.id); });
        row.querySelector('[data-bm]').addEventListener('click', e => { e.stopPropagation(); botMenu(e.currentTarget, b); });
        bl.appendChild(row);
      });
    }
    const rl = $('#room-list');
    if (rl) {
      rl.innerHTML = S.rooms.length ? '' : `<div class="zz-sb-empty">${T('اتاقی نیست — از اتاق گفتگوی گروهی بساز', 'No rooms yet — create a group room')}</div>`;
      S.rooms.forEach(r => {
        const row = document.createElement('div');
        row.className = 'chat-row' + (r.id === S.activeBotId && document.body.dataset.page === 'botchat' ? ' active' : '');
        row.innerHTML = `<span class="mini-ic">${IC.users}</span><span class="nm">${esc(r.name)}</span><button class="menu-btn" data-rm="${esc(r.id)}">${IC.dots}</button>`;
        row.addEventListener('click', e => { if (e.target.closest('[data-rm]')) return; openRoom(r.id); });
        row.querySelector('[data-rm]').addEventListener('click', e => { e.stopPropagation(); roomMenu(e.currentTarget, r); });
        rl.appendChild(row);
      });
    }
    const pl = $('#proj-list');
    if (pl) {
      pl.innerHTML = S.projects.length ? '' : `<div class="zz-sb-empty">${T('پروژه‌ای نیست', 'No projects yet')}</div>`;
      const projs = [...S.projects].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || projectUpdated(b) - projectUpdated(a));
      projs.forEach(p => {
        const row = document.createElement('div');
        row.className = 'chat-row zz-proj-row' + (p.id === S.activeProjectId && document.body.dataset.page === 'project' ? ' active' : '') + (p.pinned ? ' pinned' : '');
        const n = projectChats(p).length;
        row.innerHTML = `${p.pinned ? `<span class="pin-ic">${IC.pin}</span>` : ''}<span class="mini-ic" style="color:${projectColor(p)}">${projectIcon(p)}</span><span class="nm">${esc(p.name)}</span>${n ? `<span class="zz-sb-count">${n}</span>` : ''}<button class="menu-btn" data-pm="${esc(p.id)}">${IC.dots}</button>`;
        row.addEventListener('click', e => { if (e.target.closest('[data-pm]')) return; openProject(p.id); });
        row.querySelector('[data-pm]').addEventListener('click', e => { e.stopPropagation(); projectMenu(e.currentTarget, p); });
        pl.appendChild(row);
      });
    }
    const list = $('#chat-list');
    if (list) {
      const chats = S.chats.filter(c => !c.priv).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0));
      const shown = S.chatsExpanded ? chats : chats.slice(0, CHAT_PREVIEW);
      list.innerHTML = '';
      shown.forEach(c => {
        const row = document.createElement('div');
        row.className = 'chat-row' + (c.id === S.activeChatId && document.body.dataset.page === 'chat' ? ' active' : '') + (c.pinned ? ' pinned' : '');
        row.innerHTML = `${c.pinned ? `<span class="pin-ic">${IC.pin}</span>` : ''}<span class="nm" dir="auto">${esc(c.title)}</span><button class="menu-btn" data-cm="${esc(c.id)}">${IC.dots}</button>`;
        row.addEventListener('click', e => { if (e.target.closest('[data-cm]')) return; openChat(c.id); });
        row.querySelector('[data-cm]').addEventListener('click', e => { e.stopPropagation(); chatMenu(e.currentTarget, c); });
        list.appendChild(row);
      });
      const sm = $('#show-more');
      if (sm) {
        if (chats.length > CHAT_PREVIEW) { sm.style.display = 'block'; sm.textContent = S.chatsExpanded ? T('نمایش کمتر', 'Show less') : T('نمایش بیشتر', 'Show more'); }
        else sm.style.display = 'none';
      }
    }
    const fn = $('#foot-name'); if (fn) fn.textContent = S.userName || T('کاربر', 'User');
    const fa = $('#foot-av');
    if (fa) {
      if (S.userAvatar) fa.innerHTML = `<img src="${esc(S.userAvatar)}" alt="">`;
      else fa.textContent = (S.userName || 'A')[0].toUpperCase();
    }
    const openSec = (S.sidebarSection === undefined || S.sidebarSection === null) ? 'chats' : S.sidebarSection;
    $$('.zz-sb-sec').forEach(el => {
      const on = el.dataset.sbsec === openSec;
      el.classList.toggle('open', on);
      const hd = el.querySelector('.zz-sb-hd'); if (hd) hd.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
  }
  window.renderSidebar = renderSidebar;

  /* ============================================================
     WRAPPERS + INIT
  ============================================================ */
  function wrap(name, after) {
    const orig = window[name];
    if (typeof orig !== 'function' || orig.__zzUpgraded) return;
    const wrapped = function () {
      const r = orig.apply(this, arguments);
      try { after && after.apply(this, arguments); } catch (e) {}
      return r;
    };
    wrapped.__zzUpgraded = true;
    window[name] = wrapped;
  }
  wrap('go', () => updateTopbar());
  wrap('setMode', () => updateTopbar());
  wrap('setPrivate', () => updateTopbar());
  wrap('setTheme', () => updateTopbar());
  wrap('renderChat', () => updateTopbar());
  wrap('applyModelNames', () => updateTopbar());
  wrap('zzChoosePromptFolder', () => updateTopbar());
  wrap('renderSettings', () => updateTopbar());

  function bindSidebarAccordion() {
    const sb = $('#sidebar'); if (!sb || sb.__zzAccBound) return;
    sb.__zzAccBound = true;
    sb.addEventListener('click', e => {
      const hd = e.target.closest('.zz-sb-hd'); if (!hd || e.target.closest('.sec-add')) return;
      const sec = hd.closest('.zz-sb-sec'); if (!sec) return;
      const k = sec.dataset.sbsec;
      S.sidebarSection = (S.sidebarSection === k) ? '' : k;
      save();
      $$('.zz-sb-sec').forEach(el => {
        const on = el.dataset.sbsec === S.sidebarSection;
        el.classList.toggle('open', on);
        const h = el.querySelector('.zz-sb-hd'); if (h) h.setAttribute('aria-expanded', on ? 'true' : 'false');
      });
    });
  }
  async function start() {
    try { if (window.__bootDone) await window.__bootDone; } catch (e) {}
    try { bindTopbar(); bindSidebarAccordion(); renderSidebar(); updateTopbar(); } catch (e) { console.error('upgrade init error', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
  else setTimeout(start, 0);

  window.ZZ_UPGRADE = { updateTopbar, renderProjectsPage, renderProjectPage, newProjectModal, projectMenu, renderSidebar, startProjectChat };
})();
