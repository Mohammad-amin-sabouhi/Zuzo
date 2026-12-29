/* Zuzo — Mouse agent page (DeskDive engine).
   Chat-style page: talk to Mouse, it performs the task visibly on the desktop.
   Loaded after features.js. */
(function () {
  'use strict';
  const Z = window.zuzo || null;
  const HASZ = !!Z;

  function isEn() { return !!(S && S.settings && S.settings.lang === 'English'); }
  function T(fa, en) { return isEn() ? en : fa; }
  function esc2(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function $(id) { return document.getElementById(id); }

  const DEFAULT_MOUSE = { endpoint: 'http://127.0.0.1:11434', kind: 'ollama', providerName: 'Ollama', model: '', apiKey: '', task: '', chat: [] };
  function mouseState() {
    if (!S) return Object.assign({}, DEFAULT_MOUSE);
    S.mouse = Object.assign({}, DEFAULT_MOUSE, S.mouse || {});
    if (!Array.isArray(S.mouse.chat)) S.mouse.chat = [];
    return S.mouse;
  }
  function accent() { return /^#[0-9a-f]{6}$/i.test((S && S.appearance && S.appearance.accent) || '') ? S.appearance.accent : '#1d9bf0'; }
  function charColor() { return (window.zzCharColor && window.zzCharColor()) || '#f5f2ef'; }

  const RECOMMENDED = [
    { id: 'qwen3-vl:8b', size: '5.2 GB', fa: 'بهترین تعادل سرعت و دقت برای کنترل صفحه', en: 'Best balance of speed and accuracy for screen control' },
    { id: 'qwen2.5vl:7b', size: '6.0 GB', fa: 'دقت خوب در خواندن متن صفحه', en: 'Strong at reading text on screen' },
    { id: 'gemma3:4b', size: '3.3 GB', fa: 'سبک و سریع', en: 'Light and fast' },
    { id: 'llama3.2-vision:11b', size: '7.9 GB', fa: 'دقت بالا، نیاز به رم بیشتر', en: 'High accuracy, needs more RAM' },
    { id: 'moondream', size: '1.7 GB', fa: 'خیلی سبک، دقت کمتر', en: 'Very light, lower accuracy' },
  ];

  /* ---------- extra i18n entries (Persian -> English) ---------- */
  if (typeof addEn === 'function') {
    addEn({
      'ایجنت موس': 'Mouse agent',
      'Zuzo به‌جای تو ماوس و کیبورد را کنترل می‌کند؛ مثل DeskDive': 'Zuzo controls the mouse and keyboard for you, like DeskDive',
      'آماده نیست': 'Not started',
      'برای شروع یک کار بنویس و دکمه «شروع» را بزن': 'Write a task and press “Start”',
      'در حال آماده‌سازی…': 'Starting…',
      'آماده': 'Ready',
      'یک کار بنویس و شروع کن': 'Write a task and start',
      'در حال انجام کار…': 'Working on the task…',
      'منتظر تأیید تو…': 'Waiting for your confirmation…',
      'تمام شد': 'Task finished',
      'کار تمام شد.': 'The task finished.',
      'کار تمام شد ✓': 'Task finished ✓',
      'مدل محلی': 'Local model',
      'مدل‌های نصب‌شده روی این کامپیوتر پیدا می‌شوند؛ یکی را انتخاب کن یا مدل جدید نصب کن': 'Installed models on this computer are found here; pick one or install a new model',
      'بازرسی دوباره': 'Scan again',
      'در حال جست‌وجوی مدل‌های محلی…': 'Looking for local models…',
      'هیچ سرور مدل محلی روشن نیست': 'No local model server is running',
      'اول Ollama را نصب یا راه‌اندازی کن': 'Install or start Ollama first',
      'نصب سریع Ollama': 'Quick-install Ollama',
      'راه‌اندازی Ollama': 'Start Ollama',
      'Ollama نصب است ولی سرور آن روشن نیست': 'Ollama is installed but its server is not running',
      'Ollama نصب نیست. با یک کلیک نصبش کن': 'Ollama is not installed. Install it with one click',
      'Ollama پیدا شد': 'Ollama found',
      'در حال دانلود Ollama…': 'Downloading Ollama…',
      'در حال نصب Ollama…': 'Installing Ollama…',
      'در حال راه‌اندازی Ollama…': 'Starting Ollama…',
      'Ollama آماده شد': 'Ollama is ready',
      'نصب Ollama ناموفق بود': 'Ollama install failed',
      'در حال اجرا': 'Running',
      'سرور روشن': 'Server on',
      'سرور خاموش': 'Server off',
      'نصب‌شده': 'Installed',
      'نصب نیست': 'Not installed',
      'مدل‌ها': 'Models',
      'هیچ مدلی نصب نیست': 'No model is installed',
      'مدل‌های پیشنهادی برای Mouse': 'Suggested models for Mouse',
      'این مدل‌ها تصویر صفحه را می‌بینند و برای کنترل دسکتاپ مناسب‌اند': 'These models can see the screen and are good for desktop control',
      'نصب': 'Install',
      'انتخاب شد': 'Selected',
      'انتخاب': 'Select',
      'در حال نصب مدل…': 'Installing model…',
      'مدل آماده شد': 'Model is ready',
      'نصب مدل ناموفق بود': 'Model install failed',
      'بدون قابلیت تصویر': 'No vision',
      'بینایی': 'Vision',
      'مدل‌های LM Studio، Jan و بقیه را از خود آن برنامه نصب کن؛ Mouse از آن‌ها استفاده می‌کند': 'Install models for LM Studio, Jan and others inside those apps; Mouse can use them',
      'کار برای Mouse': 'Task for Mouse',
      'به‌سادگی بنویس چه کاری انجام دهد؛ مثلاً: Notepad را باز کن و متن سلام را تایپ کن': 'Describe what to do; for example: Open Notepad and type hello',
      'مثلاً: Notepad را باز کن و بنویس سلام': 'For example: Open Notepad and type hello',
      'شروع': 'Start',
      'در حال اجرا…': 'Running…',
      'توقف': 'Stop',
      'متوقف شد': 'Paused',
      'اگر ماوس یا کیبورد را حرکت بدهی، کار متوقف می‌شود و از تو می‌پرسد ادامه بدهد یا نه': 'If you move the mouse or keyboard, the task stops and asks whether to continue',
      'ادامه بده': 'Continue',
      'چون تو ماوس یا کیبورد را حرکت دادی متوقف شد': 'Stopped because you moved the mouse or keyboard',
      'چون پیشرفتی ندید متوقف شد': 'Stopped because it saw no progress',
      'چون تصویر صفحه قطع شد متوقف شد': 'Stopped because the screen capture was lost',
      'کار متوقف شد': 'The task was paused',
      'ادامه بدهم؟': 'Should I continue?',
      'یک کار برای Mouse بنویس…': 'Write a task for Mouse…',
      'ارسال': 'Send',
      'Stop the current task first': 'Stop the current task first',
      'یک مدل انتخاب کن': 'Select a model first',
      'اول یک کار بنویس': 'Write a task first',
      'انتخاب مدل': 'Choose model',
      'موتور Mouse دارد راه می‌افتد': 'The Mouse engine is starting',
      'Mouse دارد به‌جای تو صفحه را کنترل می‌کند': 'Mouse is controlling the screen for you',
      'در کارت DeskDive روی صفحه تأیید کن': 'Confirm in the DeskDive card on your screen',
      'اگر مشکل ادامه داشت، دوباره شروع کن': 'If the problem continues, start again',
      'مدل در دسترس نیست. مطمئن شو Ollama یا سرور مدل روشن است.': 'The model is not reachable. Make sure Ollama or the model server is running.',
      'کار شروع نشد. دوباره تلاش کن.': 'The task did not start. Try again.',
      'موتور Mouse راه نیفتاد': 'The Mouse engine did not start',
      'موتور Mouse پیدا نشد': 'Mouse engine was not found',
      'تنظیمات مدل درست نیست': 'The model settings are not valid',
      'نشست بسته شد.': 'The session was closed.',
      'خطای اجرا در موتور Mouse.': 'Runtime error in the Mouse engine.',
      'خطای نامشخص': 'Unknown error',
      'خطا': 'Error',
      'در حال ادامه…': 'Continuing…',
      'متوقف شد': 'Stopped',
      'موتور Mouse برای اجرای کارها باید روشن باشد. یک کار بنویس تا شروع کند.': 'The Mouse engine starts when you send a task.',
      'مدل Mouse': 'Mouse model',
      'یکی از مدل‌های نصب‌شده را انتخاب کن': 'Pick one of the installed models',
      'هیچ سرور مدل محلی روشن نیست. در تنظیمات Mouse مدل نصب یا سرور را روشن کن.': 'No local model server is running. Install a model or start a server in Mouse settings.',
      'تنظیمات Mouse': 'Mouse settings',
      'مدل‌های نصب‌شده روی این کامپیوتر؛ یکی را انتخاب کن یا مدل جدید نصب کن': 'Installed models on this computer; pick one or install a new model',
      'سرور سفارشی و کلید API': 'Custom server and API key',
      'برای سرورهای سازگار با OpenAI یا Ollama روی آدرس دیگر؛ کلید API به‌صورت امن ذخیره می‌شود': 'For OpenAI-compatible or Ollama servers on another address; the API key is stored securely',
      'Endpoint و نوع سرور': 'Endpoint and server type',
      'مثلاً Ollama روی http://127.0.0.1:11434 یا یک سرویس سازگار با OpenAI': 'For example Ollama at http://127.0.0.1:11434 or an OpenAI-compatible service',
      'آدرس سرور': 'Server address',
      'نوع سرور': 'Server type',
      'کلید API': 'API key',
      'برای سرورهای سازگار با OpenAI؛ اختیاری': 'For OpenAI-compatible servers; optional',
      'ذخیره و بازرسی': 'Save & scan',
      'نصب یا راه‌اندازی Ollama برای اجرای مدل‌های محلی': 'Install or start Ollama to run local models',
      'در حال بررسی Ollama…': 'Checking Ollama…',
      'مدل‌های پیشنهادی برای Mouse': 'Suggested models for Mouse',
      'این مدل‌ها تصویر صفحه را می‌بینند و برای کنترل دسکتاپ مناسب‌اند': 'These models can see the screen and are good for desktop control',
      'در حال بارگذاری…': 'Loading…',
      'Ollama آماده است و سرور آن روشن است': 'Ollama is ready and its server is running',
      'برای نصب مدل پیشنهادی، اول Ollama را روشن کن.': 'Start Ollama first to install a suggested model.',
      'تلاش دوباره': 'Try again',
      'اگر مدلی نصب نیست، از بخش Ollama نصبش کن یا سرور سفارشی را تنظیم کن.': 'If no model is installed, install one in the Ollama section or set up a custom server.',
    });
  }

  /* ---------- module state ---------- */
  const MD = {
    status: null,
    detect: null,
    detecting: false,
    install: null,
    pulls: {},
    menuOpen: false,
    bound: false,
    taskStartedAt: 0,
    timer: null,
  };

  function currentSel() {
    const m = mouseState();
    return { endpoint: m.endpoint, kind: m.kind, providerName: m.providerName, model: m.model, apiKey: m.apiKey || '' };
  }

  function saveMouse(patch) {
    S.mouse = Object.assign({}, DEFAULT_MOUSE, S.mouse || {}, patch || {});
    if (!Array.isArray(S.mouse.chat)) S.mouse.chat = [];
    if (typeof save === 'function') save();
  }
  function saveChat() { if (S && S.mouse) { try { save(); } catch (e) {} } }

  /* ---------- phase text ---------- */
  function errorText(st) {
    const raw = String((st && st.error) || '');
    if (/refused|10061|transport|brain/i.test(raw)) return T('مدل در دسترس نیست. مطمئن شو Ollama یا سرور مدل روشن است.', 'The model is not reachable. Make sure Ollama or the model server is running.');
    if (raw === 'not_started' || raw === 'session_unavailable') return T('کار شروع نشد. دوباره تلاش کن.', 'The task did not start. Try again.');
    if (raw === 'daemon_start') return T('موتور Mouse راه نیفتاد', 'The Mouse engine did not start');
    if (raw === 'no_engine') return T('موتور Mouse پیدا نشد', 'Mouse engine was not found');
    if (raw === 'bad_config') return T('تنظیمات مدل درست نیست', 'The model settings are not valid');
    if (raw === 'bad_api_key') return T('کلید API درست نیست', 'The API key is not valid');
    if (raw === 'credential_failed') return T('ذخیره کلید API ناموفق بود', 'Could not store the API key');
    if (raw === 'terminated') return T('نشست بسته شد.', 'The session was closed.');
    if (raw === 'runtime') return T('خطای اجرا در موتور Mouse.', 'Runtime error in the Mouse engine.');
    if (raw === 'no_task') return T('کاری برای ادامه وجود ندارد', 'There is no task to continue');
    if (raw === 'not_running') return T('موتور Mouse روشن نیست', 'The Mouse engine is not running');
    if (raw === 'resume_failed') return T('ادامه کار ممکن نشد', 'Could not resume the task');
    if (raw === 'empty_task') return T('اول یک کار بنویس', 'Write a task first');
    if (raw === 'client_start') return T('اجرای کار شروع نشد', 'Could not start the task');
    if (raw === 'daemon_exited') return T('موتور Mouse بسته شد', 'The Mouse engine stopped');
    if (raw === 'bad_endpoint') return T('آدرس سرور مدل درست نیست', 'The model server address is not valid');
    if (raw === 'bad_model') return T('نام مدل درست نیست', 'The model name is not valid');
    if (raw === 'busy') return T('یک دانلود دیگر در حال انجام است', 'Another download is already running');
    if (raw === 'download') return T('دانلود Ollama ناموفق بود', 'Ollama download failed');
    if (raw === 'install') return T('نصب Ollama ناموفق بود', 'Ollama install failed');
    if (raw === 'start') return T('راه‌اندازی Ollama ناموفق بود', 'Starting Ollama failed');
    return raw || T('خطای نامشخص', 'Unknown error');
  }
  function pauseReason(cause) {
    const c = String(cause || '');
    if (c === 'physical_takeover' || c === 'external_input') return T('چون تو ماوس یا کیبورد را حرکت دادی متوقف شد', 'Stopped because you moved the mouse or keyboard');
    if (c === 'no_progress') return T('چون پیشرفتی ندید متوقف شد', 'Stopped because it saw no progress');
    if (c === 'monitor_lost') return T('چون تصویر صفحه قطع شد متوقف شد', 'Stopped because the screen capture was lost');
    if (c.indexOf('review') === 0) return T('منتظر تأیید تو است', 'It is waiting for your confirmation');
    return T('کار متوقف شد', 'The task was paused');
  }
  function phaseText(st) {
    const ph = (st && st.phase) || 'stopped';
    if (ph === 'paused') return T('متوقف شد', 'Paused');
    if (ph === 'error') return T('خطا', 'Error');
    switch (ph) {
      case 'starting': return T('در حال آماده‌سازی…', 'Starting…');
      case 'idle': return T('آماده', 'Ready');
      case 'running': return T('در حال انجام کار…', 'Working on the task…');
      case 'reviewing': return T('منتظر تأیید تو…', 'Waiting for your confirmation…');
      case 'done': return T('تمام شد', 'Task finished');
      default: return T('آماده نیست', 'Not started');
    }
  }
  function phaseSub(st) {
    const ph = (st && st.phase) || 'stopped';
    if (ph === 'paused') return pauseReason(st && st.pauseCause);
    if (ph === 'error') return errorText(st);
    switch (ph) {
      case 'starting': return T('موتور Mouse دارد راه می‌افتد', 'The Mouse engine is starting');
      case 'idle': return T('یک کار بنویس و شروع کن', 'Write a task and start');
      case 'running': return T('Mouse دارد به‌جای تو صفحه را کنترل می‌کند', 'Mouse is controlling the screen for you');
      case 'reviewing': return T('در کارت DeskDive روی صفحه تأیید کن', 'Confirm in the DeskDive card on your screen');
      case 'done': return T('کار تمام شد.', 'The task finished.');
      default: return T('برای شروع یک کار بنویس و دکمه «شروع» را بزن', 'Write a task and press “Start”');
    }
  }
  function moodFor(st) {
    const ph = (st && st.phase) || 'stopped';
    if (ph === 'paused') return 'wow';
    if (ph === 'error') return 'sad';
    if (ph === 'done') return 'happy';
    if (ph === 'running' || ph === 'reviewing' || ph === 'starting') return 'think';
    return 'idle';
  }
  function isActivePhase(ph) { return ph === 'running' || ph === 'reviewing' || ph === 'starting'; }

  /* ---------- chat messages (persisted in state) ---------- */
  function chatList() { return mouseState().chat; }
  function lastLive() {
    const list = chatList();
    for (let i = list.length - 1; i >= 0; i--) { if (list[i].role === 'assistant') return list[i].live ? list[i] : null; }
    return null;
  }
  function pushMsg(m) {
    const list = chatList();
    list.push(Object.assign({ at: Date.now() }, m));
    if (list.length > 80) S.mouse.chat = list.slice(-80);
    saveChat();
  }
  function finalizeLive(ph, st) {
    const m = lastLive(); if (!m) return;
    m.live = false;
    if (ph === 'done') m.text = T('کار تمام شد ✓', 'Task finished ✓');
    else if (ph === 'paused') m.text = pauseReason(st && st.pauseCause);
    else if (ph === 'error') m.text = T('خطا: ', 'Error: ') + errorText(st);
    else if (ph === 'stopped') m.text = T('متوقف شد', 'Stopped');
    else if (!m.text) m.text = phaseText(st);
    saveChat();
  }
  function updateLiveText(ph) {
    const m = lastLive(); if (!m) return;
    if (ph === 'running') m.text = T('در حال انجام کار…', 'Working on the task…');
    else if (ph === 'starting') m.text = T('در حال آماده‌سازی…', 'Starting…');
    else if (ph === 'reviewing') m.text = T('منتظر تأیید تو…', 'Waiting for your confirmation…');
  }

  /* ---------- page skeleton ---------- */
  function ensurePage() {
    const root = $('mouse-root');
    if (!root) return null;
    if (!root.dataset.built) {
      root.innerHTML = `
        <div class="zz-mch-hd">
          <div class="zz-mch-char" id="zm-char"></div>
          <div class="zz-mch-info">
            <div class="zz-mch-name"><span>Mouse</span><span class="zz-mouse-dot idle" id="zm-dot"></span><b id="zm-phase"></b><span class="zz-mch-elapsed" id="zm-elapsed"></span></div>
            <div class="zz-mch-sub" id="zm-sub"></div>
            <div class="zz-mch-badges"><span class="zz-mch-engine" id="zm-engine"></span></div>
          </div>
          <button type="button" class="sb-icon zz-mch-clear" id="zm-clear" title="${T('پاک کردن گفتگو', 'Clear chat')}"><svg class="ic" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button>
          <button type="button" class="sb-icon zz-mch-key" id="zm-set-btn" title="${T('تنظیمات Mouse', 'Mouse settings')}">${IC.gear}</button>
          <button type="button" class="btn ghost zz-mch-model" id="zm-model-btn" title="${T('انتخاب مدل', 'Choose model')}"></button>
        </div>
        <div class="zz-mch-engine-warn" id="zm-engine-warn" style="display:none"></div>
        <div class="zz-mch-scroll" id="zm-scroll"><div class="zz-mch-stream" id="zm-stream"></div></div>
        <div class="zz-mch-comp">
          <div class="zz-mch-inner">
            <div id="zm-pause"></div>
            <div class="input-box zz-mch-box">
              <button class="model-chip" id="zm-model-chip" type="button" title="${T('انتخاب مدل', 'Choose model')}"><span id="zm-model-name">${T('انتخاب مدل', 'Choose model')}</span><svg class="ic" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
              <textarea class="txt" id="zm-task-inp" rows="1" dir="auto" placeholder="${esc2(T('یک کار برای Mouse بنویس…', 'Write a task for Mouse…'))}"></textarea>
              <button class="ib-btn" id="zm-mic" type="button" title="${T('دیکته', 'Dictate')}"><svg class="ic" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
              <button class="ib-btn zz-mch-pause" id="zm-pause-btn" type="button" title="${T('مکث', 'Pause')}"><svg class="ic" viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor" stroke="none"/></svg></button>
              <button class="ib-btn zz-mch-stop" id="zm-stop" type="button" title="${T('توقف', 'Stop')}"><svg class="ic" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/></svg></button>
              <button class="ib-btn ib-send" id="zm-send" type="button" title="${T('ارسال', 'Send')}"><svg class="ic" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
            </div>
            <div class="zz-mch-hint">${T('اگر ماوس یا کیبورد را حرکت بدهی، کار متوقف می‌شود و از تو می‌پرسد ادامه بدهد یا نه', 'If you move the mouse or keyboard, the task stops and asks whether to continue')}</div>
          </div>
        </div>
        <div id="zm-models" class="zm-pop"></div>`;
      root.dataset.built = '1';
      const inp = $('zm-task-inp');
      if (inp) {
        inp.addEventListener('input', () => { syncComposer(); });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); onSend(); } });
      }
      const micB = $('zm-mic'); if (micB) micB.onclick = () => { if (window.zzDictateTo) window.zzDictateTo('#zm-task-inp', 'mouse'); };
      const send = $('zm-send'); if (send) send.onclick = onSend;
      const stop = $('zm-stop'); if (stop) stop.onclick = onStop;
      const pauseB = $('zm-pause-btn'); if (pauseB) pauseB.onclick = onPause;
      const clearB = $('zm-clear'); if (clearB) clearB.onclick = onClearChat;
      const mb = $('zm-model-btn'); if (mb) mb.onclick = e => { e.stopPropagation(); toggleMenu(); };
      const sb = $('zm-set-btn'); if (sb) sb.onclick = e => { e.stopPropagation(); closeMenu(); if (typeof go === 'function') go('settings'); if (typeof renderSettings === 'function') renderSettings('mouse'); };
      const mc = $('zm-model-chip'); if (mc) mc.onclick = e => { e.stopPropagation(); toggleMenu(); };
      document.addEventListener('click', e => {
        if (!MD.menuOpen) return;
        const pop = $('zm-models');
        if (pop && pop.contains(e.target)) return;
        if (e.target.closest && e.target.closest('#zm-model-btn,#zm-model-chip,#zm-set-btn')) return;
        closeMenu();
      });
      renderChar();
    }
    return root;
  }

  function renderChar() {
    const box = $('zm-char'); if (!box) return;
    if (!box.firstChild) {
      box.innerHTML = `<agent-buddy color="${esc2(charColor())}" mood="idle" style="width:84px"></agent-buddy><span class="zz-mouse-ring"></span>`;
    }
    const ab = box.querySelector('agent-buddy');
    if (ab) { ab.setAttribute('color', charColor()); }
  }

  function syncComposer() {
    const inp = $('zm-task-inp'), send = $('zm-send'), stop = $('zm-stop'), pauseB = $('zm-pause-btn');
    const st = MD.status || { phase: 'stopped' };
    const ph = st.phase || 'stopped';
    if (inp) { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 140) + 'px'; }
    if (send) send.style.display = (inp && inp.value.trim()) ? 'inline-flex' : 'none';
    if (stop) stop.style.display = isActivePhase(ph) ? 'inline-flex' : 'none';
    if (pauseB) pauseB.style.display = (ph === 'running' || ph === 'reviewing') ? 'inline-flex' : 'none';
  }
  function startElapsed() {
    MD.taskStartedAt = Date.now();
    if (MD.timer) clearInterval(MD.timer);
    MD.timer = setInterval(renderElapsed, 1000);
    renderElapsed();
  }
  function stopElapsed() {
    if (MD.timer) { clearInterval(MD.timer); MD.timer = null; }
    MD.taskStartedAt = 0;
    renderElapsed();
  }
  function renderElapsed() {
    const el = $('zm-elapsed'); if (!el) return;
    if (!MD.taskStartedAt) { el.textContent = ''; return; }
    const s = Math.max(0, Math.floor((Date.now() - MD.taskStartedAt) / 1000));
    el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function toggleMenu() { if (MD.menuOpen) closeMenu(); else openMenu(); }
  function openMenu() {
    if (typeof window.zzOpenModelPicker === 'function') {
      const anchor = $('zm-model-btn') || $('zm-model-chip');
      window.zzOpenModelPicker({ anchor, mode: 'mouse' });
      return;
    }
    if (!MD.menuOpen) {
      if (typeof closeMenus === 'function') closeMenus();
      MD.menuOpen = true;
      renderModels();
      const pop = $('zm-models'); if (pop) pop.classList.add('open');
    }
  }
  function closeMenu() {
    MD.menuOpen = false;
    const pop = $('zm-models'); if (pop) pop.classList.remove('open');
  }

  function renderStatus() {
    const st = MD.status || { phase: 'stopped', engine: HASZ };
    const ph = st.phase || 'stopped';
    const box = $('zm-char');
    if (box) {
      box.classList.toggle('on', isActivePhase(ph));
      box.classList.remove('paused', 'error', 'done');
      if (ph === 'paused') box.classList.add('paused');
      else if (ph === 'error') box.classList.add('error');
      else if (ph === 'done') box.classList.add('done');
      const ab = box.querySelector('agent-buddy');
      if (ab) { ab.setAttribute('color', charColor()); const mood = moodFor(st); if (ab.getAttribute('mood') !== mood) ab.setAttribute('mood', mood); }
    }
    const phEl = $('zm-phase'); if (phEl) phEl.textContent = phaseText(st);
    const sub = $('zm-sub'); if (sub) sub.textContent = phaseSub(st);
    const dot = $('zm-dot'); if (dot) dot.className = 'zz-mouse-dot ' + (ph === 'paused' ? 'paused' : ph === 'error' ? 'error' : ph === 'done' ? 'done' : isActivePhase(ph) ? 'running' : 'idle');
    const label = st.model || mouseState().model || T('انتخاب مدل', 'Choose model');
    const nm = $('zm-model-name'); if (nm) nm.textContent = label;
    const mb = $('zm-model-btn'); if (mb) mb.innerHTML = `<svg class="ic" viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v4"/></svg><span dir="ltr">${esc2(label)}</span>`;
    const eng = $('zm-engine');
    if (eng) {
      const ok = st.engine !== false;
      eng.className = 'zz-mch-engine ' + (ok ? 'ok' : 'off');
      eng.textContent = ok ? T('موتور آماده', 'Engine ready') : T('موتور پیدا نشد', 'Engine missing');
    }
    const warn = $('zm-engine-warn');
    if (warn) {
      const missing = st.engine === false;
      warn.style.display = missing ? 'flex' : 'none';
      if (missing) warn.innerHTML = `<span>${T('موتور Mouse (deskdive.exe) پیدا نشد. برنامه را دوباره نصب کن یا پوشه resources/deskdive را بررسی کن.', 'The Mouse engine (deskdive.exe) was not found. Reinstall the app or check the resources/deskdive folder.')}</span>`;
    }
    if (isActivePhase(ph) && !MD.taskStartedAt) startElapsed();
    if (!isActivePhase(ph) && MD.taskStartedAt) stopElapsed();
    renderElapsed();
    renderPause();
    syncComposer();
  }

  function renderPause() {
    const box = $('zm-pause'); if (!box) return;
    const st = MD.status || {};
    if (st.phase === 'error') {
      box.innerHTML = `
        <div class="zz-mouse-pause zz-mouse-error" id="zm-error-card">
          <div class="zz-mouse-pause-ic">!</div>
          <div class="zz-mouse-pause-txt">
            <div class="zz-pause-title">${esc2(T('کار با خطا متوقف شد', 'The task stopped with an error'))}</div>
            <div class="zz-pause-q">${esc2(errorText(st))}</div>
          </div>
          <div class="zz-mouse-pause-actions">
            <button type="button" class="btn primary" id="zm-retry">${T('تلاش دوباره', 'Try again')}</button>
            <button type="button" class="btn ghost" id="zm-err-close">${T('بستن', 'Dismiss')}</button>
          </div>
        </div>`;
      const r = $('zm-retry'); if (r) r.onclick = onRetry;
      const c = $('zm-err-close'); if (c) c.onclick = () => { MD.status = Object.assign({}, MD.status || {}, { phase: 'stopped', error: '' }); renderStatus(); };
      return;
    }
    if (st.phase !== 'paused') { box.innerHTML = ''; return; }
    const canCont = st.canContinue !== false;
    box.innerHTML = `
      <div class="zz-mouse-pause" id="zm-pause-card">
        <div class="zz-mouse-pause-ic">!</div>
        <div class="zz-mouse-pause-txt">
          <div class="zz-pause-title">${esc2(pauseReason(st.pauseCause))}</div>
          <div class="zz-pause-q">${esc2(canCont ? T('ادامه بدهم؟', 'Should I continue?') : T('برای شروع کار جدید، یک کار بنویس.', 'Write a new task to start again.'))}</div>
        </div>
        <div class="zz-mouse-pause-actions">
          ${canCont ? `<button type="button" class="btn primary" id="zm-continue">${T('ادامه بده', 'Continue')}</button>` : ''}
          <button type="button" class="btn ghost" id="zm-pause-stop">${T('توقف', 'Stop')}</button>
        </div>
      </div>`;
    const c = $('zm-continue'); if (c) c.onclick = onContinue;
    const s = $('zm-pause-stop'); if (s) s.onclick = onStop;
  }

  function renderStream() {
    const st = $('zm-stream'); if (!st) return;
    const list = chatList();
    const sc = $('zm-scroll');
    if (!list.length) {
      const examples = [
        T('Notepad را باز کن و متن سلام را تایپ کن', 'Open Notepad and type hello'),
        T('مرورگر را باز کن و به example.com برو', 'Open the browser and go to example.com'),
        T('پوشه Downloads را در File Explorer باز کن', 'Open the Downloads folder in File Explorer'),
      ];
      st.innerHTML = `<div class="zz-mch-empty">
        <div class="zz-mch-empty-ic"><span class="zm-av-char"></span></div>
        <div class="t">${T('موتور Mouse برای اجرای کارها باید روشن باشد. یک کار بنویس تا شروع کند.', 'The Mouse engine starts when you send a task.')}</div>
        <div class="d">${T('به‌سادگی بنویس چه کاری انجام دهد؛ مثلاً:', 'Describe what to do; for example:')}</div>
        <div class="zz-mch-examples">${examples.map(x => `<button type="button" class="zz-mch-example" data-zm-example="${esc2(x)}">${esc2(x)}</button>`).join('')}</div>
      </div>`;
      st.querySelectorAll('[data-zm-example]').forEach(b => b.onclick = () => {
        const inp = $('zm-task-inp'); if (!inp) return;
        inp.value = b.dataset.zmExample; inp.focus(); syncComposer();
      });
      return;
    }
    const tm = m => { if (!m.at) return ''; try { return new Date(m.at).toLocaleTimeString(isEn() ? 'en-US' : 'fa-IR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
    st.innerHTML = list.map((m, i) => {
      if (m.role === 'user') {
        return `<div class="msg user"><div class="avatar">${esc2((S && S.userName || 'A')[0].toUpperCase())}</div><div class="body" dir="auto"><div class="bub">${esc2(m.text)}</div><div class="zz-mch-msg-meta"><span>${esc2(tm(m))}</span></div></div></div>`;
      }
      if (m.live) {
        return `<div class="msg grok zz-mch-live" data-i="${i}"><div class="avatar bare"><span class="zm-av-char"></span></div><div class="body"><div class="bub"><span class="zz-status"><i></i><span>${esc2(m.text || T('در حال انجام کار…', 'Working on the task…'))}</span></span></div></div></div>`;
      }
      const isErr = /^خطا:|^Error:/.test(String(m.text || ''));
      return `<div class="msg grok${isErr ? ' zz-mch-err' : ''}" data-i="${i}"><div class="avatar bare"><span class="zm-av-char"></span></div><div class="body"><div class="bub" dir="auto">${esc2(m.text)}</div><div class="zz-mch-msg-meta"><span>${esc2(tm(m))}</span><button type="button" class="zz-mch-copy" data-zm-copy="${i}" title="${T('کپی', 'Copy')}">${T('کپی', 'Copy')}</button></div></div></div>`;
    }).join('');
    st.querySelectorAll('[data-zm-copy]').forEach(b => b.onclick = async () => {
      const m = list[+b.dataset.zmCopy]; if (!m) return;
      try { await navigator.clipboard.writeText(String(m.text || '')); b.textContent = T('کپی شد', 'Copied'); setTimeout(() => { b.textContent = T('کپی', 'Copy'); }, 1200); } catch (e) {}
    });
    if (sc) sc.scrollTop = sc.scrollHeight;
  }

  /* ---------- model picker popup ---------- */
  function renderModels() {
    const box = $('zm-models'); if (!box) return;
    const d = MD.detect;
    const sel = currentSel();
    const providers = (d && d.providers) || [];
    const running = providers.filter(p => p.running);
    let html = `
      <div class="zm-pop-hd">
        <div><div class="t">${T('مدل Mouse', 'Mouse model')}</div>
        <div class="d">${T('یکی از مدل‌های نصب‌شده را انتخاب کن', 'Pick one of the installed models')}</div></div>
        <button type="button" class="btn ghost" id="zm-redetect" ${MD.detecting ? 'disabled' : ''}>${T('بازرسی دوباره', 'Scan again')}</button>
      </div>`;
    if (!d) html += `<div class="zz-hint" id="zm-scanning">${T('در حال جست‌وجوی مدل‌های محلی…', 'Looking for local models…')}</div>`;
    else if (!running.length) html += `<div class="zm-prov-note">${T('هیچ سرور مدل محلی روشن نیست. در تنظیمات Mouse مدل نصب یا سرور را روشن کن.', 'No local model server is running. Install a model or start a server in Mouse settings.')}</div>`;
    for (const p of running) {
      const models = p.models || [];
      html += `<div class="zm-prov" data-zm-prov="${esc2(p.endpoint + '|' + p.kind)}">
        <div class="zm-prov-hd">
          <b>${esc2(p.name === 'Custom' ? p.endpoint : p.name)}</b>
          <span class="zm-tag ok">${T('در حال اجرا', 'Running')}${p.version ? ' · ' + esc2(p.version) : ''}</span>
        </div>`;
      if (!models.length) {
        html += `<div class="zz-hint">${T('هیچ مدلی نصب نیست', 'No model is installed')}</div>`;
      } else {
        html += `<div class="zm-chips">` + models.map(m => {
          const on = sel.model === m.id && sel.endpoint === p.endpoint && sel.kind === p.kind;
          return `<button type="button" class="zz-chip-btn zm-model-chip ${on ? 'on' : ''}" data-zm-model="${esc2(m.id)}" data-zm-endpoint="${esc2(p.endpoint)}" data-zm-kind="${esc2(p.kind)}" data-zm-provider="${esc2(p.name)}">
            <span>${esc2(m.id)}</span>
            ${m.vision ? `<span class="zm-vis">${T('بینایی', 'Vision')}</span>` : `<span class="zm-vis warn">${T('بدون قابلیت تصویر', 'No vision')}</span>`}
            ${m.size ? `<span class="zm-size">${esc2(fmtSize(m.size))}</span>` : ''}
          </button>`;
        }).join('') + `</div>`;
      }
      html += `</div>`;
    }
    html += `<div class="zm-pop-foot"><button type="button" class="btn ghost" id="zm-open-settings">${IC.gear}<span>${T('تنظیمات Mouse', 'Mouse settings')}</span></button></div>`;
    box.innerHTML = html;

    const rd = $('zm-redetect'); if (rd) rd.onclick = () => detectModels(true);
    const os = $('zm-open-settings'); if (os) os.onclick = () => { closeMenu(); if (typeof go === 'function') go('settings'); if (typeof renderSettings === 'function') renderSettings('mouse'); };
    box.querySelectorAll('[data-zm-model]').forEach(el => {
      el.onclick = () => {
        const st = MD.status;
        if (st && (st.phase === 'running' || st.phase === 'reviewing' || st.phase === 'starting' || st.phase === 'paused')) {
          if (typeof toast === 'function') toast(T('اول کار را متوقف کن', 'Stop the task first'));
          return;
        }
        saveMouse({ endpoint: el.dataset.zmEndpoint, kind: el.dataset.zmKind, providerName: el.dataset.zmProvider, model: el.dataset.zmModel });
        MD.status = Object.assign({}, MD.status || { phase: 'stopped' }, { model: el.dataset.zmModel, endpoint: el.dataset.zmEndpoint, kind: el.dataset.zmKind });
        renderModels();
        renderStatus();
        if (typeof toast === 'function') toast((el.dataset.zmModel) + ' ' + T('انتخاب شد', 'selected'));
        closeMenu();
      };
    });
  }

  function fmtSize(n) {
    n = Number(n) || 0;
    if (!n) return '';
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(0) + ' MB';
    return (n / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  }
  function pullHTML(p) {
    const pct = p.percent == null ? null : Math.max(0, Math.min(100, p.percent));
    const txt = p.error ? esc2(String(p.error)) : p.cancelled ? T('لغو شد', 'Cancelled') : p.done ? T('مدل آماده شد', 'Model is ready') : (p.status ? esc2(statusFa(p.status)) : T('در حال نصب مدل…', 'Installing model…'));
    return `<div class="zm-prog"><i style="width:${pct == null ? 8 : pct}%"></i></div><div class="zm-prog-txt">${txt}${pct != null && !p.done && !p.error ? ' · ' + pct + '%' : ''}</div>`;
  }
  function statusFa(s) {
    if (/^pulling manifest/i.test(s)) return T('دریافت فهرست مدل…', 'Fetching manifest…');
    if (/verifying/i.test(s)) return T('بررسی فایل…', 'Verifying…');
    if (/writing manifest/i.test(s)) return T('نوشتن فهرست…', 'Writing manifest…');
    if (/^success/i.test(s)) return T('مدل آماده شد', 'Model is ready');
    if (/^pulling/i.test(s)) return T('در حال دانلود مدل…', 'Downloading model…');
    return s;
  }

  function renderMouseOllamaBox() {
    const box = $('zz-mouse-ollama-box'); if (!box) return;
    const d = MD.detect;
    const apps = (d && d.apps) || {};
    const ollamaApp = apps.ollama || { installed: false };
    const running = ((d && d.providers) || []).some(p => p.running && p.kind === 'ollama');
    const ins = MD.install;
    let html = '';
    if (ins && ins.phase !== 'done' && ins.phase !== 'error') {
      const pct = Number(ins.percent) || 0;
      const label = ins.phase === 'download' ? T('در حال دانلود Ollama…', 'Downloading Ollama…') + (pct ? ' ' + pct + '%' : '') : ins.phase === 'install' ? T('در حال نصب Ollama…', 'Installing Ollama…') : T('در حال راه‌اندازی Ollama…', 'Starting Ollama…');
      html = `<div class="zm-ollama-box" id="zm-ollama-box"><div class="zm-ollama-info"><b>Ollama</b><span>${label}</span></div>${ins.phase === 'download' ? `<div class="zm-prog wide"><i style="width:${pct}%"></i></div>` : ''}</div>`;
    } else if (ins && ins.phase === 'error') {
      html = `<div class="zm-ollama-box" id="zm-ollama-box"><div class="zm-ollama-info"><b>Ollama</b><span>${T('نصب Ollama ناموفق بود', 'Ollama install failed')}${ins.detail ? ' — ' + esc2(ins.detail) : ''}</span></div><button type="button" class="btn primary" id="zz-mouse-ollama-btn">${T('تلاش دوباره', 'Try again')}</button></div>`;
    } else if (ins && ins.phase === 'done') {
      html = `<div class="zm-ollama-box" id="zm-ollama-box"><div class="zm-ollama-info"><b>Ollama</b><span>${T('Ollama آماده شد', 'Ollama is ready')}</span></div></div>`;
    } else if (!d) {
      html = `<div class="zz-hint">${T('در حال بررسی Ollama…', 'Checking Ollama…')}</div>`;
    } else if (running) {
      html = `<div class="zm-ollama-box" id="zm-ollama-box"><div class="zm-ollama-info"><b>Ollama</b><span>${T('Ollama آماده است و سرور آن روشن است', 'Ollama is ready and its server is running')}</span></div><span class="zm-tag ok">${T('در حال اجرا', 'Running')}</span></div>`;
    } else if (ollamaApp.installed) {
      html = `<div class="zm-ollama-box" id="zm-ollama-box"><div class="zm-ollama-info"><b>Ollama</b><span>${T('Ollama نصب است ولی سرور آن روشن نیست', 'Ollama is installed but its server is not running')}</span></div><button type="button" class="btn" id="zz-mouse-ollama-btn">${T('راه‌اندازی Ollama', 'Start Ollama')}</button></div>`;
    } else {
      html = `<div class="zm-ollama-box" id="zm-ollama-box"><div class="zm-ollama-info"><b>Ollama</b><span>${T('Ollama نصب نیست. با یک کلیک نصبش کن', 'Ollama is not installed. Install it with one click')}</span></div><button type="button" class="btn primary" id="zz-mouse-ollama-btn">${T('نصب سریع Ollama', 'Quick-install Ollama')}</button></div>`;
    }
    box.innerHTML = html;
    const ob = $('zz-mouse-ollama-btn'); if (ob) ob.onclick = () => onInstallOllama();
  }

  function renderMouseSettingsModels() {
    const box = $('zz-mouse-models'); if (!box) return;
    const d = MD.detect;
    const sel = currentSel();
    const providers = (d && d.providers) || [];
    const running = providers.filter(p => p.running);
    let html = '';
    if (!d) html = `<div class="zz-hint">${T('در حال جست‌وجوی مدل‌های محلی…', 'Looking for local models…')}</div>`;
    else if (!running.length) html = `<div class="zz-hint">${T('هیچ سرور مدل محلی روشن نیست', 'No local model server is running')}</div>`;
    else {
      for (const p of running) {
        const models = p.models || [];
        html += `<div class="zm-prov" data-zm-prov="${esc2(p.endpoint + '|' + p.kind)}">
          <div class="zm-prov-hd"><b>${esc2(p.name === 'Custom' ? p.endpoint : p.name)}</b><span class="zm-tag ok">${T('در حال اجرا', 'Running')}${p.version ? ' · ' + esc2(p.version) : ''}</span></div>`;
        if (!models.length) html += `<div class="zz-hint">${T('هیچ مدلی نصب نیست', 'No model is installed')}</div>`;
        else html += `<div class="zm-chips">` + models.map(m => {
          const on = sel.model === m.id && sel.endpoint === p.endpoint && sel.kind === p.kind;
          return `<button type="button" class="zz-chip-btn zm-model-chip ${on ? 'on' : ''}" data-zz-mouse-model="${esc2(m.id)}" data-zz-mouse-endpoint="${esc2(p.endpoint)}" data-zz-mouse-kind="${esc2(p.kind)}" data-zz-mouse-provider="${esc2(p.name)}">
            <span>${esc2(m.id)}</span>
            ${m.vision ? `<span class="zm-vis">${T('بینایی', 'Vision')}</span>` : `<span class="zm-vis warn">${T('بدون قابلیت تصویر', 'No vision')}</span>`}
            ${m.size ? `<span class="zm-size">${esc2(fmtSize(m.size))}</span>` : ''}
          </button>`;
        }).join('') + `</div>`;
        html += `</div>`;
      }
    }
    box.innerHTML = html;
    box.querySelectorAll('[data-zz-mouse-model]').forEach(el => {
      el.onclick = () => {
        const st = MD.status;
        if (st && (st.phase === 'running' || st.phase === 'reviewing' || st.phase === 'starting' || st.phase === 'paused')) {
          if (typeof toast === 'function') toast(T('اول کار را متوقف کن', 'Stop the task first'));
          return;
        }
        saveMouse({ endpoint: el.dataset.zzMouseEndpoint, kind: el.dataset.zzMouseKind, providerName: el.dataset.zzMouseProvider, model: el.dataset.zzMouseModel });
        MD.status = Object.assign({}, MD.status || { phase: 'stopped' }, { model: el.dataset.zzMouseModel, endpoint: el.dataset.zzMouseEndpoint, kind: el.dataset.zzMouseKind });
        renderMouseSettingsModels();
        renderStatus();
        if (typeof toast === 'function') toast((el.dataset.zzMouseModel) + ' ' + T('انتخاب شد', 'selected'));
      };
    });
    const recBox = $('zz-mouse-rec'); if (!recBox) return;
    const ollama = running.find(p => p.kind === 'ollama');
    if (!ollama) { recBox.innerHTML = `<div class="zz-hint">${T('برای نصب مدل پیشنهادی، اول Ollama را روشن کن.', 'Start Ollama first to install a suggested model.')}</div>`; return; }
    const have = new Set((ollama.models || []).map(m => m.id));
    recBox.innerHTML = RECOMMENDED.map(r => {
      const installed = have.has(r.id) || [...have].some(x => x.startsWith(r.id + ':'));
      const pull = MD.pulls[r.id];
      const pulling = !!(pull && !pull.done);
      return `<div class="zm-rec-row" data-zm-rec="${esc2(r.id)}">
        <div class="zm-rec-inf"><b>${esc2(r.id)}</b><span class="zm-size">${esc2(r.size)}</span><div class="zz-hint">${T(r.fa, r.en)}</div></div>
        <div class="zm-rec-act">
          ${installed && !pulling
            ? `<span class="zm-tag ok">${T('نصب‌شده', 'Installed')}</span>`
            : `<button type="button" class="btn ghost zm-pull-btn" data-zz-mouse-pull="${esc2(r.id)}" data-zz-mouse-pull-ep="${esc2(ollama.endpoint)}" ${pulling ? 'disabled' : ''}>${pulling ? T('در حال نصب مدل…', 'Installing model…') : T('نصب', 'Install')}</button>`}
          ${pulling ? `<button type="button" class="btn ghost zm-pull-cancel" data-zz-mouse-pull-cancel="${esc2(r.id)}">${T('لغو', 'Cancel')}</button>` : ''}
          <div class="zm-pull" data-zz-mouse-pull-prog="${esc2(r.id)}">${pull ? pullHTML(pull) : ''}</div>
        </div>
      </div>`;
    }).join('');
    recBox.querySelectorAll('[data-zz-mouse-pull]').forEach(el => { el.onclick = () => onPullModel(el.dataset.zzMousePull, el.dataset.zzMousePullEp); });
    recBox.querySelectorAll('[data-zz-mouse-pull-cancel]').forEach(el => {
      el.onclick = async () => {
        try { if (Z && Z.localModelsCancelPull) await Z.localModelsCancelPull(); } catch (e) {}
        const model = el.dataset.zzMousePullCancel;
        if (model && MD.pulls[model]) { MD.pulls[model].done = true; MD.pulls[model].cancelled = true; }
        renderMouseSettingsModels();
      };
    });
  }

  window.zzBindMouseSettings = function (body) {
    if (!body) return;
    const q = s => body.querySelector(s);
    const scan = q('#zz-mouse-scan'); if (scan) scan.onclick = () => detectModels(true);
    const ep = q('#zz-mouse-ep'), kind = q('#zz-mouse-kind'), key = q('#zz-mouse-key');
    const saveB = q('#zz-mouse-save');
    if (saveB) saveB.onclick = async () => {
      const epv = String((ep && ep.value) || '').trim().replace(/\/+$/, '');
      const kv = (kind && kind.value) === 'openai-compat' ? 'openai-compat' : 'ollama';
      const keyv = String((key && key.value) || '').trim();
      if (!/^https?:\/\/[^\s]+$/i.test(epv)) { if (typeof toast === 'function') toast(T('آدرس سرور درست نیست', 'The server address is not valid')); return; }
      const sel = currentSel();
      const changed = epv !== sel.endpoint || kv !== sel.kind;
      saveMouse({ endpoint: epv, kind: kv, providerName: 'Custom', model: changed ? '' : sel.model, apiKey: kv === 'openai-compat' ? keyv : '' });
      await detectModels(true);
      renderMouseSettingsModels();
      renderMouseOllamaBox();
      if (typeof toast === 'function') toast(T('Endpoint ذخیره شد', 'Endpoint saved'));
    };
    const eye = q('#zz-mouse-eye');
    if (eye) eye.onclick = () => { if (!key) return; const show = key.type === 'password'; key.type = show ? 'text' : 'password'; eye.innerHTML = show ? IC.eyeOff : IC.eye; };
    body.querySelectorAll('[data-zz-mouse-preset]').forEach(el => {
      el.onclick = () => {
        const p = el.dataset.zzMousePreset;
        if (ep) ep.value = p === 'openai' ? 'https://api.openai.com/v1' : p === 'openrouter' ? 'https://openrouter.ai/api/v1' : 'http://127.0.0.1:11434';
        if (kind) kind.value = p === 'ollama' ? 'ollama' : 'openai-compat';
        if (key) key.focus();
      };
    });
    renderMouseSettingsModels();
    renderMouseOllamaBox();
    if (!MD.detect && HASZ) detectModels(false);
  };

  /* ---------- actions ---------- */
  async function detectModels(manual) {
    if (!HASZ || MD.detecting) return;
    MD.detecting = true;
    const sel = currentSel();
    if (MD.menuOpen) renderModels();
    if (document.body.dataset.page === 'settings') renderMouseSettingsModels();
    try {
      const r = await Z.localModelsDetect({ endpoint: sel.endpoint, kind: sel.kind, apiKey: sel.apiKey });
      MD.detect = r && r.ok ? r : { providers: [], apps: {} };
    } catch (e) { MD.detect = { providers: [], apps: {} }; }
    MD.detecting = false;
    if (MD.menuOpen) renderModels();
    if (document.body.dataset.page === 'settings') { renderMouseSettingsModels(); renderMouseOllamaBox(); }
    if (manual && MD.detect && !MD.detect.providers.some(p => p.running || p.id === 'custom') && typeof toast === 'function') toast(T('هیچ سرور مدل محلی روشن نیست', 'No local model server is running'));
  }

  async function onInstallOllama() {
    if (!HASZ || MD.install) return;
    MD.install = { phase: 'download', percent: 0 };
    renderMouseOllamaBox();
    let r;
    try { r = await Z.localModelsInstallOllama(); } catch (e) { r = { ok: false, error: 'install', detail: e.message || '' }; }
    if (r && r.ok) {
      if (typeof toast === 'function') toast(T('Ollama آماده شد', 'Ollama is ready'));
      MD.install = null;
      await detectModels(false);
      renderMouseOllamaBox();
      renderMouseSettingsModels();
    } else {
      MD.install = { phase: 'error', detail: (r && (r.error || r.detail)) || '' };
      renderMouseOllamaBox();
      if (typeof toast === 'function') toast(T('نصب Ollama ناموفق بود', 'Ollama install failed'));
      const ins = MD.install;
      setTimeout(() => { if (MD.install === ins) { MD.install = null; renderMouseOllamaBox(); } }, 6000);
    }
  }

  async function onPullModel(model, endpoint) {
    if (!HASZ || !model) return;
    if (MD.pulls[model] && !MD.pulls[model].done) return;
    MD.pulls[model] = { status: '', percent: 0, done: false };
    renderMouseSettingsModels();
    let r;
    try { r = await Z.localModelsPull({ model, endpoint }); } catch (e) { r = { ok: false, error: e.message || '' }; }
    if (r && r.ok) {
      if (typeof toast === 'function') toast(T('مدل آماده شد', 'Model is ready'));
      saveMouse({ endpoint, kind: 'ollama', providerName: 'Ollama', model });
      await new Promise(res => setTimeout(res, 500));
      await detectModels(false);
      MD.pulls[model] = { done: true, percent: 100 };
      renderMouseSettingsModels();
      renderStatus();
    } else if (r && r.error === 'busy') {
      MD.pulls[model] = { done: true, error: 'busy' };
      renderMouseSettingsModels();
    } else if (r && r.cancelled) {
      MD.pulls[model] = { done: true, cancelled: true };
      renderMouseSettingsModels();
    } else if (!r || !r.cancelled) {
      MD.pulls[model] = { done: true, error: (r && r.error) || 'error' };
      renderMouseSettingsModels();
      if (typeof toast === 'function') toast(T('نصب مدل ناموفق بود', 'Model install failed'));
    }
  }

  function taskOpts(task) {
    const m = mouseState();
    return { endpoint: m.endpoint, kind: m.kind, model: m.model, apiKey: m.apiKey || '', accent: accent(), task: String(task || '').trim() };
  }

  async function onPause() {
    if (!HASZ) return;
    try { const r = await Z.mousePause(); if (r) MD.status = r; } catch (e) {}
    if (document.body.dataset.page === 'mouse') { renderStatus(); renderStream(); }
  }
  function onClearChat() {
    if (!S.mouse) return;
    const list = chatList();
    if (!list.length) return;
    S.mouse.chat = [];
    saveChat();
    renderStream();
    if (typeof toast === 'function') toast(T('گفتگو پاک شد', 'Chat cleared'));
  }
  function onRetry() {
    const list = chatList();
    let lastTask = '';
    for (let i = list.length - 1; i >= 0; i--) { if (list[i].role === 'user') { lastTask = list[i].text || ''; break; } }
    if (!lastTask) { if (typeof toast === 'function') toast(T('کاری برای تلاش دوباره نیست', 'No task to retry')); return; }
    const inp = $('zm-task-inp'); if (inp) inp.value = lastTask;
    syncComposer();
    onSend();
  }
  async function onSend() {
    if (!HASZ) return;
    const inp = $('zm-task-inp');
    const task = inp ? String(inp.value || '').trim() : '';
    if (!task) return;
    const st = MD.status || { phase: 'stopped' };
    const ph = st.phase || 'stopped';
    if (st.engine === false) { if (typeof toast === 'function') toast(T('موتور Mouse پیدا نشد', 'Mouse engine was not found')); return; }
    if (isActivePhase(ph)) { if (typeof toast === 'function') toast(T('اول کار را متوقف کن', 'Stop the current task first')); return; }
    const m = mouseState();
    if (!m.model) { openMenu(); if (typeof toast === 'function') toast(T('یک مدل انتخاب کن', 'Select a model first')); return; }
    const opts = taskOpts(task);
    saveMouse({ task });
    if (inp) inp.value = '';
    pushMsg({ role: 'user', text: task });
    pushMsg({ role: 'assistant', text: T('در حال آماده‌سازی…', 'Starting…'), live: true });
    startElapsed();
    renderStream();
    renderStatus();
    try {
      const r = await Z.mouseTask(opts);
      if (r) {
        MD.status = r;
        if (r.ok === false && r.error) {
          const lm = lastLive(); if (lm) { lm.live = false; lm.text = T('خطا: ', 'Error: ') + errorText(r); saveChat(); }
          if (typeof toast === 'function') toast(T('خطا: ', 'Error: ') + errorText(r));
          stopElapsed();
        } else if (r.phase) {
          if (lastLive()) updateLiveText(r.phase);
        }
      }
    } catch (e) {
      const lm = lastLive(); if (lm) { lm.live = false; lm.text = T('خطا: ', 'Error: ') + errorText({ error: e.message || '' }); saveChat(); }
      if (typeof toast === 'function') toast(errorText({ error: e.message || '' }));
      stopElapsed();
    }
    saveChat();
    if (document.body.dataset.page === 'mouse') { renderStatus(); renderStream(); }
  }

  async function onContinue() {
    if (!HASZ) return;
    pushMsg({ role: 'assistant', text: T('در حال ادامه…', 'Continuing…'), live: true });
    startElapsed();
    renderStream();
    try {
      const r = await Z.mouseContinue();
      if (r) {
        MD.status = r;
        if (r.ok === false && r.error) {
          const lm = lastLive(); if (lm) { lm.live = false; lm.text = T('خطا: ', 'Error: ') + errorText(r); saveChat(); }
          if (typeof toast === 'function') toast(T('خطا: ', 'Error: ') + errorText(r));
          stopElapsed();
        }
      }
    } catch (e) {
      const lm = lastLive(); if (lm) { lm.live = false; lm.text = T('خطا: ', 'Error: ') + errorText({ error: e.message || '' }); saveChat(); }
      stopElapsed();
    }
    saveChat();
    if (document.body.dataset.page === 'mouse') { renderStatus(); renderStream(); }
  }

  async function onStop() {
    if (!HASZ) return;
    try { const r = await Z.mouseStop(); if (r) MD.status = r; } catch (e) {}
    stopElapsed();
    const lm = lastLive(); if (lm) { lm.live = false; lm.text = T('متوقف شد', 'Stopped'); saveChat(); }
    if (document.body.dataset.page === 'mouse') { renderStatus(); renderStream(); }
  }

  /* status events from the engine */
  let lastPhase = '';
  function syncLiveWithStatus(st) {
    const ph = (st && st.phase) || 'stopped';
    const live = lastLive();
    if (!live) return;
    if (isActivePhase(ph)) updateLiveText(ph);
    else if (ph === 'paused' || ph === 'done' || ph === 'error' || ph === 'stopped') finalizeLive(ph, st);
  }
  function onStatus(st, fromEvent) {
    MD.status = st;
    const ph = (st && st.phase) || 'stopped';
    const live = lastLive();
    syncLiveWithStatus(st);
    if (isActivePhase(ph) && !MD.taskStartedAt) startElapsed();
    if (!isActivePhase(ph) && MD.taskStartedAt) stopElapsed();
    if (fromEvent && ph !== lastPhase) {
      const ab = document.querySelector('#zm-char agent-buddy');
      if (ab) {
        if (ph === 'done') ab.flash('excited', 1600);
        else if (ph === 'paused') ab.flash('wow', 1200);
        else if (ph === 'error') ab.flash('sad', 1600);
        else if (ph === 'running' && lastPhase !== 'running') ab.flash('happy', 900);
      }
    }
    lastPhase = ph;
    if (document.body.dataset.page === 'mouse') { renderStatus(); if (live || fromEvent) renderStream(); }
  }

  /* ---------- events / boot ---------- */
  function bindEvents() {
    if (!HASZ || MD.bound) return;
    MD.bound = true;
    try {
      Z.onMouseEvent((ev) => {
        if (!ev || ev.type !== 'status' || !ev.status) return;
        onStatus(ev.status, true);
      });
    } catch (e) {}
    try {
      Z.onLocalModelsEvent((ev) => {
        if (!ev) return;
        if (ev.type === 'install') {
          if (ev.phase === 'download') MD.install = { phase: 'download', percent: ev.percent || 0 };
          else MD.install = { phase: ev.phase };
          if (document.body.dataset.page === 'settings') {
            renderMouseOllamaBox();
            if (ev.phase === 'done') { setTimeout(() => { if (MD.install && MD.install.phase === 'done') { MD.install = null; detectModels(false); } }, 400); }
          }
        } else if (ev.type === 'pull') {
          MD.pulls[ev.model] = { status: ev.status || '', percent: ev.percent, done: !!ev.done, error: ev.error || '', cancelled: !!ev.cancelled };
          if (document.body.dataset.page === 'settings') {
            const el = document.querySelector(`[data-zz-mouse-pull-prog="${(window.CSS && CSS.escape) ? CSS.escape(ev.model) : ev.model}"]`);
            if (el) el.innerHTML = pullHTML(MD.pulls[ev.model]);
          }
        }
      });
    } catch (e) {}
  }

  async function enterMouse() {
    ensurePage();
    renderChar();
    renderStatus();
    renderStream();
    if (HASZ) {
      try { const st = await Z.mouseStatus(); if (st) { MD.status = st; syncLiveWithStatus(st); if (isActivePhase(st.phase) && !MD.taskStartedAt) startElapsed(); } } catch (e) {}
      renderStatus();
      renderStream();
      await detectModels(false);
    }
  }

  function initMouse() {
    ensurePage();
    bindEvents();
    const nav = $('nav-mouse');
    if (nav) nav.onclick = () => { if (typeof go === 'function') go('mouse'); };
    const _go = window.go;
    if (typeof _go === 'function' && !_go.__zzMouseWrapped) {
      const wrapped = function (page) { const r = _go.apply(this, arguments); if (page === 'mouse') { try { enterMouse(); } catch (e) {} } else { closeMenu(); } return r; };
      wrapped.__zzMouseWrapped = true;
      window.go = wrapped;
    }
    if (HASZ) {
      Z.mouseStatus().then(st => {
        if (st) {
          MD.status = st; syncLiveWithStatus(st);
          if (isActivePhase(st.phase) && !MD.taskStartedAt) startElapsed();
          if (document.body.dataset.page === 'mouse') { renderStatus(); renderStream(); }
        }
      }).catch(() => {});
    }
    if (window.__zzRefreshChars) {
      const prev = window.__zzRefreshChars;
      window.__zzRefreshChars = function () { prev(); renderChar(); if (document.body.dataset.page === 'mouse') { renderStatus(); renderStream(); } };
    }
    if (document.body.dataset.page === 'mouse') enterMouse();
  }

  async function start() {
    try { if (window.__bootDone) await window.__bootDone; } catch (e) {}
    try { initMouse(); } catch (e) { console.error('mouse init error', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
  else setTimeout(start, 0);

  window.ZZ_MOUSE = {
    enterMouse, detectModels, getStatus: () => MD.status,
    getState: () => ({ detect: MD.detect, detecting: MD.detecting, install: MD.install, pulls: MD.pulls, sel: currentSel() }),
    saveConfig: (patch) => saveMouse(patch),
    installOllama: onInstallOllama,
    pullModel: onPullModel,
    cancelPull: async () => { try { if (Z && Z.localModelsCancelPull) await Z.localModelsCancelPull(); } catch (e) {} },
    recommended: RECOMMENDED,
    fmtSize, pullHTML, statusFa,
    refreshSettings: () => { if (document.body.dataset.page === 'settings') { renderMouseSettingsModels(); renderMouseOllamaBox(); } },
  };
})();
