/* Zuzo — desktop enhancements part 2: settings, providers, library, boot */
(function () {
  'use strict';
  const Z = window.zuzo || null;
  const HASZ = !!Z;

  /* ---------- callProvider via main process ---------- */
  window.callProvider = async function (provider, messages, opts) {
    if (!HASZ) throw new Error('نسخه دسکتاپ نیست');
    const r = await Z.providerChatOnce(provider, messages || [], opts || {});
    if (!r || !r.ok) throw new Error((r && r.error) || 'خطای ارتباط با پرووایدر');
    return { text: r.text, reasoning: r.reasoning };
  };

  /* ---------- provider modal ---------- */
  const PRESETS = [
    { n: 'OpenAI', url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    { n: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
    { n: 'Groq', url: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
    { n: 'DeepSeek', url: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    { n: 'Together', url: 'https://api.together.xyz/v1', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
    { n: 'Ollama (لوکال)', url: 'http://localhost:11434/v1', model: 'llama3.2', key: false },
    { n: 'LM Studio (لوکال)', url: 'http://localhost:1234/v1', model: 'local-model', key: false },
  ];
  window.providerModal = function providerModal(editP, onChange) {
    const d = Object.assign({ name: '', baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini', systemPrompt: '' }, editP ? JSON.parse(JSON.stringify(editP)) : {});
    openModal(`
      <div class="m-hd"><h3>${editP ? 'ویرایش پرووایدر' : 'پرووایدر سفارشی جدید'}</h3><button class="sb-icon" id="pv-x" style="width:30px;height:30px">${IC.x}</button></div>
      <div class="m-bd">
        <p style="margin-bottom:4px">هر سرویس سازگار با OpenAI (Chat Completions) پشتیبانی می‌شود. درخواست‌ها از خود برنامه ارسال می‌شوند.</p>
        <label class="fld">سرویس آماده</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">
          ${PRESETS.map((p, i) => `<button class="btn ghost" data-preset="${i}" style="height:28px;font-size:11.5px">${esc(p.n)}</button>`).join('')}
        </div>
        <label class="fld">نام پرووایدر</label>
        <input class="inp" id="pv-name" dir="auto" placeholder="مثلاً OpenAI شخصی" value="${esc(d.name)}">
        <label class="fld">Base URL</label>
        <input class="inp mono-inp" id="pv-url" dir="ltr" placeholder="https://api.example.com/v1" value="${esc(d.baseUrl)}">
        <label class="fld">کلید API <span style="color:var(--text-3);font-weight:400">(برای سرویس‌های لوکال لازم نیست)</span></label>
        <div class="cred-box"><input class="inp mono-inp" id="pv-key" dir="ltr" type="password" placeholder="sk-..." value="${esc(d.apiKey)}" autocomplete="off">
          <button type="button" class="eye" id="pv-eye">${IC.eye}</button></div>
        <label class="fld">نام مدل</label>
        <div class="zz-prov-row">
          <input class="inp mono-inp" id="pv-model" dir="ltr" placeholder="gpt-4o-mini" value="${esc(d.model)}" style="flex:1;min-width:160px">
          <button class="btn ghost" id="pv-models" type="button" style="height:34px">دریافت مدل‌ها</button>
        </div>
        <div class="zz-models" id="pv-models-list"></div>
        <label class="fld">دستور سیستمی (اختیاری)</label>
        <textarea class="inp" id="pv-sys" dir="auto" placeholder="مثلاً: همیشه فارسی و خلاصه جواب بده">${esc(d.systemPrompt)}</textarea>
        <div id="pv-status" class="zz-hint"></div>
      </div>
      <div class="m-ft">
        <button class="btn ghost" id="pv-test">تست اتصال</button>
        <button class="btn primary" id="pv-ok">${editP ? 'ذخیره' : 'افزودن'}</button>
      </div>`, m => {
      $('#pv-x', m).onclick = closeModal;
      $('#pv-eye', m).onclick = () => { const k = $('#pv-key', m); k.type = k.type === 'password' ? 'text' : 'password'; };
      $$('[data-preset]', m).forEach(b => b.onclick = () => {
        const p = PRESETS[+b.dataset.preset];
        $('#pv-url', m).value = p.url; $('#pv-model', m).value = p.model;
        if (!$('#pv-name', m).value) $('#pv-name', m).value = p.n;
      });
      const collect = () => ({
        name: $('#pv-name', m).value.trim() || 'پرووایدر بدون نام',
        baseUrl: $('#pv-url', m).value.trim(),
        apiKey: $('#pv-key', m).value.trim(),
        model: $('#pv-model', m).value.trim(),
        systemPrompt: $('#pv-sys', m).value.trim(),
      });
      const status = t => { $('#pv-status', m).textContent = t || ''; };
      $('#pv-models', m).onclick = async () => {
        const c = collect();
        if (!c.baseUrl) { toast('Base URL را وارد کن'); return; }
        const btn = $('#pv-models', m); btn.textContent = 'در حال دریافت…'; btn.disabled = true;
        try {
          const r = await Z.providerModels({ ...c, name: 'list' });
          if (!r || !r.ok) throw new Error((r && r.error) || 'خطا');
          const list = r.models || [];
          $('#pv-models-list', m).innerHTML = list.length
            ? list.map(id => `<button type="button" data-mid="${esc(id)}">${esc(id)}</button>`).join('')
            : '<span class="zz-hint">مدلی برنگشت؛ نام مدل را دستی وارد کن.</span>';
          $$('#pv-models-list [data-mid]', m).forEach(b => b.onclick = () => { $('#pv-model', m).value = b.dataset.mid; toast('مدل انتخاب شد'); });
          status(list.length + ' مدل پیدا شد');
        } catch (e) { status('خطا: ' + e.message); }
        btn.textContent = 'دریافت مدل‌ها'; btn.disabled = false;
      };
      $('#pv-test', m).onclick = async () => {
        const c = collect();
        if (!c.baseUrl) { toast('Base URL را وارد کن'); return; }
        const btn = $('#pv-test', m); btn.textContent = 'در حال تست…'; btn.disabled = true; status('در حال تست اتصال…');
        try {
          const r = await Z.providerTest({ ...c, name: 'test' });
          if (r && r.ok) { status('اتصال موفق بود ✓'); toast('اتصال موفق بود ✓'); }
          else { const msg = (r && r.error) || 'اتصال برقرار نشد'; status('خطا: ' + msg); toast('خطا: ' + msg); }
        } catch (e) { status('خطا: ' + e.message); toast('خطا: ' + e.message); }
        btn.textContent = 'تست اتصال'; btn.disabled = false;
      };
      $('#pv-ok', m).onclick = () => {
        const c = collect();
        if (!c.baseUrl || !c.model) { toast('Base URL و نام مدل لازم است'); return; }
        if (editP) Object.assign(editP, c);
        else { const p = Object.assign({ id: uid(), createdAt: now() }, c); S.providers.push(p); if (!S.settings.defaultProvider) S.settings.defaultProvider = p.id; }
        save(); closeModal(); applyModelNames(); onChange && onChange(); toast(editP ? 'پرووایدر ذخیره شد' : 'پرووایدر اضافه شد');
      };
    });
  };

  function mcpModal(editS, onChange) {
    const isEn = S.settings.lang === 'English';
    const L = (fa, en) => isEn ? en : fa;
    const d = Object.assign({ id: '', name: '', transport: 'http', url: '', headers: {}, command: '', args: [], env: {}, enabled: true }, editS ? JSON.parse(JSON.stringify(editS)) : {});
    const authKey = Object.keys(d.headers || {}).find(k => /^authorization$/i.test(k)) || 'Authorization';
    const authVal = (d.headers && d.headers[authKey]) || '';
    const token = String(authVal).replace(/^Bearer\s+/i, '');
    const extraHeaders = Object.entries(d.headers || {}).filter(([k]) => !/^authorization$/i.test(k)).map(([k, v]) => k + ': ' + v).join('\n');
    const envText = Object.entries(d.env || {}).map(([k, v]) => k + '=' + v).join('\n');
    const argsText = Array.isArray(d.args) ? d.args.join(' ') : '';
    openModal(
      '<div class="m-hd"><h3>' + (editS ? L('ویرایش سرور MCP', 'Edit MCP server') : L('افزودن سرور MCP', 'Add MCP server')) + '</h3><button class="sb-icon" id="mcp-x" style="width:30px;height:30px">' + IC.x + '</button></div>' +
      '<div class="m-bd">' +
        '<p style="margin-bottom:4px">' + L('سرورهای MCP ابزارهای بیرونی را با پروتکل Model Context Protocol به ایجنت وصل می‌کنند. HTTP (Streamable) و stdio پشتیبانی می‌شوند.', 'MCP servers connect external tools to the agent using the Model Context Protocol. Streamable HTTP and stdio are supported.') + '</p>' +
        '<label class="fld">' + L('نام سرور', 'Server name') + '</label>' +
        '<input class="inp" id="mcp-name" dir="auto" placeholder="' + L('مثلاً Box by Simular', 'e.g. Box by Simular') + '" value="' + esc(d.name) + '">' +
        '<label class="fld">' + L('نوع اتصال', 'Transport') + '</label>' +
        '<select class="inp" id="mcp-transport"><option value="http"' + (d.transport !== 'stdio' ? ' selected' : '') + '>HTTP (Streamable)</option><option value="stdio"' + (d.transport === 'stdio' ? ' selected' : '') + '>' + L('stdio (دستور محلی)', 'stdio (local command)') + '</option></select>' +
        '<div id="mcp-http-fields">' +
          '<label class="fld">' + L('آدرس سرور MCP', 'MCP server URL') + '</label>' +
          '<input class="inp mono-inp" id="mcp-url" dir="ltr" placeholder="https://mcp.box.simular.ai/mcp" value="' + esc(d.url) + '">' +
          '<label class="fld">' + L('توکن / کلید شخصی', 'Token / personal key') + ' <span style="color:var(--text-3);font-weight:400">' + L('(اختیاری — به‌صورت Authorization: Bearer ارسال می‌شود)', '(optional — sent as Authorization: Bearer)') + '</span></label>' +
          '<div class="cred-box"><input class="inp mono-inp" id="mcp-token" dir="ltr" type="password" placeholder="personal key" value="' + esc(token) + '" autocomplete="off"><button type="button" class="eye" id="mcp-eye">' + IC.eye + '</button></div>' +
          '<label class="fld">' + L('هدرهای اضافه', 'Extra headers') + ' <span style="color:var(--text-3);font-weight:400">' + L('(هر خط Key: Value)', '(one Key: Value per line)') + '</span></label>' +
          '<textarea class="inp mono-inp" id="mcp-headers" dir="ltr" placeholder="X-Custom: value" style="min-height:64px">' + esc(extraHeaders) + '</textarea>' +
          '<div class="zz-hint" style="margin-top:6px">' + L('برای Box by Simular کلید شخصی را از', 'For Box by Simular, create a personal key at') + ' <a href="#" id="mcp-box-link">box.simular.ai/access</a> ' + L('بساز و اینجا بگذار.', 'and paste it here.') + '</div>' +
        '</div>' +
        '<div id="mcp-stdio-fields" style="display:none">' +
          '<label class="fld">' + L('دستور اجرا', 'Command') + '</label>' +
          '<input class="inp mono-inp" id="mcp-command" dir="ltr" placeholder="npx" value="' + esc(d.command) + '">' +
          '<label class="fld">' + L('آرگومان‌ها', 'Arguments') + ' <span style="color:var(--text-3);font-weight:400">' + L('(با فاصله جدا کن)', '(space separated)') + '</span></label>' +
          '<input class="inp mono-inp" id="mcp-args" dir="ltr" placeholder="-y @modelcontextprotocol/server-filesystem C:\\path" value="' + esc(argsText) + '">' +
          '<label class="fld">' + L('متغیرهای محیطی', 'Environment variables') + ' <span style="color:var(--text-3);font-weight:400">' + L('(هر خط KEY=VALUE)', '(one KEY=VALUE per line)') + '</span></label>' +
          '<textarea class="inp mono-inp" id="mcp-env" dir="ltr" placeholder="API_KEY=..." style="min-height:64px">' + esc(envText) + '</textarea>' +
        '</div>' +
        '<div id="mcp-status" class="zz-hint"></div>' +
      '</div>' +
      '<div class="m-ft">' +
        '<button class="btn ghost" id="mcp-test">' + L('تست اتصال', 'Test connection') + '</button>' +
        '<button class="btn primary" id="mcp-ok">' + (editS ? L('ذخیره', 'Save') : L('افزودن', 'Add')) + '</button>' +
      '</div>', m => {
      const $m = s => $(s, m);
      const syncTransport = () => {
        const isStdio = $m('#mcp-transport').value === 'stdio';
        $m('#mcp-http-fields').style.display = isStdio ? 'none' : '';
        $m('#mcp-stdio-fields').style.display = isStdio ? '' : 'none';
      };
      syncTransport();
      $m('#mcp-transport').onchange = syncTransport;
      $m('#mcp-x').onclick = closeModal;
      $m('#mcp-eye').onclick = () => { const k = $m('#mcp-token'); k.type = k.type === 'password' ? 'text' : 'password'; };
      const bl = $m('#mcp-box-link'); if (bl) bl.onclick = (e) => { e.preventDefault(); if (HASZ) Z.openExternal('https://box.simular.ai/access'); };
      const parseLines = (txt, sep) => {
        const out = {};
        String(txt || '').split(/\r?\n/).forEach(line => {
          const i = line.indexOf(sep);
          if (i <= 0) return;
          const k = line.slice(0, i).trim();
          const v = line.slice(i + 1).trim();
          if (k) out[k] = v;
        });
        return out;
      };
      const collect = () => {
        const transport = $m('#mcp-transport').value === 'stdio' ? 'stdio' : 'http';
        const name = $m('#mcp-name').value.trim() || (transport === 'stdio' ? L('MCP stdio', 'MCP stdio') : L('سرور MCP', 'MCP server'));
        const out = { name, transport, enabled: d.enabled !== false };
        if (transport === 'http') {
          out.url = $m('#mcp-url').value.trim();
          const headers = parseLines($m('#mcp-headers').value, ':');
          const tok = $m('#mcp-token').value.trim();
          if (tok) headers.Authorization = /^Bearer\s+/i.test(tok) ? tok : 'Bearer ' + tok;
          out.headers = headers;
        } else {
          out.command = $m('#mcp-command').value.trim();
          const argRaw = $m('#mcp-args').value.trim();
          out.args = argRaw ? (argRaw.match(/(?:[^\s"]+|"[^"]*")+/g) || []).map(a => a.replace(/^"|"$/g, '')) : [];
          out.env = parseLines($m('#mcp-env').value, '=');
        }
        return out;
      };
      const status = t => { $m('#mcp-status').textContent = t || ''; };
      $m('#mcp-test').onclick = async () => {
        if (!HASZ) { status(L('فقط در نسخه دسکتاپ', 'Desktop app only')); return; }
        const c = collect();
        if (c.transport === 'http' && !c.url) { status(L('آدرس سرور را وارد کن', 'Enter the server URL')); return; }
        if (c.transport === 'stdio' && !c.command) { status(L('دستور اجرا را وارد کن', 'Enter the command')); return; }
        const btn = $m('#mcp-test'); btn.textContent = L('در حال تست…', 'Testing…'); btn.disabled = true; status(L('در حال اتصال به سرور MCP…', 'Connecting to MCP server…'));
        try {
          const r = await Z.mcpTest(c);
          if (r && r.ok) {
            const tools = r.tools || [];
            status(L('اتصال موفق ✓ — ', 'Connection OK ✓ — ') + tools.length + L(' ابزار: ', ' tools: ') + tools.map(t => t.name).join(', '));
            toast(L('اتصال MCP موفق بود ✓', 'MCP connection OK ✓'));
          } else {
            const msg = (r && r.error) || L('اتصال برقرار نشد', 'Connection failed');
            status(L('خطا: ', 'Error: ') + msg); toast(L('خطا: ', 'Error: ') + msg);
          }
        } catch (e) { status(L('خطا: ', 'Error: ') + (e.message || String(e))); toast(L('خطا: ', 'Error: ') + (e.message || String(e))); }
        btn.textContent = L('تست اتصال', 'Test connection'); btn.disabled = false;
      };
      $m('#mcp-ok').onclick = () => {
        const c = collect();
        if (c.transport === 'http' && !/^https?:\/\//i.test(c.url || '')) { toast(L('آدرس باید با http:// یا https:// شروع شود', 'URL must start with http:// or https://')); return; }
        if (c.transport === 'stdio' && !c.command) { toast(L('دستور اجرا لازم است', 'Command is required')); return; }
        const baseId = (editS && editS.id) || String(c.name).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || ('mcp_' + Date.now().toString(36));
        let id = baseId; let n = 2;
        while (!editS && (S.mcpServers || []).some(s => s.id === id)) { id = baseId + '-' + n++; }
        const item = Object.assign({ id }, c);
        if (editS) {
          const idx = (S.mcpServers || []).findIndex(s => s.id === editS.id);
          if (idx >= 0) S.mcpServers[idx] = item; else (S.mcpServers = S.mcpServers || []).push(item);
        } else {
          S.mcpServers = S.mcpServers || [];
          S.mcpServers.push(item);
        }
        save(); closeModal(); onChange && onChange(); toast(editS ? L('سرور MCP ذخیره شد', 'MCP server saved') : L('سرور MCP اضافه شد', 'MCP server added'));
      };
    });
  }

  /* ============================================================
     settings
  ============================================================ */
  const NAV = [
    { group: 'حساب و ظاهر' },
    { k: 'profile', label: 'پروفایل من', icon: 'user' },
    { k: 'general', label: 'عمومی', icon: 'gear' },
    { k: 'appearance', label: 'ظاهر، تم و پس‌زمینه', icon: 'sun' },
    { k: 'notifications', label: 'اعلان‌ها و صدا', icon: 'bell' },
    { group: 'چت و هوش مصنوعی' },
    { k: 'chat', label: 'چت و مدل‌ها', icon: 'chat' },
    { k: 'live', label: 'Live و صدا', icon: 'mic' },
    { k: 'mouse', label: 'Mouse و کنترل دسکتاپ', icon: 'mouse' },
    { k: 'cron', label: 'کارهای زمان‌بندی‌شده', icon: 'clock' },
    { k: 'agent', label: 'ایجنت', icon: 'bot' },
    { k: 'tools', label: 'ابزارها و ترمینال', icon: 'tools' },
    { k: 'workspace', label: 'ورک‌اسپیس', icon: 'folder' },
    { k: 'memory', label: 'حافظه', icon: 'brain' },
    { k: 'skills', label: 'اسکیل‌ها', icon: 'star' },
    { group: 'سرور و اتصال' },
    { k: 'server', label: 'سرور Zuzo', icon: 'globe' },
    { k: 'mcp', label: 'سرورهای MCP', icon: 'plug' },
    { group: 'سیستم و داده' },
    { k: 'hardware', label: 'سخت‌افزار و مدل لوکال', icon: 'hardware' },
    { k: 'data', label: 'داده و پشتیبان‌گیری', icon: 'lib' },
    { k: 'security', label: 'امنیت', icon: 'lock' },
    { k: 'projects', label: 'پروژه‌ها', icon: 'folder' },
    { k: 'plugins', label: 'پلاگین‌ها', icon: 'plug' },
    { k: 'shortcuts', label: 'میانبرهای صفحه‌کلید', icon: 'bolt' },
    { k: 'about', label: 'درباره', icon: 'info' },
  ];
  const NAV_ICON = {
    gear: IC.gear, chat: IC.bot || IC.botIcon, bot: IC.bot, tools: IC.tools, folder: IC.folder, brain: IC.brain, star: IC.star,
    lib: IC.lib, lock: IC.lock || IC.priv, bell: IC.bell || IC.clock, globe: IC.globe, clock: IC.clock, plug: IC.plug, bolt: IC.bolt, info: IC.info || IC.priv, file: IC.file, search: IC.search, sun: IC.sun, mic: IC.mic, user: IC.users, hardware: IC.bolt, mouse: IC.mouse,
  };
  const MID = { gear: IC.gear, chat: IC.bot || IC.botIcon, bot: IC.bot, tools: IC.tools, folder: IC.folder, brain: IC.brain, star: IC.star, lib: IC.lib, lock: IC.lock || IC.priv, bell: IC.bell || IC.clock, globe: IC.globe, clock: IC.clock, plug: IC.plug, bolt: IC.bolt, info: IC.info || IC.priv, file: IC.file, search: IC.search, sun: IC.sun, mic: IC.mic, user: IC.users, hardware: IC.bolt, mouse: IC.mouse };

  function row(inner) { return `<div class="zz-row">${inner}</div>`; }
  function toggleRow(k, n, d) { return `<div class="zz-row" data-toggle="${k}" style="cursor:pointer"><div class="inf"><div class="n">${n}</div><div class="d">${d}</div></div><button class="tgl ${S.settings[k] ? 'on' : ''}" aria-label="کلید"></button></div>`; }
  function motionToggle(k, n, d) { const mo = Object.assign({ icons: true, menus: true, startup: true, thinking: true, blur: true }, S.motion || {}); return `<div class="zz-row" data-motion-toggle="${k}" style="cursor:pointer"><div class="inf"><div class="n">${n}</div><div class="d">${d}</div></div><button class="tgl ${mo[k] !== false ? 'on' : ''}" aria-label="کلید"></button></div>`; }
  function toggleRowNested(get, set, n, d) { return `<div class="zz-row" data-nset="${set}" style="cursor:pointer"><div class="inf"><div class="n">${n}</div><div class="d">${d}</div></div><button class="tgl ${get() ? 'on' : ''}" aria-label="کلید"></button></div>`; }
  function card(title, desc, inner) { return `<div class="zz-card">${title ? `<div class="zz-card-hd"><div class="t">${title}</div>${desc ? `<div class="d">${desc}</div>` : ''}</div>` : ''}${inner}</div>`; }
  function soonRow(n, d) { return `<div class="zz-row soon"><div class="inf"><div class="n">${n}</div><div class="d">${d}</div></div><span class="zz-soon">به زودی</span></div>`; }

  let memoryTab = 'MEMORY.md';
  let memoryText = null;
  let mcpStatus = {};
  let mcpTools = {};

  function sectionHTML(k) {
    const a = S.settings.agent;
    if (k === 'profile') {
      const av = S.userAvatar ? `<img src="${esc(S.userAvatar)}" alt="">` : esc((S.userName || 'A')[0].toUpperCase());
      return card('پروفایل من', 'نام و عکس پروفایل تو در سایدبار، پیام‌ها و منوی حساب نمایش داده می‌شود', `
        <div class="zz-prof">
          <div class="zz-prof-av" id="zz-prof-av">${av}</div>
          <div class="zz-prof-info">
            <div class="zz-prof-name">${esc(S.userName || 'کاربر')}</div>
            <div class="zz-prof-sub">${esc(S.userBio || 'پروفایل محلی — فقط روی همین دستگاه ذخیره می‌شود')}</div>
            <div class="zz-prof-actions">
              <button type="button" class="btn primary" id="zz-prof-pick">${IC.upload}<span>انتخاب عکس</span></button>
              ${S.userAvatar ? `<button type="button" class="btn ghost" id="zz-prof-clear">حذف عکس</button>` : ''}
            </div>
          </div>
        </div>
        <div class="zz-row" style="align-items:flex-start"><div class="inf"><div class="n">آواتارهای آماده</div><div class="d">یکی از آواتارهای کاراکتری را انتخاب کن</div></div>
          <div class="zz-avatar-grid">${Array.from({ length: 4 }, (_, i) => { const p = '../assets/avatars/avatar-' + String(i + 1).padStart(2, '0') + '.jpg'; return `<button type="button" class="zz-avatar-opt${S.userAvatar === p ? ' on' : ''}" data-avatar="${p}" title="آواتار ${i + 1}"><img src="${p}" alt="آواتار ${i + 1}"></button>`; }).join('')}</div>
        </div>
        <div class="zz-row"><div class="inf"><div class="n">نام نمایشی</div><div class="d">در پیام‌ها، سایدبار و منوی حساب</div></div><input class="inp" id="zz-prof-name" value="${esc(S.userName || '')}" maxlength="40" placeholder="نام تو" style="max-width:240px"></div>
        <div class="zz-row"><div class="inf"><div class="n">بیو / عنوان</div><div class="d">یک جمله کوتاه درباره خودت (اختیاری)</div></div><input class="inp" id="zz-prof-bio" value="${esc(S.userBio || '')}" maxlength="80" placeholder="مثلاً توسعه‌دهنده" style="max-width:280px"></div>
        <div class="zz-row"><div class="inf"><div class="n">پیش‌نمایش</div><div class="d">شکل نهایی پروفایل در سایدبار</div></div><div class="zz-prof-preview"><span class="zz-prof-mini">${av}</span><span><b>${esc(S.userName || 'کاربر')}</b><small>${esc(S.userBio || '')}</small></span></div></div>
      `);
    }
    if (k === 'live') {
      const lp = (S.providers || []).find(p => p.live && p.id === S.settings.liveProviderId) || (S.providers || []).find(p => p.live) || null;
      const lang = (S.live && S.live.lang) || 'auto';
      const voice = (S.live && S.live.voice) || (lp && lp.voice) || 'alloy';
      const comp = (S.live && S.live.companion) || 'zuzo';
      const voices = Array.from(new Set([voice, 'alloy', 'ash', 'coral', 'echo', 'fable', 'onyx', 'nova', 'sage', 'shimmer', 'juniper', 'maple', 'vale', 'sol', 'spruce', 'ember', 'breeze', 'arbor', 'cove']));
      return card('Live آفلاین', 'مدل‌های TinyASR، Qwen3.5 و tiny-ava v2 را دانلود کن؛ بعد از نصب، Live کاملاً آفلاین کار می‌کند', `<div id="zz-live-offline-settings"><div class="zz-hint">در حال بارگذاری…</div></div>`)
        + card('پرووایدر Live', 'کلید و مدل مخصوص گفتگوی صوتی Live', window.liveSettingsCardHTML ? window.liveSettingsCardHTML() : '')
        + card('مدل‌های پروایدر برای Live', 'یکی از پروایدرهای ثبت‌شده را برای گفتگوی صوتی Live انتخاب کن', `<div id="zz-live-prov-models"><div class="zz-hint">در حال بارگذاری…</div></div>`)
        + card('تنظیمات گفتگوی زنده', 'این تنظیمات در صفحه Live اعمال می‌شوند', `
          <div class="zz-row"><div class="inf"><div class="n">زبان پاسخ</div><div class="d">زبان تشخیص گفتار و پاسخ Live</div></div><select class="sel" id="zz-live-lang"><option value="auto" ${lang === 'auto' ? 'selected' : ''}>خودکار</option><option value="fa" ${lang === 'fa' ? 'selected' : ''}>فارسی</option><option value="en" ${lang === 'en' ? 'selected' : ''}>English</option></select></div>
          <div class="zz-row"><div class="inf"><div class="n">صدای TTS</div><div class="d">صدای پاسخ‌های صوتی Live</div></div><select class="sel" id="zz-live-voice">${voices.map(v => `<option value="${esc(v)}" ${v === voice ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
          <div class="zz-row"><div class="inf"><div class="n">همراه Live</div><div class="d">Zuzo یا یکی از Botهای ساخته‌شده</div></div><select class="sel" id="zz-live-comp"><option value="zuzo" ${comp === 'zuzo' ? 'selected' : ''}>Zuzo</option>${(S.bots || []).map(b => `<option value="${esc(b.id)}" ${comp === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>
        `)
        + card('نام‌ها', 'نام دستیار و صداها را خودت انتخاب کن', `
          <div class="zz-row"><div class="inf"><div class="n">نام دستیار</div><div class="d">در صفحه Live و گفتگو نمایش داده می‌شود</div></div><input class="inp" id="zz-live-name" value="${esc((S.live && S.live.assistantName) || '')}" placeholder="Zuzo" maxlength="30" style="max-width:220px"></div>
          <div class="zz-row" style="align-items:flex-start"><div class="inf"><div class="n">نام صداها</div><div class="d">نام دلخواه برای هر صدا</div></div><div class="zz-live-vnames">${[['parisa','پریسا'],['mana','مانا'],['maya','مایا'],['pocket','پاکت زنانه'],['pocket_male','پاکت مردانه']].map(([k,d])=>`<label class="zz-live-vname"><span>${d}</span><input class="inp" data-live-vname="${k}" value="${esc(((S.live&&S.live.voiceNames)||{})[k]||'')}" placeholder="${d}" maxlength="24"></label>`).join('')}</div></div>
        `)
        + card('مدل لوکال برای Live', 'مدل‌های نصب‌شده روی این کامپیوتر را برای Live انتخاب کن؛ میکروفون با تشخیص گفتار مرورگر کار می‌کند', `
          <div id="zz-live-local-box"><div class="zz-hint">در حال جست‌وجوی مدل‌های لوکال…</div></div>
          <div class="zz-row" style="border-top:none"><div class="inf"><div class="d">اگر مدلی نصب نیست، از بخش «سخت‌افزار و مدل لوکال» نصبش کن.</div></div><button type="button" class="btn ghost" id="zz-live-local-scan">${IC.refresh}<span>بازرسی دوباره</span></button></div>
        `);
    }
    if (k === 'mouse') {
      const m = S.mouse || {};
      const ep = m.endpoint || 'http://127.0.0.1:11434';
      const kind = m.kind === 'openai-compat' ? 'openai-compat' : 'ollama';
      return card('مدل‌های پروایدر برای Mouse', 'مدل‌های پروایدرهای ثبت‌شده را برای کنترل دسکتاپ انتخاب کن', `<div id="zz-mouse-prov-models"><div class="zz-hint">در حال بارگذاری…</div></div>`)
        + card('مدل Mouse', 'مدل‌های نصب‌شده روی این کامپیوتر؛ یکی را انتخاب کن یا مدل جدید نصب کن', `
          <div id="zz-mouse-models"><div class="zz-hint">در حال جست‌وجوی مدل‌های محلی…</div></div>
          <div class="zz-row" style="border-top:none"><div class="inf"><div class="d">اگر مدلی نصب نیست، از بخش Ollama نصبش کن یا سرور سفارشی را تنظیم کن.</div></div><button type="button" class="btn ghost" id="zz-mouse-scan">${IC.refresh}<span>بازرسی دوباره</span></button></div>
        `)
        + card('سرور سفارشی و کلید API', 'برای سرورهای سازگار با OpenAI یا Ollama روی آدرس دیگر؛ کلید API به‌صورت امن ذخیره می‌شود', `
          <div class="zz-row" style="border-top:none"><div class="inf"><div class="n">Endpoint و نوع سرور</div><div class="d">مثلاً Ollama روی http://127.0.0.1:11434 یا یک سرویس سازگار با OpenAI</div></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              <button type="button" class="btn ghost" data-zz-mouse-preset="ollama">Ollama</button>
              <button type="button" class="btn ghost" data-zz-mouse-preset="openai">OpenAI</button>
              <button type="button" class="btn ghost" data-zz-mouse-preset="openrouter">OpenRouter</button>
            </div>
          </div>
          <div class="zz-row"><div class="inf"><div class="n">آدرس سرور</div></div><input class="inp mono-inp" id="zz-mouse-ep" dir="ltr" value="${esc(ep)}" placeholder="http://127.0.0.1:11434" style="min-width:220px;flex:1"></div>
          <div class="zz-row"><div class="inf"><div class="n">نوع سرور</div></div><select class="sel" id="zz-mouse-kind"><option value="ollama" ${kind === 'ollama' ? 'selected' : ''}>Ollama</option><option value="openai-compat" ${kind === 'openai-compat' ? 'selected' : ''}>OpenAI-compatible</option></select></div>
          <div class="zz-row"><div class="inf"><div class="n">کلید API</div><div class="d">برای سرورهای سازگار با OpenAI؛ اختیاری</div></div><div class="cred-box" style="flex:1;min-width:220px"><input class="inp mono-inp" id="zz-mouse-key" dir="ltr" type="password" value="${esc(m.apiKey || '')}" placeholder="sk-..." autocomplete="off"><button type="button" class="eye" id="zz-mouse-eye">${IC.eye}</button></div></div>
          <div class="zz-row" style="border-top:none"><div class="inf"></div><button type="button" class="btn primary" id="zz-mouse-save">ذخیره و بازرسی</button></div>
        `)
        + card('Ollama', 'نصب یا راه‌اندازی Ollama برای اجرای مدل‌های محلی', `<div id="zz-mouse-ollama-box"><div class="zz-hint">در حال بررسی Ollama…</div></div>`)
        + card('مدل‌های پیشنهادی برای Mouse', 'این مدل‌ها تصویر صفحه را می‌بینند و برای کنترل دسکتاپ مناسب‌اند', `<div id="zz-mouse-rec"><div class="zz-hint">در حال بارگذاری…</div></div>`);
    }
    if (k === 'hardware') {
      return card('سخت‌افزار سیستم', 'بررسی خودکار CPU، رم و کارت گرافیک برای پیشنهاد بهترین مدل لوکال', `
        <div id="zz-hw-body"><div class="zz-hint">در حال بررسی سخت‌افزار…</div></div>
        <div class="zz-row" style="border-top:none"><div class="inf"><div class="d">پیشنهادها بر اساس رم و کارت گرافیک انتخاب می‌شوند؛ نصب مدل‌ها از Ollama انجام می‌شود.</div></div><button type="button" class="btn ghost" id="zz-hw-refresh">${IC.refresh}<span>بررسی دوباره</span></button></div>
      `);
    }
    if (k === 'general') {
      const opts = o => `<option ${S.settings.lang === o ? 'selected' : ''}>${o}</option>`;
      return card('ظاهر و زبان', '', `
        <div class="zz-row"><div class="inf"><div class="n">ظاهر</div><div class="d">حالت روشن یا تاریک</div></div>
          <div style="display:flex;gap:6px">
            <button class="btn ${S.theme !== 'light' ? 'primary' : 'ghost'}" data-theme-set="dark">${IC.moon} تاریک</button>
            <button class="btn ${S.theme === 'light' ? 'primary' : 'ghost'}" data-theme-set="light">${IC.sun} روشن</button>
          </div></div>
        ${row(`<div class="inf"><div class="n">زبان رابط</div><div class="d">زبان منوها و پیام‌ها</div></div><select class="sel" data-set-sel="lang">${opts('فارسی')}${opts('English')}</select>`)}
        ${toggleRow('sound', 'افکت صوتی', 'پخش صدای کوتاه وقتی پاسخ آماده شد')}
        ${row(`<div class="inf"><div class="n">نام کاربر</div><div class="d">در پیام‌های تو و سایدبار نمایش داده می‌شود</div></div><input class="inp" id="zz-user-name" value="${esc(S.userName || '')}" style="max-width:200px">`)}
      `) + card('دسکتاپ', '', `
        <div class="zz-row" data-autostart style="cursor:pointer"><div class="inf"><div class="n">اجرای خودکار با ویندوز</div><div class="d">پیشرفته — فعلاً از Startup ویندوز استفاده کن</div></div><button class="tgl ${S.desktop.startup ? 'on' : ''}" aria-label="کلید"></button></div>
        ${row(`<div class="inf"><div class="n">پنجره برنامه</div><div class="d">پنجره اصلی ۱۳۲۰×۸۶۰ با تم تیره</div></div><span class="zz-badge ok">دسکتاپ</span>`)}
      `);
    }
    if (k === 'appearance') {
      const ap = S.appearance || {};
      const accents = [['#1d9bf0', 'آبی'], ['#8b5cf6', 'بنفش'], ['#10b981', 'سبز'], ['#f97316', 'نارنجی'], ['#ec4899', 'صورتی'], ['#06b6d4', 'فیروزه‌ای'], ['#eab308', 'طلایی'], ['#ef4444', 'قرمز'], ['#a855f7', 'ارغوانی'], ['#f43f5e', 'سرخابی'], ['#14b8a6', 'سبزآبی'], ['#6366f1', 'نیلی'], ['#84cc16', 'لیمویی']];
      const bgs = [['none', 'بدون پس‌زمینه'], ['aurora', 'شفق'], ['mesh', 'مه'], ['glow', 'درخشش'], ['dots', 'نقطه‌ای'], ['grid', 'شبکه'], ['waves', 'موج'], ['sunset', 'غروب'], ['ocean', 'اقیانوس'], ['forest', 'جنگل'], ['stars', 'ستاره‌ها'], ['noise', 'نویز']];
      const icons = [['default', 'پیش‌فرض'], ['accent', 'رنگی'], ['muted', 'خاکستری'], ['bold', 'ضخیم'], ['thin', 'نازک']];
      const presets = [['default', 'پیش‌فرض'], ['midnight', 'نیمه‌شب'], ['nord', 'نورد'], ['rose', 'رز'], ['emerald', 'زمرد'], ['sunset', 'غروب'], ['cyber', 'سایبر'], ['ocean', 'اقیانوس'], ['candy', 'آب‌نبات'], ['amber', 'کهربا'], ['mono', 'تک‌رنگ'], ['violet', 'بنفش']];
      const fit = String(ap.chatBgFit || 'cover');
      return card('تم‌های آماده', 'پالت رنگی کل برنامه را عوض کن؛ تم‌های آماده در حالت تاریک اعمال می‌شوند', `
        <div class="zz-row" style="align-items:flex-start"><div class="inf"><div class="n">پالت تم</div><div class="d">رنگ پس‌زمینه، سایدبار، کارت‌ها و متن‌ها</div></div>
          <div class="zz-theme-grid">${presets.map(([id, n]) => `<button type="button" class="zz-theme-opt zz-theme-${id} ${String(ap.themePreset || 'default') === id ? 'on' : ''}" data-theme-preset="${id}"><span class="zz-theme-prev"></span><span>${n}</span></button>`).join('')}</div>
        </div>
      `) + card('رنگ برنامه', 'رنگ اصلی دکمه‌ها، سوییچ‌ها و فوکوس‌ها را عوض کن', `
        <div class="zz-row" style="align-items:flex-start">
          <div class="inf"><div class="n">رنگ تم (Accent)</div><div class="d">رنگ دلخواه را انتخاب کن یا با انتخابگر رنگ هر رنگی بده</div></div>
          <div class="zz-swatches">${accents.map(([c, n]) => `<button type="button" class="zz-swatch ${String(ap.accent || '').toLowerCase() === c ? 'on' : ''}" data-acc="${c}" title="${n}" style="background:${c}"></button>`).join('')}
            <label class="zz-swatch-custom" title="رنگ دلخواه"><input type="color" id="zz-accent-custom" value="${esc(ap.accent || '#1d9bf0')}"></label>
          </div>
        </div>
      `) + card('رنگ کاراکتر', 'رنگ کاراکتر Live و Mouse را عوض کن؛ از بخش تنظیمات روی هر دو اعمال می‌شود', `
        <div class="zz-row" style="align-items:flex-start">
          <div class="inf"><div class="n">رنگ</div><div class="d">رنگ دلخواه را انتخاب کن یا با انتخابگر رنگ هر رنگی بده</div></div>
          <div class="zz-swatches">${[['#f5f2ef', 'سفید'], ['#eb4699', 'صورتی'], ['#8b5cf6', 'بنفش'], ['#3b82f6', 'آبی'], ['#14b8a6', 'فیروزه‌ای'], ['#f5b301', 'طلایی'], ['#f97316', 'نارنجی'], ['#ef4444', 'قرمز']].map(([c, n]) => `<button type="button" class="zz-swatch zz-char-swatch ${String(ap.charColor || '#f5f2ef').toLowerCase() === c ? 'on' : ''}" data-charc="${c}" title="${n}" style="background:${c}"></button>`).join('')}
            <label class="zz-swatch-custom" title="رنگ دلخواه"><input type="color" id="zz-char-custom" value="${esc(ap.charColor || '#f5f2ef')}"></label>
          </div>
        </div>
      `) + card('آیکون‌ها', 'ظاهر آیکون‌های برنامه را انتخاب کن', `
        <div class="zz-row"><div class="inf"><div class="n">استایل آیکون‌ها</div><div class="d">رنگ و ضخامت خط آیکون‌ها را تغییر می‌دهد</div></div>
          <div class="zz-seg" role="group">${icons.map(([k2, n]) => `<button type="button" class="zz-seg-b ${String(ap.iconStyle || 'default') === k2 ? 'on' : ''}" data-icon-style="${k2}">${n}</button>`).join('')}</div>
        </div>
      `) + card('پس‌زمینه‌های آماده', 'تصاویر آماده با نور و رنگ تم هماهنگ می‌شوند', `
        <div id="zz-bg-presets" class="zz-bg-presets"><div class="zz-hint">در حال بارگذاری…</div></div>
      `) + card('پس‌زمینه چت', 'پس‌زمینه مورد علاقه خودت را برای صفحه چت و خانه انتخاب کن', `
        <div class="zz-row" style="align-items:flex-start"><div class="inf"><div class="n">طرح پس‌زمینه</div><div class="d">یک طرح آماده یا تصویر دلخواه</div></div>
          <div class="zz-bgs">${bgs.map(([k2, n]) => `<button type="button" class="zz-bg-opt zz-bg-${k2} ${(!ap.chatBgImage && (ap.chatBg || 'none') === k2) ? 'on' : ''}" data-bg="${k2}"><span class="zz-bg-prev"></span><span>${n}</span></button>`).join('')}</div>
        </div>
        <div class="zz-row"><div class="inf"><div class="n">تصویر پس‌زمینه</div><div class="d">${ap.chatBgImage ? 'تصویر انتخاب شده است' : 'فایل تصویر (PNG، JPG، WebP)'}</div></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn primary" id="zz-bg-pick">${IC.upload}<span>انتخاب تصویر</span></button>${ap.chatBgImage ? '<button type="button" class="btn ghost" id="zz-bg-clear">حذف تصویر</button>' : ''}</div>
        </div>
        <div class="zz-row"><div class="inf"><div class="n">نحوه نمایش تصویر</div><div class="d">پوشش کامل، جا شدن کامل یا تکرار کاشی‌ای</div></div>
          <select class="sel" id="zz-bg-fit"><option value="cover" ${fit === 'cover' ? 'selected' : ''}>پوشش کامل (Cover)</option><option value="contain" ${fit === 'contain' ? 'selected' : ''}>جا شدن کامل (Contain)</option><option value="tile" ${fit === 'tile' ? 'selected' : ''}>تکرار کاشی‌ای (Tile)</option></select>
        </div>
        <div class="zz-row"><div class="inf"><div class="n">شفافیت پوشش</div><div class="d">لایه رابط روی پس‌زمینه چقدر مات باشد</div></div>
          <input type="range" id="zz-bg-dim" min="10" max="85" step="1" value="${Math.round((Number(ap.chatBgDim) || 0.34) * 100)}" class="zz-range">
        </div>
        <div class="zz-row"><div class="inf"><div class="n">میزان تاری (Blur)</div><div class="d">پس‌زمینه را نرم و محو می‌کند</div></div>
          <input type="range" id="zz-bg-blur" min="0" max="20" step="1" value="${Math.max(0, Math.min(20, Number(ap.chatBgBlur) || 0))}" class="zz-range">
        </div>
        <div class="zz-row" data-app-toggle="chatBgFluted" style="cursor:pointer"><div class="inf"><div class="n">افکت شیشه شیاردار (Fluted Glass)</div><div class="d">پس‌زمینه را مثل شیشه‌های شیاردار موج‌دار و مات می‌کند</div></div><button class="tgl ${ap.chatBgFluted ? 'on' : ''}" aria-label="کلید"></button></div>
      `) + card('موشن و انیمیشن', 'انیمیشن‌های رابط را روشن یا خاموش کن؛ تغییرها فوراً اعمال می‌شوند', `
        ${motionToggle('icons', 'انیمیشن آیکون‌ها', 'حرکت نرم آیکون‌ها هنگام هاور و تغییر صفحه')}
        ${motionToggle('menus', 'انیمیشن منوها', 'باز شدن پله‌ای و نرم منوها و پنجره‌ها')}
        ${motionToggle('startup', 'انیمیشن شروع برنامه', 'ورود نرم رابط هنگام باز شدن Zuzo')}
        ${motionToggle('thinking', 'انیمیشن فکر کردن', 'نشانگر متحرک هنگام فکر کردن مدل و اجرای ابزار')}
        ${motionToggle('blur', 'بلور شیشه‌ای', 'بلور پس‌زمینه سایدبار و تاپ‌بار (روی سیستم‌های ضعیف خاموش کن)')}
      `);
    }
    if (k === 'chat') {
      const chatProvs = S.providers.filter(p => !p.live);
      const opts = [...MODES.map(m => ({ id: m.id, name: 'حالت داخلی: ' + m.name })), ...chatProvs.map(p => ({ id: p.id, name: p.name + (p.model ? ' · ' + p.model : '') }))];
      const isLocalUrl = u => /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])/i.test(String(u || ''));
      const provHtml = !chatProvs.length
        ? `<div class="zz-hint">پرووایدری نیست. یک پرووایدر سازگار با OpenAI اضافه کن تا چت و ایجنت کار کنند.</div>`
        : chatProvs.map(p => {
            const local = isLocalUrl(p.baseUrl);
            const isDef = S.settings.defaultProvider === p.id;
            return `<div class="prov-card ${isDef ? 'is-default' : ''}" data-pv="${esc(p.id)}">
            <div class="pc-ic">${IC.plug}</div>
            <div class="inf"><div class="n">${esc(p.name)} ${p.model ? `<span class="chip" dir="ltr">${esc(p.model)}</span>` : ''} <span class="pill ok">فعال</span>${local ? '<span class="pill local">محلی</span>' : '<span class="pill cloud">ابری</span>'}${isDef ? '<span class="pill def">پیش‌فرض</span>' : ''}</div>
            <div class="m mono-inp" style="direction:ltr;text-align:left">${esc(p.baseUrl)}</div>
            <div class="kv">کلید: ${p.apiKey ? '•'.repeat(Math.min(p.apiKey.length, 12)) : '—'} · پیش‌فرض: ${isDef ? 'بله' : 'خیر'}</div></div>
            <div class="pc-acts">
              <button class="sb-icon" data-pv-def="${esc(p.id)}" title="${isDef ? 'پیش‌فرض فعلی' : 'تنظیم به عنوان پیش‌فرض'}" style="width:32px;height:32px;${isDef ? 'color:var(--blue)' : ''}">${IC.star}</button>
              <button class="sb-icon" data-pv-edit="${esc(p.id)}" title="ویرایش" style="width:32px;height:32px">${IC.pencil}</button>
              <button class="sb-icon" data-pv-del="${esc(p.id)}" title="حذف" style="width:32px;height:32px;color:var(--danger)">${IC.trash}</button>
            </div></div>`;
          }).join('');
      return card('پرووایدرهای مدل', 'سرویس‌های سازگار با OpenAI: OpenAI، OpenRouter، Groq، DeepSeek، Ollama، LM Studio و غیره',
        `<div class="zz-row" style="border-top:none"><div class="inf"></div><button class="btn primary" id="set-add-prov">${IC.plus}<span>افزودن پرووایدر</span></button></div>
         <div id="set-prov-list">${provHtml}</div>` + (window.liveSettingsCardHTML ? window.liveSettingsCardHTML() : ''))
        + card('پیش‌فرض‌ها', '', `
        ${row(`<div class="inf"><div class="n">مدل پیش‌فرض گفتگوهای جدید</div><div class="d">حالت داخلی یا یکی از پرووایدرهای سفارشی؛ از منوی کنار کادر پیام هم قابل تغییر است</div></div><select class="sel" data-def-prov>${opts.map(o => `<option value="${o.id}" ${S.settings.defaultProvider === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>`)}
        ${toggleRow('autoscroll', 'اسکرول خودکار', 'دنبال کردن پیام‌های جدید')}
        <div class="zz-row soon"><div class="inf"><div class="n">ارسال با Enter</div><div class="d">فعلاً Enter ارسال می‌کند و Shift+Enter خط جدید می‌سازد</div></div><span class="zz-soon">ثابت</span></div>
      `);
    }
    if (k === 'agent') {
      return card('رفتار ایجنت', '', `
        ${row(`<div class="inf"><div class="n">حداکثر مرحله ابزار در هر پیام</div><div class="d">اگر کار طولانی بود، ایجنت بعد از این تعداد مرحله توقف می‌کند و می‌توانی بنویسی «ادامه بده»</div></div><input class="inp" id="zz-maxsteps" type="number" min="1" max="30" value="${Number(a.maxSteps) || 12}" style="width:90px">`)}
        ${toggleRowNested(() => a.fastChat !== false, 'fastChat', 'پاسخ سریع برای پیام‌های ساده', 'برای سلام و سوال‌های کوتاه بدون ابزار مستقیم جواب می‌دهد تا سرعت پاسخ بیشتر شود')}
        ${row(`<div class="inf"><div class="n">زبان پاسخ</div><div class="d">زبان پیش‌فرض ایجنت</div></div><select class="sel" id="zz-agent-lang"><option value="auto" ${a.language === 'auto' ? 'selected' : ''}>خودکار (زبان کاربر)</option><option value="fa" ${a.language === 'fa' ? 'selected' : ''}>فارسی</option><option value="en" ${a.language === 'en' ? 'selected' : ''}>English</option></select>`)}
        ${row(`<div class="inf"><div class="n">لحن و شخصیت</div><div class="d">مثلاً «کوتاه و مستقیم» یا «مثل یک معلم صبور»</div></div><input class="inp" id="zz-persona" value="${esc(a.persona || '')}" style="max-width:260px" placeholder="اختیاری">`)}
        ${row(`<div class="inf"><div class="n">دستور اضافه</div><div class="d">به دستور سیستمی ایجنت اضافه می‌شود</div></div><textarea class="zz-area" id="zz-sys-prompt" placeholder="مثلاً: همیشه قبل از تغییر فایل‌ها توضیح بده">${esc(a.systemPrompt || '')}</textarea>`)}
        ${row(`<div class="inf"><div class="n">حالت‌های داخلی</div><div class="d">Auto · Fast · Expert · Build — از منوی مدل کنار کادر پیام انتخاب می‌شوند</div></div><span class="zz-badge">۴ حالت</span>`)}
      `) + card('ویژگی‌های پیشرفته', '', `
        ${soonRow('زیرایجنت‌ها (Sub-agents)', 'واگذاری کار به چند ایجنت موازی')}
        ${soonRow('اجرای بلندمدت در پس‌زمینه', 'ادامه کار وقتی برنامه بسته است')}
      `);
    }
    if (k === 'tools') {
      const steps = Number(a.maxSteps) || 12;
      return card('ابزارهای ایجنت', 'ایجنت داخل ورک‌اسپیس به این ابزارها دسترسی دارد', `
        ${row(`<div class="inf"><div class="n">فایل و پوشه</div><div class="d">list_files · read_file · write_file · edit_file · search_files — محدود به پوشه ورک‌اسپیس</div></div><span class="zz-badge ok">فعال</span>`)}
        ${toggleRowNested(() => a.terminalEnabled !== false, 'terminalEnabled', 'دسترسی ترمینال (run_command)', 'ایجنت می‌تواند دستورهای PowerShell را در ورک‌اسپیس اجرا کند')}
        ${row(`<div class="inf"><div class="n">ترمینال داخلی و ویندوز</div><div class="d">پنل ترمینال کنار چت یا باز کردن یک پنجره PowerShell در ورک‌اسپیس</div></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn ghost" id="zz-open-terminal">${IC.bolt}<span>ترمینال داخلی</span></button><button type="button" class="btn ghost" id="zz-open-terminal-win">${IC.upload}<span>ترمینال ویندوز</span></button></div>`)}
        ${row(`<div class="inf"><div class="n">حافظه (remember)</div><div class="d">ثبت نکات مهم در MEMORY.md</div></div><span class="zz-badge ok">فعال</span>`)}
        ${toggleRowNested(() => a.webEnabled !== false, 'webEnabled', 'دریافت صفحه وب (fetch_url)', 'ایجنت می‌تواند آدرس http/https را بخواند')}
      `) + card('تأیید و امنیت', '', `
        ${toggleRowNested(() => !!a.autoApproveCommands, 'autoApproveCommands', 'اجرای خودکار دستورها بدون تأیید', 'فقط اگر به ایجنت اعتماد کامل داری روشن کن؛ دستورها بدون پرسش اجرا می‌شوند')}
        ${row(`<div class="inf"><div class="n">تایم‌اوت دستور</div><div class="d">هر دستور حداکثر ۳۰۰ ثانیه اجرا می‌شود؛ در صورت تأیید نشدن، دستور لغو می‌شود</div></div><span class="zz-badge">۳۰۰ ثانیه</span>`)}
      `);
    }
    if (k === 'workspace') {
      return card('پوشه ورک‌اسپیس', 'ایجنت فقط داخل این پوشه کار می‌کند. اگر خالی باشد، از پوشه پیش‌فرض Zuzo در AppData استفاده می‌شود.', `
        ${row(`<div class="inf"><div class="n">مسیر فعلی</div><div class="zz-ws"><b>${esc(S.settings.workspace || 'پیش‌فرض Zuzo (داخل AppData)')}</b></div></div>
          <div style="display:flex;gap:6px"><button class="btn primary" id="zz-ws-pick">${IC.folder}<span>انتخاب پوشه</span></button><button class="btn ghost" id="zz-ws-clear">پیش‌فرض</button></div>`)}
        ${row(`<div class="inf"><div class="n">پوشه داده‌های برنامه</div><div class="d">state.json، کتابخانه، حافظه و ورک‌اسپیس پیش‌فرض</div></div><button class="btn ghost" id="zz-open-data">باز کردن پوشه</button>`)}
        <p class="zz-hint">هر پروژه و هر گفتگو می‌تواند ورک‌اسپیس مخصوص خودش را داشته باشد؛ آن مسیر بر این تنظیم اولویت دارد.</p>
      `);
    }
    if (k === 'memory') return card('حافظه ایجنت', 'این فایل‌ها به دستور سیستمی ایجنت اضافه می‌شوند.', `
        <div class="zz-mem-tabs">${['MEMORY.md', 'USER.md', 'SOUL.md'].map(n => `<button data-mem="${n}" class="${memoryTab === n ? 'on' : ''}">${n === 'MEMORY.md' ? 'حافظه بلندمدت' : n === 'USER.md' ? 'پروفایل کاربر' : 'شخصیت'}</button>`).join('')}</div>
        <textarea class="zz-area" id="zz-memory" dir="auto" style="min-height:230px" placeholder="در حال بارگذاری…">${esc(memoryText == null ? '' : memoryText)}</textarea>
        <div class="zz-row" style="border-top:none;padding-top:8px"><div class="inf"><div class="d">فایل: <code dir="ltr">${memoryTab}</code> — با دکمه ذخیره، مستقیم در دیسک نوشته می‌شود.</div></div>
          <button class="btn ghost" id="zz-mem-reload">بازخوانی</button><button class="btn primary" id="zz-mem-save">ذخیره</button></div>
      `);
    if (k === 'skills') {
      const list = (S.skills || []).map((s, i) => `<div class="zz-skill">
          <div class="hd"><b>${esc(s.name)}</b><button class="tgl ${s.enabled !== false ? 'on' : ''}" data-skill-tgl="${i}" aria-label="فعال"></button>
            <button class="sb-icon" data-skill-edit="${i}" title="ویرایش" style="width:30px;height:30px">${IC.pencil}</button>
            <button class="sb-icon" data-skill-del="${i}" title="حذف" style="width:30px;height:30px;color:var(--danger)">${IC.trash}</button></div>
          <div class="ds">${esc(String(s.instruction || '').slice(0, 400))}</div></div>`).join('');
      return card('اسکیل‌ها', 'دستورالعمل‌های تخصصی که وقتی فعال باشند به دستور سیستمی ایجنت اضافه می‌شوند',
        `<div class="zz-row" style="border-top:none"><div class="inf"><div class="n">اسکیل‌های فعال</div><div class="d">${(S.skills || []).filter(s => s.enabled !== false).length} اسکیل فعال</div></div><button class="btn primary" id="zz-skill-add">${IC.plus}<span>اسکیل جدید</span></button></div>
         <div id="zz-skill-list">${list || '<div class="zz-hint">هنوز اسکیلی نساخته‌ای. مثلاً «بازبینی کد» یا «نوشتن متن فارسی روان».</div>'}</div>`);
    }
    if (k === 'data') {
      return card('داده‌ها و پشتیبان‌گیری', '', `
        ${row(`<div class="inf"><div class="n">فضای ذخیره‌سازی</div><div class="d" id="zz-storage-txt">در حال محاسبه…</div></div><button class="btn ghost" id="zz-stats">به‌روزرسانی</button>`)}
        ${row(`<div class="inf"><div class="n">پشتیبان‌گیری</div><div class="d">ذخیره گفتگوها، پروژه‌ها، پرووایدرها و تنظیمات در یک فایل JSON (کلیدهای API در فایل پشتیبان به‌صورت متن ساده هستند)</div></div><button class="btn ghost" id="zz-export">${IC.down} خروجی</button>`)}
        ${row(`<div class="inf"><div class="n">بازیابی پشتیبان</div><div class="d">جایگزینی داده‌های فعلی با فایل پشتیبان</div></div><button class="btn ghost" id="zz-import">${IC.upload} بازیابی</button>`)}
        ${row(`<div class="inf"><div class="n">مدیریت گفتگوها</div><div class="d">بازبینی یا حذف گفتگوها</div></div><button class="btn ghost" data-goto="history">باز کردن</button>`)}
        ${row(`<div class="inf"><div class="n">پاک کردن کتابخانه</div><div class="d">حذف فایل‌های کپی‌شده در پوشه کتابخانه</div></div><button class="btn ghost" id="zz-clear-lib" style="color:var(--danger)">پاک کردن فایل‌ها</button>`)}
        ${row(`<div class="inf" style="color:var(--danger)"><div class="n">پاک کردن همه داده‌ها</div><div class="d">بازنشانی کامل برنامه: گفتگوها، پروژه‌ها، پرووایدرها، کتابخانه و حافظه</div></div><button class="btn ghost" id="zz-clear-all" style="color:var(--danger)">${IC.trash} پاک کردن همه</button>`)}
      `);
    }
    if (k === 'security') return card('امنیت', '', `
        ${row(`<div class="inf"><div class="n">ارتباط شبکه</div><div class="d">رابط کاربری هیچ درخواست شبکه‌ای مستقیم نمی‌فرستد؛ همه درخواست‌ها از پردازش اصلی برنامه و فقط به پرووایدرهایی که خودت اضافه کرده‌ای می‌رود.</div></div><span class="zz-badge ok">CSP فعال</span>`)}
        ${row(`<div class="inf"><div class="n">ایزوله‌سازی رابط کاربری</div><div class="d">رندرر در حالت sandbox اجرا می‌شود، CSP اسکریپت inline را مسدود می‌کند و کانال‌های IPC فقط از صفحه اصلی خود برنامه پذیرفته می‌شوند.</div></div><span class="zz-badge ok">فعال</span>`)}
        ${row(`<div class="inf"><div class="n">دسترسی فایل</div><div class="d">ابزارهای فایل ایجنت به پوشه ورک‌اسپیس محدود هستند و مسیرهای خارج از آن رد می‌شوند.</div></div><span class="zz-badge ok">محدود</span>`)}
        ${row(`<div class="inf"><div class="n">تأیید دستورها</div><div class="d">هر دستور شل قبل از اجرا نمایش داده می‌شود و تأیید تو را می‌خواهد (مگر اینکه در تنظیمات ابزارها خاموش کنی).</div></div><span class="zz-badge">${a.autoApproveCommands ? 'خودکار' : 'دستی'}</span>`)}
        ${row(`<div class="inf"><div class="n">محل ذخیره داده</div><div class="d">کلیدهای API فقط روی همین کامپیوتر در AppData ذخیره می‌شوند و به هیچ سروری ارسال نمی‌شوند.</div></div><span class="zz-badge ok">محلی</span>`)}
        ${row(`<div class="inf"><div class="n">رمزنگاری کلیدهای API</div><div class="d">کلیدها در state.json با safeStorage سیستم‌عامل (DPAPI در ویندوز) رمزنگاری می‌شوند؛ اگر در دسترس نباشد، به‌صورت متن ساده ذخیره می‌شوند.</div></div><span class="zz-badge ok">فعال</span>`)}
        ${soonRow('قفل برنامه با رمز', 'محافظت از Zuzo روی کامپیوتر مشترک')}
      `);
    if (k === 'projects') return card('پروژه‌ها', '', `
        ${row(`<div class="inf"><div class="n">پروژه‌های من</div><div class="d">${S.projects.length} پروژه — هر پروژه می‌تواند پوشه ورک‌اسپیس و Botهای متصل داشته باشد</div></div><button class="btn ghost" data-goto="projects">مدیریت پروژه‌ها</button>`)}
        ${soonRow('قالب پروژه', 'شروع سریع با ساختار پوشه آماده')}
      `);
    if (k === 'notifications') return card('اعلان‌ها و صدا', '', `
        ${toggleRow('sound', 'صدای پایان کار', 'پخش صدای زنگ ملایم وقتی پاسخ ایجنت یا Bot آماده شد')}
        ${row(`<div class="inf"><div class="n">تست صدای اعلان</div><div class="d">صدای جدید پایان کار را همین حالا پخش کن</div></div><button type="button" class="btn ghost" id="zz-test-sound">${IC.bell}<span>پخش صدا</span></button>`)}
        ${toggleRow('notifyWin', 'اعلان ویندوز', 'نمایش نوتیفیکیشن سیستمی وقتی پنجره پشت برنامه‌های دیگر است')}
      `);
    if (k === 'shortcuts') return card('میانبرهای صفحه‌کلید', '', `
        <div class="zz-kv"><dt>گفتگوی جدید</dt><dd>Ctrl + N</dd><dt>جستجو</dt><dd>Ctrl + K</dd><dt>باز/بستن سایدبار</dt><dd>Ctrl + B</dd><dt>باز/بستن پنل کناری</dt><dd>Ctrl + Alt + B</dd><dt>ارسال پیام</dt><dd>Enter</dd><dt>خط جدید</dt><dd>Shift + Enter</dd></div>
      `);
    if (k === 'about') return card('درباره Zuzo', '', `
        <div class="zz-kv" id="zz-about-kv"><dt>نام</dt><dd>Zuzo</dd><dt>نسخه</dt><dd>${esc(window.__zuzoVersion || '1.0.0')}</dd></div>
        ${row(`<div class="inf"><div class="n">نسخه و موتور</div><div class="d">اطلاعات دقیق نسخه دسکتاپ</div></div><button class="btn ghost" id="zz-about-refresh">دریافت اطلاعات</button>`)}
        ${row(`<div class="inf"><div class="n">یادداشت‌های نسخه</div><div class="d">تغییرات این نسخه</div></div><button class="btn ghost" id="zz-release">نمایش</button>`)}
        ${soonRow('بروزرسانی خودکار', 'بررسی نسخه جدید در پس‌زمینه')}
      `);
    if (k === 'server') {
      const sv = Object.assign({ url: 'http://127.0.0.1:8787', token: '', connected: false, autoConnect: false, name: '', provider: '', model: '' }, S.server || {});
      const lang = S.settings.lang === 'English';
      return card('سرور Zuzo', 'اتصال برنامه دسکتاپ به نسخه سرور Zuzo برای استفاده از پرووایدرها، مدل‌های لوکال و ربات تلگرام روی سرور', `
        <div class="zz-row zz-srv-quick" style="border-top:none;display:block">
          <div class="n">اتصال سریع</div>
          <div class="d">کد اتصال را از داشبورد سرور (بخش Desktop) یا دستور zuzo-server pair کپی کن و اینجا بگذار؛ نیازی به وارد کردن آدرس و توکن نیست.</div>
          <div class="zz-inp-row" style="margin-top:8px">
            <input class="inp mono-inp" id="zz-srv-code" dir="ltr" placeholder="zuzo://connect?url=...&token=..." style="flex:1;min-width:220px" autocomplete="off">
            <button class="btn primary" id="zz-srv-quick">اتصال سریع</button>
            <button class="btn ghost" id="zz-srv-local-connect">اتصال به سرور همین سیستم</button>
          </div>
          <div class="zz-hint" id="zz-srv-quick-msg"></div>
        </div>
        <div class="zz-row">
          <div class="inf"><div class="n">وضعیت اتصال</div><div class="d" id="zz-srv-status">${sv.connected ? (lang ? 'Connected to ' : 'متصل به ') + esc(sv.name || 'Zuzo Server') : (lang ? 'Disconnected' : 'قطع')}</div></div>
          <span class="zz-badge ${sv.connected ? 'ok' : ''}" id="zz-srv-badge">${sv.connected ? (lang ? 'Connected' : 'متصل') : (lang ? 'Disconnected' : 'قطع')}</span>
        </div>
        <div class="zz-row"><div class="inf" style="min-width:220px"><div class="n">آدرس سرور</div><div class="d">مثلاً http://127.0.0.1:8787 یا آدرس VPS</div></div><input class="inp mono-inp" id="zz-srv-url" dir="ltr" value="${esc(sv.url)}" placeholder="http://127.0.0.1:8787" style="flex:1;min-width:220px"></div>
        <div class="zz-row"><div class="inf" style="min-width:220px"><div class="n">توکن API</div><div class="d">توکنی که با دستور zuzo-server token یا هنگام اجرای سرور نمایش داده می‌شود</div></div><input class="inp mono-inp" id="zz-srv-token" dir="ltr" type="password" value="${esc(sv.token)}" placeholder="server token" style="flex:1;min-width:220px" autocomplete="off"></div>
        <div class="zz-row"><div class="inf"><div class="n">اتصال خودکار در شروع برنامه</div><div class="d">وقتی برنامه باز می‌شود به‌طور خودکار به همین سرور وصل شو</div></div><button class="tgl ${sv.autoConnect ? 'on' : ''}" id="zz-srv-auto" aria-label="کلید"></button></div>
        <div class="zz-row">
          <button class="btn ghost" id="zz-srv-test">تست اتصال</button>
          <button class="btn primary" id="zz-srv-connect">اتصال</button>
          <button class="btn ghost" id="zz-srv-disconnect">قطع اتصال</button>
          <button class="btn ghost" id="zz-srv-refresh">بروزرسانی وضعیت</button>
          <span class="zz-hint" id="zz-srv-msg"></span>
        </div>
        <div class="zz-row"><div class="inf"><div class="n">پرووایدر پیش‌فرض برای چت دسکتاپ</div><div class="d">اگر خالی باشد از پیش‌فرض سرور استفاده می‌شود</div></div><select class="inp" id="zz-srv-prov" style="min-width:180px"><option value="">پیش‌فرض سرور</option></select><input class="inp mono-inp" id="zz-srv-model" dir="ltr" placeholder="model" value="${esc(sv.model || '')}" style="min-width:160px"></div>
        <div class="zz-row" style="display:block"><div class="n" style="margin-bottom:6px">وضعیت سرور</div><div id="zz-srv-info" class="zz-hint">برای مشاهده وضعیت، وصل شوید.</div></div>
        <div class="zz-row" style="display:block"><div class="n" style="margin-bottom:6px">پرووایدرهای سرور</div><div id="zz-srv-providers" class="zz-hint">—</div></div>
        <div class="zz-row" style="display:block"><div class="n" style="margin-bottom:6px">مدل‌های لوکال سرور</div><div id="zz-srv-local" class="zz-hint">—</div><div class="zz-inp-row" style="margin-top:8px"><input class="inp mono-inp" id="zz-srv-pull-model" dir="ltr" placeholder="llama3.2:3b" style="flex:1;min-width:160px"><button class="btn ghost" id="zz-srv-pull">نصب مدل روی سرور</button></div><div class="zz-hint" id="zz-srv-pull-msg"></div></div>
        <div class="zz-row" style="display:block"><div class="n" style="margin-bottom:6px">ربات تلگرام سرور</div><div id="zz-srv-tg" class="zz-hint">—</div>
          <div class="zz-hint" style="margin:8px 0">راهنما: در تلگرام به @BotFather پیام /newbot بده، توکن را کپی کن، اینجا بگذار و «ذخیره و شروع» را بزن. سپس به ربات /start بده و «تشخیص حساب» را بزن.</div>
          <div class="zz-inp-row"><input class="inp mono-inp" id="zz-srv-tg-token" dir="ltr" type="password" placeholder="123456789:AA..." style="flex:1;min-width:200px"><input class="inp" id="zz-srv-tg-users" dir="ltr" placeholder="allowed user IDs (comma)" style="flex:1;min-width:160px"></div>
          <div class="zz-inp-row" style="margin-top:8px"><button class="btn ghost" id="zz-srv-tg-test">تست توکن</button><button class="btn ghost" id="zz-srv-tg-detect">تشخیص حساب</button><button class="btn primary" id="zz-srv-tg-save">ذخیره و شروع</button><button class="btn ghost" id="zz-srv-tg-stop">توقف ربات</button></div>
          <div class="zz-hint" id="zz-srv-tg-msg"></div>
        </div>
        <div class="zz-row" style="display:block"><div class="n" style="margin-bottom:6px">راهنمای دستورات سرور</div><pre id="zz-srv-cmds" class="zz-hint" style="white-space:pre-wrap;direction:ltr;text-align:left;max-height:220px;overflow:auto">—</pre></div>
      `);
    }
    if (k === 'cron') return card('کارهای زمان‌بندی‌شده', 'تسک‌های زمان‌دار و دوره‌ای را به مدل بسپار؛ هر اجرا در یک گفتگوی جدید ذخیره می‌شود و می‌توانی نتیجه را ببینی', `<div id="zz-cron-root">${window.__zzCronHTML ? window.__zzCronHTML() : '<div class="zz-hint">در حال بارگذاری…</div>'}</div>`);
    if (k === 'mcp') {
      const isEn = S.settings.lang === 'English';
      const L = (fa, en) => isEn ? en : fa;
      const list = Array.isArray(S.mcpServers) ? S.mcpServers : [];
      const rows = list.length ? list.map(s => {
        const st = mcpStatus[s.id];
        const tools = mcpTools[s.id];
        const target = s.transport === 'stdio' ? ((s.command || '') + ' ' + ((s.args || []).join(' '))) : (s.url || '');
        return '<div class="zz-row" style="align-items:flex-start;gap:12px;flex-wrap:wrap">' +
          '<div class="inf" style="min-width:220px;flex:1">' +
            '<div class="n">' + esc(s.name || s.id) + ' <span class="zz-badge ' + (s.enabled !== false ? 'ok' : '') + '">' + (s.enabled !== false ? L('فعال', 'Enabled') : L('خاموش', 'Off')) + '</span>' + (st ? ' <span class="zz-badge ' + (st.ok ? 'ok' : '') + '">' + (st.ok ? L('متصل', 'Connected') : L('خطا', 'Error')) + '</span>' : '') + '</div>' +
            '<div class="d" dir="ltr" style="text-align:right;word-break:break-all">' + esc(target) + '</div>' +
            (st && !st.ok ? '<div class="zz-hint" style="color:#f87171">' + esc(st.error || '') + '</div>' : '') +
            (tools && tools.length ? '<div class="zz-hint" style="margin-top:6px">' + tools.map(t => '<span class="zz-badge" style="margin:2px" title="' + esc(t.description || '') + '">' + esc(t.name) + '</span>').join('') + '</div>' : '') +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<button class="btn ghost" data-mcp-test="' + esc(s.id) + '">' + L('تست', 'Test') + '</button>' +
            '<button class="btn ghost" data-mcp-tools="' + esc(s.id) + '">' + L('ابزارها', 'Tools') + '</button>' +
            '<button class="btn ghost" data-mcp-edit="' + esc(s.id) + '">' + L('ویرایش', 'Edit') + '</button>' +
            '<button class="btn ghost" data-mcp-toggle="' + esc(s.id) + '">' + (s.enabled !== false ? L('خاموش', 'Disable') : L('روشن', 'Enable')) + '</button>' +
            '<button class="btn ghost" data-mcp-del="' + esc(s.id) + '">' + L('حذف', 'Delete') + '</button>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="zz-hint">' + L('هنوز سرور MCP اضافه نشده. با دکمه «افزودن سرور» یا پریست Box شروع کن.', 'No MCP servers yet. Use “Add MCP server” or the Box preset to get started.') + '</div>';
      return card(L('سرورهای MCP', 'MCP servers'), L('اتصال ابزارهای بیرونی با پروتکل Model Context Protocol؛ ابزارهای سرورهای فعال به‌صورت خودکار در اختیار ایجنت قرار می‌گیرند', 'Connect external tools with the Model Context Protocol. Tools from enabled servers are automatically available to the agent.'), '' +
        '<div class="zz-row"><button class="btn primary" id="zz-mcp-add">' + L('افزودن سرور MCP', 'Add MCP server') + '</button><button class="btn ghost" id="zz-mcp-box">' + L('افزودن Box (Simular)', 'Add Box (Simular)') + '</button><button class="btn ghost" id="zz-mcp-test-all">' + L('تست همه', 'Test all') + '</button><span class="zz-hint" id="zz-mcp-msg"></span></div>' +
        '<div class="zz-row" style="display:block"><div class="zz-hint">' + L('Box by Simular: آدرس', 'Box by Simular: URL') + ' <code dir="ltr">https://mcp.box.simular.ai/mcp</code> ' + L('با هدر', 'with header') + ' <code dir="ltr">Authorization: Bearer &lt;personal key&gt;</code>. ' + L('کلید شخصی را از', 'Create a personal key at') + ' <a href="#" id="zz-mcp-box-link">box.simular.ai/access</a> ' + L('بساز.', 'and paste it here.') + '</div></div>' +
        rows
      );
    }
    if (k === 'plugins') {
      const pl = Object.assign({ web: true, memory: true, voice: true, files: true }, S.plugins || {});
      const prow = (id, n, d) => `<div class="zz-row zz-plugin" data-plugin="${id}" style="cursor:pointer"><div class="inf"><div class="n">${n}</div><div class="d">${d}</div></div><button class="tgl ${pl[id] !== false ? 'on' : ''}" aria-label="کلید"></button></div>`;
      return card('پلاگین‌ها', 'افزودن قابلیت‌های جدید به Zuzo؛ هر پلاگین واقعاً روی رفتار برنامه اثر دارد', ''
        + prow('files', 'فایل‌ها و ترمینال', 'ابزارهای فایل، اجرای دستور ایجنت و پنل کناری (Files / Terminal)')
        + prow('web', 'وب و دریافت صفحه', 'ابزار fetch_url برای خواندن آدرس‌های http/https')
        + prow('memory', 'حافظه بلندمدت', 'ابزار remember برای ثبت نکات مهم در MEMORY.md')
        + prow('voice', 'صدا و Live', 'گفتگوی صوتی زنده، دیکته با میکروفون و پاسخ صوتی')
      ) + card('افزونه‌های بیشتر', '', soonRow('بازار پلاگین', 'مرور و نصب پلاگین‌های آماده'));
    }
    return '';
  }

  function resizeAvatar(dataUrl, size) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = c.height = size;
          const ctx = c.getContext('2d');
          const s = Math.min(img.width, img.height);
          ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
          resolve(c.toDataURL('image/jpeg', 0.86));
        } catch (e) { resolve(dataUrl); }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  let HW = null;
  async function loadHardware(body, force) {
    const box = body.querySelector('#zz-hw-body'); if (!box) return;
    if (!HASZ) { box.innerHTML = '<div class="zz-hint">فقط در نسخه دسکتاپ</div>'; return; }
    if (!HW || force) {
      box.innerHTML = '<div class="zz-hint">در حال بررسی سخت‌افزار…</div>';
      try { HW = await Z.systemInfo(); } catch (e) { HW = { ok: false, error: e.message || String(e) }; }
    }
    if (!HW || !HW.ok) { box.innerHTML = `<div class="zz-hint">بررسی سخت‌افزار ممکن نشد: ${esc((HW && HW.error) || '')}</div>`; return; }
    const lang = S.settings.lang === 'English';
    const tierLabel = lang
      ? ({ low: 'Light', mid: 'Medium', high: 'Strong', ultra: 'Ultra' }[HW.tier] || HW.tier)
      : ({ low: 'سبک', mid: 'متوسط', high: 'قوی', ultra: 'خیلی قوی' }[HW.tier] || HW.tier);
    const gpuTxt = (HW.gpus && HW.gpus.length) ? HW.gpus.map(g => `${g.name}${g.vramMB ? ' · ' + (g.vramMB / 1024).toFixed(1) + ' GB' : ''}`).join(' / ') : (lang ? 'No dedicated GPU detected' : 'کارت گرافیک مجزا شناسایی نشد');
    const sections = lang
      ? [['chat', 'Chat'], ['coding', 'Coding & agent'], ['live', 'Live'], ['mouse', 'Mouse (vision)'], ['fast', 'Fast reply']]
      : [['chat', 'چت'], ['coding', 'کدنویسی و ایجنت'], ['live', 'Live'], ['mouse', 'Mouse (بینایی)'], ['fast', 'پاسخ سریع']];
    const installed = new Set();
    try { const d = await Z.localModelsDetect({}); if (d && d.ok) (d.providers || []).forEach(p => (p.models || []).forEach(m => installed.add(m.id))); } catch (e) {}
    const cpuSub = lang ? `${HW.cores} cores · ${HW.arch}` : `${HW.cores} هسته · ${HW.arch}`;
    const ramTitle = lang ? `${HW.ramGB} GB RAM` : `${HW.ramGB} GB رم`;
    const ramSub = lang ? `${HW.freeRamGB} GB free · ${tierLabel} tier` : `${HW.freeRamGB} GB آزاد · سطح ${tierLabel}`;
    const gpuSub = HW.vramGB ? `${HW.vramGB} GB VRAM` : (lang ? 'CPU inference' : 'پردازش روی CPU');
    box.innerHTML = `<div class="zz-hw-grid">
      <div class="zz-hw-card"><span class="zz-hw-ic">${IC.brain}</span><div class="zz-hw-card-txt"><b title="${esc(HW.cpu)}">${esc(HW.cpu)}</b><small>${esc(cpuSub)}</small></div></div>
      <div class="zz-hw-card"><span class="zz-hw-ic">${IC.bolt}</span><div class="zz-hw-card-txt"><b>${esc(ramTitle)}</b><small>${esc(ramSub)}</small></div></div>
      <div class="zz-hw-card"><span class="zz-hw-ic">${IC.globe}</span><div class="zz-hw-card-txt"><b title="${esc(gpuTxt)}">${esc(gpuTxt)}</b><small>${esc(gpuSub)}</small></div></div>
    </div>
    <div class="zz-hw-rec">${sections.map(([key, label]) => `<div class="zz-hw-sec"><div class="zz-hw-sec-hd"><b>${label}</b><span>${(HW.recommendations[key] || []).length} ${lang ? 'suggestions' : 'پیشنهاد'}</span></div>${(HW.recommendations[key] || []).map(m => `<div class="zz-hw-model"><div class="zz-hw-model-inf"><b dir="ltr">${esc(m.id)}</b><small>${esc(m.size)} · ${esc(lang ? m.noteEn : m.noteFa)}</small></div><div class="zz-hw-model-act">${installed.has(m.id) ? `<span class="zz-badge ok">${lang ? 'Installed' : 'نصب‌شده'}</span>` : `<button type="button" class="btn ghost zz-hw-pull" data-hw-pull="${esc(m.id)}">${IC.down}<span>${lang ? 'Install' : 'نصب'}</span></button>`}${key === 'live' ? `<button type="button" class="btn ghost zz-hw-live" data-hw-live="${esc(m.id)}">${IC.mic}<span>${lang ? 'For Live' : 'برای Live'}</span></button>` : ''}</div></div>`).join('')}</div>`).join('')}</div>`;
    box.querySelectorAll('[data-hw-pull]').forEach(b => b.onclick = async () => {
      const id = b.dataset.hwPull; b.disabled = true; b.innerHTML = lang ? 'Installing…' : 'در حال نصب…';
      try {
        const r = await Z.localModelsPull({ model: id, endpoint: 'http://127.0.0.1:11434' });
        if (r && r.ok) { b.innerHTML = lang ? 'Installed' : 'نصب شد'; toast(id + (lang ? ' installed' : ' نصب شد')); }
        else { b.disabled = false; b.innerHTML = lang ? 'Install' : 'نصب'; toast((lang ? 'Install failed: ' : 'نصب ناموفق: ') + ((r && r.error) || '')); }
      } catch (e) { b.disabled = false; b.innerHTML = lang ? 'Install' : 'نصب'; toast(lang ? 'Install failed' : 'نصب ناموفق'); }
    });
    box.querySelectorAll('[data-hw-live]').forEach(b => b.onclick = () => {
      if (typeof window.zzUseLocalForLive === 'function') window.zzUseLocalForLive(b.dataset.hwLive, 'http://127.0.0.1:11434', 'ollama', 'Ollama');
      else toast(lang ? 'Live is unavailable' : 'Live در دسترس نیست');
    });
  }

  function renderSettings(focusSection) {
    const body = $('#settings-body');
    if (!body) return;
    focusSection = focusSection || 'general';
    if (!NAV.some(n => n.k === focusSection)) focusSection = 'general';
    if (memoryText == null && focusSection !== 'memory') memoryText = null;
    const scroller = $('#page-settings .page-scroll');
    const keepScroll = scroller ? scroller.scrollTop : 0;
    const oldNav = $('.zz-set-nav', body);
    const keepNav = oldNav ? oldNav.scrollTop : 0;
    body.innerHTML = `<div class="zz-set">
      <nav class="zz-set-nav">${NAV.map(n => n.group ? `<div class="zz-set-group">${n.group}</div>` : `<button type="button" data-set-tab="${n.k}" class="${n.k === focusSection ? 'on' : ''}"><span class="zi">${NAV_ICON[n.icon] || IC.gear}</span><span>${n.label}</span>${n.soon ? '<span class="zz-soon" style="margin-inline-start:auto">به زودی</span>' : ''}</button>`).join('')}</nav>
      <div class="zz-set-body">${sectionHTML(focusSection)}</div>
    </div>`;

    if (scroller) scroller.scrollTop = keepScroll;
    const newNav = $('.zz-set-nav', body);
    if (newNav) newNav.scrollTop = keepNav;
    if (scroller) requestAnimationFrame(() => { try { scroller.scrollTop = keepScroll; } catch (e) {} });
    if (newNav) requestAnimationFrame(() => { try { newNav.scrollTop = keepNav; } catch (e) {} });
    const q = s => $(s, body);
    $$('[data-set-tab]', body).forEach(b => b.onclick = () => { memoryText = null; renderSettings(b.dataset.setTab); });
    $$('[data-toggle]', body).forEach(r => r.onclick = () => { const k = r.dataset.toggle; S.settings[k] = !S.settings[k]; save(); renderSettings(focusSection); });
    $$('[data-nset]', body).forEach(r => r.onclick = () => { const k = r.dataset.nset; S.settings.agent[k] = !S.settings.agent[k]; save(); renderSettings(focusSection); });
    $$('[data-theme-set]', body).forEach(b => b.onclick = () => { setTheme(b.dataset.themeSet); renderSettings(focusSection); });
    $$('[data-set-sel]', body).forEach(s => s.onchange = async () => {
      S.settings[s.dataset.setSel] = s.value; save();
      if (s.dataset.setSel === 'lang') {
        try { if (HASZ) await Z.storeSet(JSON.parse(JSON.stringify({ ...S, chats: S.chats.filter(c => !c.priv) }))); } catch (e) {}
        location.reload();
      }
    });
    $$('[data-def-prov]', body).forEach(s => s.onchange = () => { S.settings.defaultProvider = s.value; save(); applyModelNames(); toast('مدل پیش‌فرض ذخیره شد'); });
    $$('[data-goto]', body).forEach(b => b.onclick = () => {
      const g = b.dataset.goto;
      if (g === 'history') { go('history'); renderHistory(); }
      if (g === 'projects') { go('projects'); renderProjectsPage(); }
    });
    const nameInp = q('#zz-user-name');
    if (nameInp) {
      nameInp.onchange = () => { S.userName = nameInp.value.trim() || 'کاربر'; save(); renderSidebar(); if (document.body.dataset.page === 'chat') renderChat(); toast('نام ذخیره شد'); };
    }

    if (focusSection === 'general') {
      const asRow = q('[data-autostart]');
      if (asRow) asRow.onclick = async () => {
        const next = !S.desktop.startup;
        if (HASZ) { try { const r = await Z.setAutoStart(next); if (r && r.ok) { S.desktop.startup = !!r.openAtLogin; save(); renderSettings('general'); toast(S.desktop.startup ? 'اجرای خودکار روشن شد' : 'اجرای خودکار خاموش شد'); return; } } catch (e) {} }
        S.desktop.startup = next; save(); renderSettings('general');
      };
    }

    if (focusSection === 'profile') {
      const nameI = q('#zz-prof-name'), bioI = q('#zz-prof-bio');
      if (nameI) nameI.onchange = () => { S.userName = nameI.value.trim() || 'کاربر'; save(); renderSidebar(); renderSettings('profile'); if (document.body.dataset.page === 'chat') renderChat(); toast('نام ذخیره شد'); };
      if (bioI) bioI.onchange = () => { S.userBio = bioI.value.trim(); save(); renderSidebar(); renderSettings('profile'); toast('بیو ذخیره شد'); };
      const pick = q('#zz-prof-pick');
      if (pick) pick.onclick = async () => {
        if (!HASZ) { toast('فقط در نسخه دسکتاپ'); return; }
        const paths = await Z.pickFiles(); if (!paths || !paths[0]) return;
        const r = await Z.readAttachment(paths[0]);
        if (!r || !r.ok || !r.isImage || !r.dataUrl) { toast('فایل تصویری انتخاب کن'); return; }
        S.userAvatar = await resizeAvatar(r.dataUrl, 256);
        save(); renderSidebar(); renderSettings('profile'); if (document.body.dataset.page === 'chat') renderChat(); toast('عکس پروفایل ذخیره شد');
      };
      const clr = q('#zz-prof-clear');
      if (clr) clr.onclick = () => { S.userAvatar = ''; save(); renderSidebar(); renderSettings('profile'); if (document.body.dataset.page === 'chat') renderChat(); toast('عکس پروفایل حذف شد'); };
      $$('[data-avatar]', body).forEach(b => b.onclick = () => { S.userAvatar = b.dataset.avatar; save(); renderSidebar(); renderSettings('profile'); if (document.body.dataset.page === 'chat') renderChat(); toast('آواتار ذخیره شد'); });
    }

    if (focusSection === 'server') {
      const sv = Object.assign({ url: 'http://127.0.0.1:8787', token: '', connected: false, autoConnect: false, name: '', provider: '', model: '' }, S.server || {});
      S.server = sv;
      const lang = S.settings.lang === 'English';
      const L = (fa, en) => lang ? en : fa;
      const urlI = q('#zz-srv-url'), tokI = q('#zz-srv-token'), msg = q('#zz-srv-msg');
      const setMsg = (t, bad) => { if (msg) { msg.textContent = t || ''; msg.style.color = bad ? 'var(--danger)' : ''; } };
      const syncServer = async () => {
        S.server.url = (urlI && urlI.value.trim()) || 'http://127.0.0.1:8787';
        S.server.token = (tokI && tokI.value.trim()) || '';
        save();
        if (HASZ && Z.serverSet) { try { await Z.serverSet({ url: S.server.url, token: S.server.token, autoConnect: !!S.server.autoConnect }); } catch (e) {} }
      };
      if (urlI) urlI.onchange = syncServer;
      if (tokI) tokI.onchange = syncServer;
      const codeI = q('#zz-srv-code'), quickMsg = q('#zz-srv-quick-msg');
      const setQuickMsg = (t, bad) => { if (quickMsg) { quickMsg.textContent = t || ''; quickMsg.style.color = bad ? 'var(--danger)' : ''; } };
      const parseServerCode = (raw) => {
        const s = String(raw || '').trim();
        if (!s) return null;
        if (/^zuzo:\/\//i.test(s)) {
          try {
            const u = new URL(s);
            const url = u.searchParams.get('url') || '';
            const token = u.searchParams.get('token') || '';
            const name = u.searchParams.get('name') || '';
            if (url && token) return { url, token, name };
          } catch (e) {}
          const m = s.match(/^zuzo:\/\/pair\/(.+)$/i);
          if (m) { try { const j = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))); if (j && j.url && j.token) return j; } catch (e) {} }
        }
        if (/^https?:\/\//i.test(s)) {
          try { const u = new URL(s); const token = u.searchParams.get('token'); if (token) return { url: u.origin + u.pathname.replace(/\/+$/, ''), token, name: u.searchParams.get('name') || '' }; } catch (e) {}
        }
        if (/^zuzo_pair_[a-f0-9]+$/i.test(s) || /^[a-f0-9]{32,}$/i.test(s)) return { url: '', token: s, name: '' };
        try { const j = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))); if (j && j.token) return { url: j.url || '', token: j.token, name: j.name || '' }; } catch (e) {}
        return null;
      };
      const connectWithCode = async (raw, fromLocal) => {
        if (!HASZ) { toast(L('فقط در نسخه دسکتاپ','Desktop app only')); return; }
        const parsed = parseServerCode(raw);
        if (!parsed) { setQuickMsg(L('کد اتصال معتبر نیست.','Invalid connection code.'), true); return; }
        const url = parsed.url || (urlI && urlI.value.trim()) || 'http://127.0.0.1:8787';
        if (urlI) urlI.value = url;
        if (tokI) tokI.value = parsed.token;
        S.server.url = url; S.server.token = parsed.token; if (parsed.name) S.server.name = parsed.name;
        save();
        if (Z.serverSet) { try { await Z.serverSet({ url, token: parsed.token, name: parsed.name || S.server.name || '', autoConnect: !!S.server.autoConnect }); } catch (e) {} }
        setQuickMsg(fromLocal ? L('سرور محلی پیدا شد؛ در حال اتصال…','Local server found; connecting…') : L('در حال اتصال…','Connecting…'));
        try {
          const r = await Z.serverConnect({ url, token: parsed.token, name: parsed.name || '' });
          if (r && r.ok) { S.server.connected = true; S.server.name = r.name || parsed.name || 'Zuzo Server'; save(); toast(L('اتصال به سرور برقرار شد','Connected to server')); renderSettings('server'); }
          else { S.server.connected = false; save(); setQuickMsg(L('خطا: ','Error: ') + ((r && r.error) || L('اتصال برقرار نشد','Connection failed')), true); }
        } catch (e) { S.server.connected = false; save(); setQuickMsg(L('خطا: ','Error: ') + (e.message || String(e)), true); }
      };
      const quickB = q('#zz-srv-quick');
      if (quickB) quickB.onclick = async () => {
        const raw = (codeI && codeI.value.trim()) || '';
        if (!raw) { setQuickMsg(L('کد اتصال را بچسبان.','Paste a connection code first.'), true); return; }
        quickB.disabled = true; await connectWithCode(raw, false); quickB.disabled = false;
      };
      const localB = q('#zz-srv-local-connect');
      if (localB) localB.onclick = async () => {
        if (!HASZ || !Z.serverDiscover) { toast(L('فقط در نسخه دسکتاپ','Desktop app only')); return; }
        localB.disabled = true; setQuickMsg(L('در حال جستجوی سرور محلی…','Looking for a local server…'));
        try {
          const d = await Z.serverDiscover();
          if (d && d.ok) { if (codeI) codeI.value = d.code || ''; await connectWithCode(d.code || JSON.stringify({ url: d.url, token: d.token, name: d.name }), true); }
          else setQuickMsg(L('سرور محلی پیدا نشد. اول سرور را اجرا کن یا کد اتصال را بچسبان.','Local server not found. Start the server or paste a connection code.'), true);
        } catch (e) { setQuickMsg(L('خطا: ','Error: ') + (e.message || String(e)), true); }
        localB.disabled = false;
      };
      if (HASZ && Z.serverDiscover) {
        Z.serverDiscover().then(d => {
          if (d && d.ok) {
            if (localB) localB.textContent = L('اتصال به ' + (d.name || 'سرور محلی'), 'Connect to ' + (d.name || 'local server'));
            if (quickMsg && !quickMsg.textContent) setQuickMsg(L('سرور محلی پیدا شد؛ با یک کلیک وصل شو.','Local server found; connect with one click.'));
          }
        }).catch(() => {});
      }
      const autoB = q('#zz-srv-auto');
      if (autoB) autoB.onclick = async () => { S.server.autoConnect = !S.server.autoConnect; save(); if (HASZ && Z.serverSet) { try { await Z.serverSet({ autoConnect: S.server.autoConnect }); } catch (e) {} } renderSettings('server'); };
      const provSel = q('#zz-srv-prov'), modelI = q('#zz-srv-model');
      if (provSel) provSel.onchange = () => { S.server.provider = provSel.value; save(); };
      if (modelI) modelI.onchange = () => { S.server.model = modelI.value.trim(); save(); };
      const paintStatus = (st) => {
        const info = q('#zz-srv-info');
        if (info && st) info.innerHTML = `${L('نسخه','Version')} ${esc(st.version || '')} · ${L('آپ‌تایم','Uptime')} ${esc(String(st.uptime || 0))}${L(' ثانیه','s')}<br>${L('پرووایدر پیش‌فرض: ','Default provider: ')}<b dir="ltr">${esc(st.defaultProvider || '—')}</b> : <b dir="ltr">${esc(st.defaultModel || '—')}</b><br>${L('ورک‌اسپیس: ','Workspace: ')}<span dir="ltr">${esc(st.workspace || '')}</span><br>${L('نشست‌ها: ','Sessions: ')}${esc(String(st.stats && st.stats.sessions || 0))} · ${L('اسکیل‌ها: ','Skills: ')}${esc(String(st.stats && st.stats.skills || 0))} · ${L('کارهای زمان‌بندی‌شده: ','Scheduled tasks: ')}${esc(String(st.stats && st.stats.cron || 0))}`;
        const pv = q('#zz-srv-providers');
        if (pv && st) pv.innerHTML = (st.providers || []).length ? st.providers.map(p => `<div>• <b dir="ltr">${esc(p.id)}</b> — ${esc(p.name)} · <span dir="ltr">${esc(p.model || '—')}</span> · ${p.hasKey ? L('کلید ثبت‌شده','key set') : L('بدون کلید','no key')}</div>`).join('') : L('پرووایدری روی سرور تنظیم نشده.','No providers configured on the server.');
        const loc = q('#zz-srv-local');
        if (loc && st) loc.innerHTML = (st.localModels || []).length ? st.localModels.map(p => `<div>• <b>${esc(p.name)}</b> — ${p.running ? L('در حال اجرا','running') : L('خاموش','off')}${(p.models || []).length ? ' · ' + p.models.map(m => `<span dir="ltr">${esc(m)}</span>`).join(', ') : ''}</div>`).join('') : L('سرویس مدل لوکال روی سرور پیدا نشد.','No local model service found on the server.');
        const tg = q('#zz-srv-tg');
        if (tg && st) { const t = st.telegram || {}; tg.innerHTML = `${L('وضعیت: ','Status: ')}<b>${t.running ? L('در حال اجرا','running') : L('متوقف','stopped')}</b>${t.bot ? ' · @' + esc(t.bot.username || t.bot.id) : ''}<br>${L('کاربران مجاز: ','Allowed users: ')}<span dir="ltr">${esc((t.allowedUsers || []).join(', ') || '—')}</span>`; const usersI = q('#zz-srv-tg-users'); if (usersI && !usersI.value) usersI.value = (t.allowedUsers || []).join(', '); }
        if (provSel && st) {
          const cur = S.server.provider || '';
          const opts = [`<option value="">${L('پیش‌فرض سرور','Server default')}</option>`];
          for (const p of st.providers || []) opts.push(`<option value="${esc(p.id)}">${esc(p.name)} (${esc(p.id)})</option>`);
          for (const p of st.localModels || []) for (const m of p.models || []) opts.push(`<option value="${esc(p.id)}:${esc(m)}">${esc(p.name)} · ${esc(m)}</option>`);
          provSel.innerHTML = opts.join('');
          provSel.value = cur;
          if (provSel.value !== cur) provSel.value = '';
        }
        if (modelI && st && !modelI.value) modelI.value = st.defaultModel || '';
      };
      const refreshServer = async () => {
        if (!S.server.connected) { setMsg(L('برای مشاهده وضعیت، ابتدا وصل شوید.','Connect first to view status.')); return; }
        try {
          await syncServer();
          const [st, cmds] = await Promise.all([Z.serverStatus(), Z.serverCommands().catch(() => null)]);
          paintStatus(st);
          const cm = q('#zz-srv-cmds'); if (cm && cmds && cmds.help) cm.textContent = cmds.help;
          setMsg('');
        } catch (e) {
          const msg = e.message || String(e);
          if (/ECONNREFUSED|fetch failed|Could not reach|ENOTFOUND|ETIMEDOUT|socket hang up/i.test(msg)) {
            S.server.connected = false; save();
            const stEl = q('#zz-srv-status'); if (stEl) stEl.textContent = L('سرور در دسترس نیست','Server is not reachable');
            const bd = q('#zz-srv-badge'); if (bd) { bd.textContent = L('قطع','Disconnected'); bd.classList.remove('ok'); }
            setMsg(L('سرور در دسترس نیست. مطمئن شو Zuzo Server روشن است.','Server is not reachable. Make sure Zuzo Server is running.'), true);
          } else setMsg(L('خطا در دریافت وضعیت: ','Could not load status: ') + msg, true);
        }
      };
      const testB = q('#zz-srv-test');
      if (testB) testB.onclick = async () => {
        if (!HASZ) { toast('فقط در نسخه دسکتاپ'); return; }
        await syncServer(); testB.disabled = true; setMsg(L('در حال تست اتصال…','Testing connection…'));
        try { const r = await Z.serverTest({ url: S.server.url, token: S.server.token }); if (r && r.ok) setMsg(L('اتصال موفق بود ✓ ','Connection successful ✓ ') + (r.name || '') + (r.version ? ' v' + r.version : '')); else setMsg(L('خطا: ','Error: ') + ((r && r.error) || L('اتصال برقرار نشد','Connection failed')), true); }
        catch (e) { setMsg('خطا: ' + (e.message || String(e)), true); }
        testB.disabled = false;
      };
      const connB = q('#zz-srv-connect');
      if (connB) connB.onclick = async () => {
        if (!HASZ) { toast('فقط در نسخه دسکتاپ'); return; }
        await syncServer(); connB.disabled = true; setMsg(L('در حال اتصال…','Connecting…'));
        try {
          const r = await Z.serverConnect({ url: S.server.url, token: S.server.token });
          if (r && r.ok) { S.server.connected = true; S.server.name = r.name || 'Zuzo Server'; save(); toast(L('اتصال به سرور برقرار شد','Connected to server')); renderSettings('server'); }
          else { S.server.connected = false; save(); setMsg(L('خطا: ','Error: ') + ((r && r.error) || L('اتصال برقرار نشد','Connection failed')), true); toast(L('اتصال برقرار نشد','Connection failed')); }
        } catch (e) { S.server.connected = false; save(); setMsg(L('خطا: ','Error: ') + (e.message || String(e)), true); toast(L('اتصال برقرار نشد','Connection failed')); }
        connB.disabled = false;
      };
      const discB = q('#zz-srv-disconnect');
      if (discB) discB.onclick = async () => {
        if (HASZ && Z.serverDisconnect) { try { await Z.serverDisconnect(); } catch (e) {} }
        S.server.connected = false; save(); toast(L('اتصال سرور قطع شد','Server disconnected')); renderSettings('server');
      };
      const refB = q('#zz-srv-refresh'); if (refB) refB.onclick = refreshServer;
      const pullB = q('#zz-srv-pull');
      if (pullB) pullB.onclick = async () => {
        const model = (q('#zz-srv-pull-model') && q('#zz-srv-pull-model').value.trim()) || '';
        const pm = q('#zz-srv-pull-msg');
        if (!model) { if (pm) pm.textContent = L('نام مدل را وارد کن.','Enter a model name.'); return; }
        if (!HASZ || !Z.serverLocalPull) { toast('فقط در نسخه دسکتاپ'); return; }
        pullB.disabled = true; if (pm) pm.textContent = L('در حال نصب ','Installing ') + model + L(' روی سرور…',' on the server…');
        try { const r = await Z.serverLocalPull({ model }); if (r && r.ok) { if (pm) pm.textContent = L('نصب شد ✓','Installed ✓'); toast(model + L(' روی سرور نصب شد',' installed on the server')); refreshServer(); } else { if (pm) pm.textContent = L('خطا: ','Error: ') + ((r && r.error) || L('نصب ناموفق','Install failed')); } }
        catch (e) { if (pm) pm.textContent = L('خطا: ','Error: ') + (e.message || String(e)); }
        pullB.disabled = false;
      };
      const tgMsg = q('#zz-srv-tg-msg');
      const tgTok = () => (q('#zz-srv-tg-token') && q('#zz-srv-tg-token').value.trim()) || '';
      const tgUsers = () => ((q('#zz-srv-tg-users') && q('#zz-srv-tg-users').value) || '').split(/[,\s]+/).map(x => x.trim()).filter(Boolean);
      const tgTest = q('#zz-srv-tg-test');
      if (tgTest) tgTest.onclick = async () => {
        if (!HASZ) return; if (tgMsg) tgMsg.textContent = L('در حال تست توکن…','Testing token…');
        try { const r = await Z.serverTelegramTest({ token: tgTok() }); if (tgMsg) tgMsg.textContent = r && r.ok ? L('توکن معتبر است ✓ @','Token is valid ✓ @') + ((r.bot && (r.bot.username || r.bot.id)) || '') : L('خطا: ','Error: ') + ((r && r.error) || ''); }
        catch (e) { if (tgMsg) tgMsg.textContent = L('خطا: ','Error: ') + (e.message || String(e)); }
      };
      const tgDetect = q('#zz-srv-tg-detect');
      if (tgDetect) tgDetect.onclick = async () => {
        if (!HASZ) return; if (tgMsg) tgMsg.textContent = L('در تلگرام به ربات /start بده؛ تا ۳۰ ثانیه صبر می‌کنم…','Send /start to the bot in Telegram; waiting up to 30 seconds…');
        try { const r = await Z.serverTelegramDetect({ token: tgTok(), timeoutMs: 30000, save: true }); if (r && r.ok) { if (tgMsg) tgMsg.textContent = L('حساب شناسایی شد: ','Account detected: ') + (r.username ? '@' + r.username : r.firstName || '') + ' (' + r.userId + ')'; const ui = q('#zz-srv-tg-users'); if (ui) ui.value = r.userId; refreshServer(); } else if (tgMsg) tgMsg.textContent = L('خطا: ','Error: ') + ((r && r.error) || L('پیامی دریافت نشد','No message received')); }
        catch (e) { if (tgMsg) tgMsg.textContent = L('خطا: ','Error: ') + (e.message || String(e)); }
      };
      const tgSave = q('#zz-srv-tg-save');
      if (tgSave) tgSave.onclick = async () => {
        if (!HASZ) return; if (tgMsg) tgMsg.textContent = L('در حال ذخیره و شروع ربات…','Saving and starting bot…');
        try { const r = await Z.serverTelegramSetup({ token: tgTok(), allowedUsers: tgUsers(), start: true }); if (r && r.ok) { if (tgMsg) tgMsg.textContent = L('ربات شروع شد ✓','Bot started ✓'); toast(L('ربات تلگرام شروع شد','Telegram bot started')); refreshServer(); } else if (tgMsg) tgMsg.textContent = L('خطا: ','Error: ') + ((r && r.error) || ''); }
        catch (e) { if (tgMsg) tgMsg.textContent = L('خطا: ','Error: ') + (e.message || String(e)); }
      };
      const tgStop = q('#zz-srv-tg-stop');
      if (tgStop) tgStop.onclick = async () => {
        if (!HASZ) return;
        try { await Z.serverTelegramStop(); if (tgMsg) tgMsg.textContent = L('ربات متوقف شد.','Bot stopped.'); refreshServer(); } catch (e) { if (tgMsg) tgMsg.textContent = L('خطا: ','Error: ') + (e.message || String(e)); }
      };
      refreshServer();
    }

    if (focusSection === 'mcp') {
      const isEn = S.settings.lang === 'English';
      const L = (fa, en) => isEn ? en : fa;
      const msg = q('#zz-mcp-msg');
      const list = () => Array.isArray(S.mcpServers) ? S.mcpServers : [];
      const find = id => list().find(s => s.id === id);
      const runTest = async (s, withTools) => {
        if (!HASZ) { toast(L('فقط در نسخه دسکتاپ', 'Desktop app only')); return; }
        if (msg) msg.textContent = L('در حال تست اتصال…', 'Testing connection…');
        try {
          const r = await Z.mcpTest(s);
          if (r && r.ok) {
            mcpStatus[s.id] = { ok: true, tools: r.tools || [] };
            if (withTools) mcpTools[s.id] = r.tools || [];
            toast(L('اتصال موفق بود ✓', 'Connection OK ✓'));
          } else {
            mcpStatus[s.id] = { ok: false, error: (r && r.error) || L('اتصال برقرار نشد', 'Connection failed') };
            toast(L('خطا: ', 'Error: ') + mcpStatus[s.id].error);
          }
        } catch (e) {
          mcpStatus[s.id] = { ok: false, error: e.message || String(e) };
          toast(L('خطا: ', 'Error: ') + mcpStatus[s.id].error);
        }
        if (msg) msg.textContent = '';
        renderSettings('mcp');
      };
      const add = q('#zz-mcp-add'); if (add) add.onclick = () => mcpModal(null, () => renderSettings('mcp'));
      const box = q('#zz-mcp-box'); if (box) box.onclick = () => mcpModal({ name: 'Box by Simular', id: 'box', transport: 'http', url: 'https://mcp.box.simular.ai/mcp', headers: {}, enabled: true }, () => renderSettings('mcp'));
      const bl = q('#zz-mcp-box-link'); if (bl) bl.onclick = (e) => { e.preventDefault(); if (HASZ) Z.openExternal('https://box.simular.ai/access'); };
      const all = q('#zz-mcp-test-all'); if (all) all.onclick = async () => { for (const s of list()) { if (s.enabled === false) continue; await runTest(s, false); } };
      $$('[data-mcp-test]', body).forEach(b => b.onclick = () => { const s = find(b.dataset.mcpTest); if (s) runTest(s, false); });
      $$('[data-mcp-tools]', body).forEach(b => b.onclick = () => { const s = find(b.dataset.mcpTools); if (s) runTest(s, true); });
      $$('[data-mcp-edit]', body).forEach(b => b.onclick = () => { const s = find(b.dataset.mcpEdit); if (s) mcpModal(s, () => renderSettings('mcp')); });
      $$('[data-mcp-toggle]', body).forEach(b => b.onclick = () => { const s = find(b.dataset.mcpToggle); if (!s) return; s.enabled = s.enabled === false; save(); renderSettings('mcp'); });
      $$('[data-mcp-del]', body).forEach(b => b.onclick = () => {
        const s = find(b.dataset.mcpDel); if (!s) return;
        confirmModal(L('حذف سرور MCP؟', 'Delete MCP server?'), L('«', '“') + esc(s.name || s.id) + L('» حذف می‌شود.', '” will be removed.'), L('حذف', 'Delete'), () => {
          S.mcpServers = list().filter(x => x.id !== s.id);
          delete mcpStatus[s.id]; delete mcpTools[s.id];
          save(); renderSettings('mcp'); toast(L('سرور MCP حذف شد', 'MCP server deleted'));
        });
      });
    }

    if (focusSection === 'mouse') {
      if (window.zzBindMouseSettings) window.zzBindMouseSettings(body);
    }

    if (focusSection === 'hardware') {
      const rf = q('#zz-hw-refresh'); if (rf) rf.onclick = () => loadHardware(body, true);
      loadHardware(body, false);
    }

    if (focusSection === 'tools') {
      const ot = q('#zz-open-terminal'); if (ot) ot.onclick = () => { if (window.zzOpenSideTerminal) window.zzOpenSideTerminal(); else toast('پنل ترمینال در دسترس نیست'); };
      const ow = q('#zz-open-terminal-win'); if (ow) ow.onclick = async () => {
        if (!HASZ) { toast('فقط در نسخه دسکتاپ'); return; }
        const r = await Z.openTerminal(S.settings.workspace || '');
        if (r && r.ok) toast('ترمینال ویندوز باز شد'); else toast('باز کردن ترمینال ممکن نشد');
      };
    }

    if (focusSection === 'notifications') {
      const ts = q('#zz-test-sound'); if (ts) ts.onclick = () => { if (window.zzPlaySound) window.zzPlaySound(true, 'success'); };
    }

    if (focusSection === 'plugins') {
      $$('[data-plugin]', body).forEach(r => r.onclick = () => {
        const id = r.dataset.plugin;
        S.plugins = Object.assign({ web: true, memory: true, voice: true, files: true }, S.plugins || {});
        S.plugins[id] = !(S.plugins[id] !== false);
        if (id === 'web') S.settings.agent.webEnabled = !!S.plugins[id];
        save(); renderSettings('plugins');
        if (window.__zzOnPluginsChanged) window.__zzOnPluginsChanged();
        toast(tr(S.plugins[id] ? 'پلاگین روشن شد' : 'پلاگین خاموش شد'));
      });
    }

    if (focusSection === 'chat') {
      const addB = q('#set-add-prov'); if (addB) addB.onclick = () => providerModal(null, () => renderSettings('chat'));
      $$('[data-pv-def]', body).forEach(b => b.onclick = () => {
        S.settings.defaultProvider = b.dataset.pvDef; save(); applyModelNames(); renderSettings('chat'); toast('پرووایدر پیش‌فرض ذخیره شد');
      });
      $$('[data-pv-edit]', body).forEach(b => b.onclick = () => providerModal(getProvider(b.dataset.pvEdit), () => renderSettings('chat')));
      $$('[data-pv-del]', body).forEach(b => b.onclick = () => {
        const p = getProvider(b.dataset.pvDel); if (!p) return;
        confirmModal('حذف پرووایدر؟', `«${esc(p.name)}» حذف می‌شود. گفتگوهایی که از آن استفاده می‌کنند باید پرووایدر دیگری انتخاب کنند.`, 'حذف', () => {
          S.providers = S.providers.filter(x => x.id !== p.id);
          if (S.settings.defaultProvider === p.id) S.settings.defaultProvider = '';
          S.chats.forEach(c => { if (c.provider === p.id) c.provider = ''; });
          S.bots.forEach(bt => { if (bt.provider === p.id) bt.provider = ''; });
          save(); renderSettings('chat'); applyModelNames(); toast('پرووایدر حذف شد');
        });
      });
    }

    if (focusSection === 'agent') {
      const ms = q('#zz-maxsteps'); if (ms) ms.onchange = () => { S.settings.agent.maxSteps = Math.max(1, Math.min(30, parseInt(ms.value, 10) || 12)); ms.value = S.settings.agent.maxSteps; save(); toast('ذخیره شد'); };
      const al = q('#zz-agent-lang'); if (al) al.onchange = () => { S.settings.agent.language = al.value; save(); toast('ذخیره شد'); };
      const pe = q('#zz-persona'); if (pe) pe.onchange = () => { S.settings.agent.persona = pe.value.trim(); save(); toast('ذخیره شد'); };
      const sp = q('#zz-sys-prompt'); if (sp) sp.onchange = () => { S.settings.agent.systemPrompt = sp.value.trim(); save(); toast('ذخیره شد'); };
    }

    if (focusSection === 'workspace') {
      const pick = q('#zz-ws-pick'); if (pick) pick.onclick = async () => {
        if (!HASZ) return; const f = await Z.pickFolder('انتخاب پوشه ورک‌اسپیس پیش‌فرض'); if (f) { S.settings.workspace = f; save(); renderSettings('workspace'); toast('ورک‌اسپیس ذخیره شد'); }
      };
      const clr = q('#zz-ws-clear'); if (clr) clr.onclick = () => { S.settings.workspace = ''; save(); renderSettings('workspace'); toast('به پوشه پیش‌فرض برگشت'); };
      const od = q('#zz-open-data'); if (od) od.onclick = () => { if (HASZ) Z.openDataDir(); };
    }

    if (focusSection === 'memory') {
      const ta = q('#zz-memory'), tab = memoryTab;
      const loadMem = async () => {
        if (HASZ) { const r = await Z.readMemory(tab); memoryText = r && r.ok ? r.content : ''; }
        else { memoryText = (S.memory && S.memory[tab]) || ''; }
        if (ta) ta.value = memoryText;
      };
      if (memoryText == null) { if (ta) ta.value = ''; loadMem(); } else if (ta) ta.value = memoryText;
      $$('[data-mem]', body).forEach(b => b.onclick = async () => {
        if (HASZ) { const r = await Z.readMemory(memoryTab); if (r && r.ok) { /* keep old tab text not stored */ } }
        memoryTab = b.dataset.mem; memoryText = null; renderSettings('memory');
      });
      const sv = q('#zz-mem-save'); if (sv) sv.onclick = async () => {
        const text = ta ? ta.value : '';
        if (HASZ) { const r = await Z.writeMemory(tab, text); if (!r || !r.ok) { toast('ذخیره نشد'); return; } }
        S.memory = S.memory || {}; S.memory[tab] = text; save(); memoryText = text; toast('حافظه ذخیره شد');
      };
      const rl = q('#zz-mem-reload'); if (rl) rl.onclick = () => { memoryText = null; renderSettings('memory'); };
    }

    if (focusSection === 'skills') {
      const add = q('#zz-skill-add'); if (add) add.onclick = () => skillModal(-1);
      $$('[data-skill-tgl]', body).forEach(b => b.onclick = () => { const s = S.skills[+b.dataset.skillTgl]; s.enabled = s.enabled === false; save(); renderSettings('skills'); });
      $$('[data-skill-edit]', body).forEach(b => b.onclick = () => skillModal(+b.dataset.skillEdit));
      $$('[data-skill-del]', body).forEach(b => b.onclick = () => { const i = +b.dataset.skillDel; confirmModal('حذف اسکیل؟', `«${esc(S.skills[i].name)}» حذف می‌شود.`, 'حذف', () => { S.skills.splice(i, 1); save(); renderSettings('skills'); }); });
    }

    if (focusSection === 'data') {
      const stats = q('#zz-stats');
      const refreshStats = async () => {
        const el = q('#zz-storage-txt'); if (!el) return;
        if (!HASZ) { el.textContent = 'حجم state: ' + (JSON.stringify(S).length / 1024).toFixed(1) + ' کیلوبایت'; return; }
        try {
          const st = await Z.dbStats();
          const mb = n => (n / 1048576).toFixed(2) + ' MB';
          el.textContent = `داده‌ها: ${mb(st.stateSize)} · کتابخانه: ${st.library.files} فایل (${mb(st.library.size)}) · ورک‌اسپیس: ${st.workspace.files} فایل (${mb(st.workspace.size)})`;
          const d = q('#zz-data-dir'); if (d) d.textContent = st.dataDir;
        } catch (e) { el.textContent = 'محاسبه نشد'; }
      };
      refreshStats(); if (stats) stats.onclick = refreshStats;
      const ex = q('#zz-export'); if (ex) ex.onclick = async () => {
        if (!HASZ) { toast('فقط در نسخه دسکتاپ'); return; }
        const doExport = async () => {
          const backup = { ...S, chats: (S.chats || []).filter(c => !c.priv) };
          const r = await Z.exportState(JSON.stringify(backup, null, 1));
          if (r && r.ok) toast('پشتیبان ذخیره شد: ' + r.path); else if (r && !r.canceled) toast('ذخیره نشد');
        };
        const hasKeys = (S.providers || []).some(p => p && p.apiKey);
        if (hasKeys) confirmModal('خروجی پشتیبان شامل کلیدهای API', 'فایل پشتیبان کلیدهای API را به‌صورت متن ساده و رمزنگاری‌نشده ذخیره می‌کند. این فایل را در جای امن نگه دار.', 'ادامه و ذخیره', doExport, false);
        else await doExport();
      };
      const im = q('#zz-import'); if (im) im.onclick = async () => {
        if (!HASZ) return;
        const r = await Z.importState(); if (!r || !r.ok) { if (r && r.error) toast(r.error); return; }
        confirmModal('بازیابی پشتیبان؟', 'داده‌های فعلی با فایل پشتیبان جایگزین می‌شوند.', 'بازیابی', async () => {
          try {
            const merge = window.ZZ && window.ZZ.mergeState;
            if (typeof merge !== 'function') throw new Error('تابع بازیابی در دسترس نیست');
            S = merge(r.data);
            await save();
            applyAll();
            go('settings'); renderSettings('data');
            toast('پشتیبان بازیابی شد');
          } catch (e) {
            console.error('restore failed', e);
            toast('بازیابی پشتیبان ناموفق بود: ' + ((e && e.message) || 'خطای ناشناخته'));
          }
        });
      };
      const cl = q('#zz-clear-lib'); if (cl) cl.onclick = () => confirmModal('پاک کردن کتابخانه؟', 'همه فایل‌های کپی‌شده در پوشه کتابخانه حذف می‌شوند.', 'پاک کردن', async () => {
        if (HASZ) await Z.clearLibrary(); S.library = []; save(); toast('کتابخانه پاک شد');
      });
      const ca = q('#zz-clear-all'); if (ca) ca.onclick = () => confirmModal('پاک کردن همه داده‌ها؟', 'همه گفتگوها، پروژه‌ها، پرووایدرها، اسکیل‌ها، کتابخانه و حافظه حذف می‌شوند. این کار برگشت‌پذیر نیست.', 'پاک کردن همه', async () => {
        try { localStorage.removeItem(LS_KEY); sessionStorage.clear(); } catch (e) {}
        if (HASZ) { if (Z.clearAll) await Z.clearAll(); else await Z.clearLibrary(); await Z.storeSet({}); }
        location.reload();
      });
    }

    if (focusSection === 'about') {
      const fill = async () => {
        const kv = q('#zz-about-kv'); if (!kv) return;
        if (!HASZ) { kv.innerHTML = `<dt>نام</dt><dd>Zuzo</dd><dt>نسخه</dt><dd>1.0.0</dd><dt>حالت</dt><dd>مرورگر</dd>`; return; }
        try {
          const info = await Z.appInfo(); window.__zuzoVersion = info.version;
          kv.innerHTML = `<dt>نام</dt><dd>Zuzo ${esc(info.version)}</dd><dt>سیستم</dt><dd>${esc(info.platform)}</dd><dt>Electron</dt><dd>${esc(info.versions.electron)}</dd><dt>Chromium</dt><dd>${esc(info.versions.chrome)}</dd><dt>Node</dt><dd>${esc(info.versions.node)}</dd><dt>پوشه داده</dt><dd>${esc(info.dataDir)}</dd><dt>ورک‌اسپیس پیش‌فرض</dt><dd>${esc(info.workspaceDir)}</dd>`;
        } catch (e) {}
      };
      fill(); const rf = q('#zz-about-refresh'); if (rf) rf.onclick = fill;
      const rl = q('#zz-release'); if (rl) rl.onclick = () => openModal(`<div class="m-hd"><h3>یادداشت‌های نسخه ۱.۳.۸</h3><button class="sb-icon" id="rn-x" style="width:30px;height:30px">${IC.x}</button></div><div class="m-bd">
        <p>• طراحی جدید Live با صحنه تماس، کاراکترهای جدید ۱ تا ۴ و Audio Visualizer زنده پشت کاراکتر</p>
        <p>• پاسخ‌دهی سریع‌تر: استریم توکن‌های مدل و پخش صدا جمله‌به‌جمله هم‌زمان با تولید پاسخ</p>
        <p>• رفع حالت تشخیص خودکار با تشخیص سکوت و پایان نوبت مطمئن؛ شروع پاسخ بلافاصله بعد از پایان صحبت</p>
        <p>• نام دستیار و نام صداها قابل تغییر در تنظیمات Live؛ کاراکتر Live قابل انتخاب</p>
        <p>• افزودن Pocket-TTS فارسی (WebGPU/WASM) به لیست مدل‌ها برای بهترین کیفیت صدا</p>
        <p>• دیکته صوتی در همه بخش‌ها: خانه، چت، Zuzo Bot، تحلیل تصویر و ایجنت؛ آفلاین با TinyASR و ابری با پرووایدر</p>
        <p>• منوهای Live کنار هم و مرتب‌تر؛ حذف گزینه‌های اضافه و به‌روزرسانی آواتارهای پروفایل با کاراکترهای جدید</p>
        <p>• نصب‌کننده و نسخه پرتابل ویندوز به‌روزرسانی شدند</p></div>`, m => { $('#rn-x', m).onclick = closeModal; });
    }
    try { if (window.__zzAfterSettings) window.__zzAfterSettings(focusSection, body); } catch (e) { console.error('settings hook', e); }
  }
  window.renderSettings = renderSettings;
  window.SETTINGS_SECTIONS = { general: { label: 'عمومی', items: [] } };

  function modelLabel(id) {
    const m = MODES.find(x => x.id === id), p = getProvider(id);
    return m ? m.name : (p ? (p.name + (p.model ? ' · ' + p.model : '')) : 'Fast');
  }
  async function applyModelNames() {
    const dp = S.settings.defaultProvider || S.mode || 'fast';
    const chat = typeof currentChat === 'function' ? currentChat() : null;
    const cp = (chat && chat.provider) || dp;
    const h = $('#home-model-name'), c = $('#chat-model-name');
    if (h) h.textContent = modelLabel(dp);
    if (c) c.textContent = modelLabel(cp);
  }
  window.applyModelNames = applyModelNames;

  function skillModal(idx) {
    const s = idx >= 0 ? S.skills[idx] : { name: '', instruction: '', enabled: true };
    openModal(`<div class="m-hd"><h3>${idx >= 0 ? 'ویرایش اسکیل' : 'اسکیل جدید'}</h3><button class="sb-icon" id="sk-x" style="width:30px;height:30px">${IC.x}</button></div>
      <div class="m-bd">
        <label class="fld">نام اسکیل</label><input class="inp" id="sk-name" value="${esc(s.name)}" placeholder="مثلاً بازبینی کد">
        <label class="fld">دستورالعمل</label><textarea class="zz-area" id="sk-ins" placeholder="وقتی این اسکیل فعال است، ایجنت این قواعد را رعایت می‌کند...">${esc(s.instruction || '')}</textarea>
      </div>
      <div class="m-ft"><button class="btn ghost" id="sk-cancel">انصراف</button><button class="btn primary" id="sk-save">ذخیره</button></div>`, m => {
      $('#sk-x', m).onclick = closeModal; $('#sk-cancel', m).onclick = closeModal;
      $('#sk-save', m).onclick = () => {
        const name = $('#sk-name', m).value.trim(), ins = $('#sk-ins', m).value.trim();
        if (!name || !ins) { toast('نام و دستورالعمل لازم است'); return; }
        if (idx >= 0) Object.assign(S.skills[idx], { name, instruction: ins });
        else S.skills.push({ id: uid(), name, instruction: ins, enabled: true, createdAt: now() });
        save(); closeModal(); renderSettings('skills'); toast('اسکیل ذخیره شد');
      };
    });
  }

  /* ============================================================
     library (real files)
  ============================================================ */
  function libSrc(it) { return (it && (it.svg || (it.file && HASZ ? Z.libraryUrl(it.file) : ''))) || ''; }

  function dataUrlToBlob(dataUrl) {
    const m = /^data:([^;,]*)((?:;[^,]*)?),([\s\S]*)$/i.exec(String(dataUrl || ''));
    if (!m) throw new Error('bad data url');
    const mime = m[1] || 'application/octet-stream';
    if (/;base64/i.test(m[2] || '')) {
      const bin = atob(m[3]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: mime });
    }
    let text = m[3];
    try { text = decodeURIComponent(text); } catch (e) {}
    return new Blob([text], { type: mime });
  }
  async function ivBlob(it) {
    const src = libSrc(it);
    if (src && /^data:/i.test(src)) return dataUrlToBlob(src);
    let file = it && it.file;
    if (!file && /^zuzo-local:\/\//i.test(src)) {
      const last = src.split('/').pop() || '';
      try { file = decodeURIComponent(last); } catch (e) { file = last; }
    }
    if (file && HASZ && Z.readLibraryFile) {
      const r = await Z.readLibraryFile(file);
      if (!r || !r.ok || !r.dataUrl) throw new Error((r && r.error) || 'read failed');
      return dataUrlToBlob(r.dataUrl);
    }
    throw new Error('unsupported image source');
  }
  async function blobToPng(blob) {
    if (blob.type === 'image/png') return blob;
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => rej(new Error('image load failed'));
        im.src = url;
      });
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width || 1;
      c.height = img.naturalHeight || img.height || 1;
      c.getContext('2d').drawImage(img, 0, 0);
      return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), 'image/png'));
    } finally { URL.revokeObjectURL(url); }
  }

  function renderLibrary() {
    const body = $('#lib-body'); if (!body) return;
    const q = (S.libSearch || '').toLowerCase();
    $$('#lib-tabs .tab').forEach(t => t.classList.toggle('active', t.dataset.tab === S.libTab));
    const sortEl = $('#lib-sort'); if (sortEl) sortEl.value = S.libSort;
    const sInp = $('#lib-search-inp'); if (sInp) sInp.value = S.libSearch || '';
    const vl = $('#lib-view-lbl'); if (vl) vl.textContent = S.libView === 'grid' ? 'شبکه‌ای' : 'لیستی';
    if (S.libTab === 'projects') {
      body.innerHTML = `<div class="proj-grid">${S.projects.map(p => `
        <div class="card clickable" data-proj="${esc(p.id)}"><div style="display:flex;gap:12px;align-items:center"><div class="proj-ic" style="background:${esc(p.color || '#7c5cff')}26">${IC[p.emoji] || IC.folder}</div><div><div class="t">${esc(p.name)}</div><div class="d">${esc(p.desc || '')}</div></div></div></div>`).join('') || `<div class="empty-state" style="grid-column:1/-1">${IC.folder}<div class="t">پروژه‌ای نیست</div></div>`}</div>`;
      $$('[data-proj]', body).forEach(el => el.onclick = () => openProject(el.dataset.proj));
      return;
    }
    let items = S.library.filter(it => {
      if (S.libTab === 'media' && it.type !== 'image') return false;
      if (S.libTab === 'files' && it.type !== 'file') return false;
      if (q && !String(it.name || '').toLowerCase().includes(q)) return false;
      return true;
    });
    if (S.libSort === 'new') items.sort((a, b) => b.createdAt - a.createdAt);
    if (S.libSort === 'old') items.sort((a, b) => a.createdAt - b.createdAt);
    if (S.libSort === 'name') items.sort((a, b) => String(a.name).localeCompare(String(b.name), 'fa'));
    if (!items.length) {
      body.innerHTML = `<div class="empty-state">${IC.lib}<div class="t">چیزی اینجا نیست</div><div class="d">فایل‌ها را با دکمه «آپلود فایل» اضافه کن. فایل‌ها در پوشه کتابخانه Zuzo کپی می‌شوند.</div></div>`;
      return;
    }
    const thumb = it => it.type === 'image' && libSrc(it) ? `<img src="${esc(libSrc(it))}" alt="">` : `<div class="tile-ic">${IC.file}</div>`;
    if (S.libView === 'grid') {
      body.innerHTML = `<div class="grid">` + items.map(it => `
        <div class="tile" data-lib="${esc(it.id)}">${thumb(it)}
          <div class="ovl"><span class="nm">${esc(it.name)}</span><span class="act"><button data-del="${esc(it.id)}" title="حذف">${IC.trash}</button></span></div>
        </div>`).join('') + `</div>`;
    } else {
      body.innerHTML = items.map(it => `
        <div class="list-row" data-lib="${esc(it.id)}">
          <div class="th">${it.type === 'image' && libSrc(it) ? `<img src="${esc(libSrc(it))}">` : IC.file}</div>
          <div class="inf"><div class="n">${esc(it.name)}</div><div class="m">${new Date(it.createdAt).toLocaleString('fa-IR')}</div></div>
          <div class="acts"><button class="sb-icon" data-del="${esc(it.id)}" style="width:30px;height:30px;color:var(--danger)">${IC.trash}</button></div>
        </div>`).join('');
    }
    $$('[data-lib]', body).forEach(el => el.onclick = e => {
      if (e.target.closest('[data-del]')) return;
      const it = S.library.find(x => x.id === el.dataset.lib); if (!it) return;
      if (it.type === 'image') openImageViewer(it.id);
      else if (HASZ && it.file) {
        if (Z.showLibraryFile) Z.showLibraryFile(it.file);
        else if (Z.showItemInFolder) Z.showItemInFolder(it.file);
        else if (Z.openDataDir) Z.openDataDir();
      }
    });
    $$('[data-del]', body).forEach(b => b.onclick = e => {
      e.stopPropagation();
      const it = S.library.find(x => x.id === b.dataset.del); if (!it) return;
      confirmModal('حذف فایل؟', `«${esc(it.name)}» از کتابخانه حذف می‌شود.`, 'حذف', async () => {
        if (HASZ && it.file) { try { await Z.deleteLibraryFile(it.file); } catch (err) {} }
        S.library = S.library.filter(x => x.id !== b.dataset.del); save(); renderLibrary(); toast('حذف شد');
      });
    });
  }
  window.renderLibrary = renderLibrary;

  let ivList = [], ivIdx = 0;
  function openImageViewer(id) {
    ivList = S.library.filter(it => it.type === 'image');
    ivIdx = Math.max(0, ivList.findIndex(it => it.id === id));
    if (!ivList.length) return;
    $('#imgviewer').classList.add('show');
    renderIV();
  }
  function renderIV() {
    const it = ivList[ivIdx]; if (!it) return;
    $('#iv-img').src = libSrc(it);
    $('#iv-cnt').textContent = `${it.name} · ${ivIdx + 1} / ${ivList.length}`;
    $('#iv-strip').innerHTML = ivList.map((x, i) => `<div class="th ${i === ivIdx ? 'sel' : ''}" data-th="${i}"><img src="${esc(libSrc(x))}"></div>`).join('');
    $$('#iv-strip .th').forEach(t => t.onclick = () => { ivIdx = +t.dataset.th; renderIV(); });
  }
  window.openImageViewer = openImageViewer;
  window.renderIV = renderIV;

  async function addLibraryFilesFromDialog() {
    if (!HASZ) { toast('افزودن فایل فقط در نسخه دسکتاپ فعال است'); return; }
    const items = await Z.importLibrary();
    if (items && items.length) { S.library.push(...items); save(); renderLibrary(); toast(items.length + ' فایل به کتابخانه اضافه شد'); }
  }
  window.addToLibrary = async function (f) {
    if (HASZ) { const p = Z.getPathForFile(f); if (p) { const items = await Z.addLibraryPaths([p]); if (items && items.length) { S.library.push(...items); save(); renderLibrary(); } } }
  };

  /* ---------- project page workspace box ---------- */
  const _renderProjectPage = window.renderProjectPage;
  window.renderProjectPage = function () {
    if (typeof _renderProjectPage === 'function') _renderProjectPage.apply(this, arguments);
    const p = S.projects.find(x => x.id === S.activeProjectId);
    if (!p) return;
    const holder = $('#page-project .page-inner'); if (!holder || holder.querySelector('.zz-proj-ws')) return;
    const box = document.createElement('div');
    box.className = 'zz-proj-ws';
    box.innerHTML = `<div class="inf"><div class="n" style="font-weight:700;font-size:13px">${IC.folder} ورک‌اسپیس پروژه</div><div class="p">${esc(p.workspace || 'پوشه پیش‌فرض Zuzo')}</div></div>
      <button class="btn primary" id="zz-proj-ws-pick">${IC.folder}<span>${p.workspace ? 'تغییر پوشه' : 'انتخاب پوشه'}</span></button>${p.workspace ? '<button class="btn ghost" id="zz-proj-ws-clear">حذف</button>' : ''}`;
    const hd = holder.querySelector('.pd-head') || holder.querySelector('.hd-row');
    if (hd && hd.nextSibling) holder.insertBefore(box, hd.nextSibling); else holder.appendChild(box);
    const pick = $('#zz-proj-ws-pick', box);
    if (pick) pick.onclick = async () => {
      if (!HASZ) return; const f = await Z.pickFolder('انتخاب پوشه ورک‌اسپیس پروژه'); if (f) { p.workspace = f; save(); renderProjectPage(); toast('ورک‌اسپیس پروژه ذخیره شد'); }
    };
    const clr = $('#zz-proj-ws-clear', box);
    if (clr) clr.onclick = () => { p.workspace = ''; save(); renderProjectPage(); toast('به پوشه پیش‌فرض برگشت'); };
  };

  /* ---------- pending project banner on home ---------- */
  function renderHomeProjectBanner() {
    const wrap = document.querySelector('#page-home .home-wrap');
    if (!wrap) return;
    let b = wrap.querySelector('.zz-home-proj');
    const proj = S.pendingProject ? S.projects.find(p => p.id === S.pendingProject) : null;
    if (!proj) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.className = 'zz-home-proj'; wrap.insertBefore(b, wrap.querySelector('.home-title')); }
    const ws = proj.workspace || S.settings.workspace || '';
    b.innerHTML = `<span class="zz-home-proj-ic">${IC[proj.emoji] || IC.folder}</span><span class="zz-home-proj-t">گفتگوی جدید در پروژه <b>${esc(proj.name)}</b>${ws ? ` <code dir="ltr">${esc(ws)}</code>` : ''}</span><button type="button" id="zz-home-proj-x">انصراف</button>`;
    b.querySelector('#zz-home-proj-x').onclick = () => { S.pendingProject = null; save(); renderHomeProjectBanner(); };
  }

  const _go = window.go;
  window.go = function (page) {
    if (typeof _go === 'function') _go.apply(this, arguments);
    if (page === 'home') renderHomeProjectBanner();
  };

  // fixed: start a new chat inside a chosen project from the plus menu
  window.projectPickerForNewChat = function () {
    if (!S.projects.length) { newProjectModal(); return; }
    openModal(`
      <div class="m-hd"><h3>شروع گفتگو در پروژه</h3><button class="sb-icon" id="mv-x" style="width:30px;height:30px">${IC.x}</button></div>
      <div class="m-bd"><p style="margin-bottom:8px">پروژه‌ای را انتخاب کن؛ پیام بعدی تو داخل همان پروژه ذخیره می‌شود و توضیحات و ورک‌اسپیس پروژه به ایجنت داده می‌شود.</p>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${S.projects.map(p => `<button class="mi" data-pid="${esc(p.id)}" style="border:1px solid var(--border-soft)"><span style="width:16px;height:16px;display:inline-flex">${IC[p.emoji] || IC.folder}</span><span class="wrap">${esc(p.name)}</span></button>`).join('')}
        </div>
      </div>`, m => {
      $('#mv-x', m).onclick = closeModal;
      $$('.mi[data-pid]', m).forEach(b => b.onclick = () => {
        closeModal();
        S.activeChatId = null; S.pendingProject = b.dataset.pid;
        save(); renderSidebar(); go('home');
        const inp = $('#home-input'); if (inp) { inp.value = ''; syncComposer('home'); setTimeout(() => inp.focus(), 60); }
      });
    });
  };

  /* ============================================================
     boot init
  ============================================================ */
  async function initDesktop() {
    // brand in sidebar
    const sb = $('#sidebar');
    if (sb && !sb.querySelector('.zz-brand')) {
      const b = document.createElement('div'); b.className = 'zz-brand';
      b.innerHTML = `<span class="zz-name">Zuzo</span><img src="../assets/zuzo-mark-64.png" alt="Zuzo">`;
      sb.prepend(b);
    }
    window.ZZ && window.ZZ.bindStopButton();
    window.addEventListener('beforeunload', () => {
      try { if (HASZ) Z.storeSet(JSON.parse(JSON.stringify({ ...S, chats: S.chats.filter(c => !c.priv) }))); } catch (e) {}
    });
    // library upload uses real file dialog
    const lu = $('#lib-upload'); if (lu) lu.onclick = addLibraryFilesFromDialog;
    // image viewer buttons
    const prevBtn = $('#iv-prev');
    if (prevBtn) prevBtn.onclick = () => { if (!ivList.length) return; ivIdx = (ivIdx - 1 + ivList.length) % ivList.length; renderIV(); };
    const nextBtn = $('#iv-next');
    if (nextBtn) nextBtn.onclick = () => { if (!ivList.length) return; ivIdx = (ivIdx + 1) % ivList.length; renderIV(); };
    const save = $('#iv-save');
    if (save) save.onclick = async () => {
      const it = ivList[ivIdx]; if (!it) return;
      try {
        const blob = await ivBlob(it);
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = it.name.replace(/\.\w+$/, '') + (/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(it.name) ? '' : '.img'); a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      } catch (e) { toast('ذخیره تصویر نشد'); }
    };
    const copyBtn = $('#iv-copy-img') || $('#iv-copy');
    if (copyBtn) copyBtn.onclick = async () => {
      const it = ivList[ivIdx]; if (!it) return;
      try {
        const blob = await ivBlob(it);
        const png = await blobToPng(blob);
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); toast('تصویر کپی شد');
      } catch (e) { toast('کپی تصویر ممکن نشد'); }
    };
    await applyModelNames();
    renderSettings('general');
    go('home');
  }

  async function start() {
    try { if (window.__bootDone) await window.__bootDone; } catch (e) { console.warn('boot error', e); }
    try { await initDesktop(); } catch (e) { console.error('init error', e); }
    try {
      if (HASZ && S && S.server && Z.serverSet) {
        await Z.serverSet({ url: S.server.url, token: S.server.token, autoConnect: !!S.server.autoConnect });
      }
    } catch (e) {}
    try {
      if (HASZ && S && S.server && S.server.autoConnect && S.server.token && Z.serverConnect) {
        const r = await Z.serverConnect({ url: S.server.url, token: S.server.token });
        if (r && r.ok) { S.server.connected = true; S.server.name = r.name || 'Zuzo Server'; }
        else S.server.connected = false;
        save();
      }
    } catch (e) { console.warn('server auto-connect failed', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
  else setTimeout(start, 0);
})();
