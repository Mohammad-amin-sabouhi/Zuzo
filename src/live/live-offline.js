/* Zuzo — fully offline Live pipeline: TinyASR (WASM) -> Qwen3.5 (Ollama) -> tiny-ava v2 (ONNX). */
(function () {
  'use strict';
  const Z = window.zuzo || null;
  const HASZ = !!Z;
  const FA_RE = /[\u0600-\u06FF]/;
  const O = {
    status: null,
    events: {},
    active: false,
    seq: 0,
    state: 'idle',
    mode: 'auto',
    voice: 'parisa',
    lang: 'auto',
    llmModel: 'qwen3.5:0.8b',
    micStream: null,
    micCtx: null,
    micNode: null,
    micSrc: null,
    playCtx: null,
    nextPlayTime: 0,
    ttsSources: [],
    ttsId: 0,
    ttsDone: false,
    ttsResolve: null,
    ttsReject: null,
    ttsWorker: null,
    ttsReady: null,
    ttsReadyResolve: null,
    ttsReadyReject: null,
    asrWorker: null,
    asrReady: null,
    asrReadyResolve: null,
    asrReadyReject: null,
    asrLoaded: {},
    asrLoadWait: {},
    asrStopWait: null,
    asrModelFile: '',
    asrLangCode: 'fa',
    asrCommitted: '',
    asrPartial: '',
    turnEnded: false,
    bargeStart: 0,
    muted: false,
    starting: false,
    settingsBound: false,
    downloadingAll: false,
  };

  function isFa() { return !(S && S.settings && S.settings.lang === 'English'); }
  function T(fa, en) { return isFa() ? fa : en; }
  function bridge() { return window.__zzLiveBridge || {}; }
  function callBridge(name, arg) { const b = bridge(); if (typeof b[name] === 'function') { try { b[name](arg); } catch (e) { console.error('live bridge', name, e); } } }
  function liveState() { if (!S.live) S.live = { companion: 'zuzo', conv: [] }; return S.live; }
  function saveLive() { try { save(); } catch (e) {} }

  function fmtSize(n) {
    n = Number(n) || 0;
    if (!n) return '';
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(0) + ' MB';
    return (n / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  }
  function fmtPct(p) { return p == null ? '' : Math.max(0, Math.min(100, Math.round(p))) + '%'; }

  const COMP_LABELS = {
    'asr-core': ['موتور TinyASR + VAD + علائم', 'TinyASR engine + VAD + punctuation'],
    'asr-fa': ['مدل گفتار فارسی TinyASR', 'Persian TinyASR model'],
    'asr-en': ['مدل گفتار انگلیسی + فارسی TinyASR', 'English + Persian TinyASR model'],
    'tts-core': ['صدای tiny-ava v2 (پریسا، مانا، مایا)', 'tiny-ava v2 voice (Parisa, Mana, Maya)'],
    'ort': ['موتور ONNX Runtime Web', 'ONNX Runtime Web engine'],
    'llm-08b': ['مغز گفتگو Qwen3.5-0.8B', 'Conversation brain Qwen3.5-0.8B'],
    'llm-2b': ['مغز گفتگو Qwen3.5-2B', 'Conversation brain Qwen3.5-2B'],
  };
  const COMP_DESC = {
    'asr-core': ['موتور WebAssembly، Silero VAD و tinypar برای علائم نگارشی', 'WebAssembly engine, Silero VAD and tinypar punctuation'],
    'asr-fa': ['حدود ۳۶ مگابایت؛ فارسی با پشتیبانی انگلیسی داخل جمله', 'About 36 MB; Persian with inline English support'],
    'asr-en': ['حدود ۳۰ مگابایت؛ انگلیسی و فارسی برای مکالمه دوزبانه', 'About 30 MB; English and Persian for bilingual speech'],
    'tts-core': ['حدود ۴۸ مگابایت؛ سه صدا + G2P فارسی + واژه‌نامه انگلیسی', 'About 48 MB; three voices + Persian G2P + English lexicon'],
    'ort': ['حدود ۱۱ مگابایت؛ اجرای مدل صوتی روی CPU', 'About 11 MB; runs the voice model on CPU'],
    'llm-08b': ['حدود ۵۸۰ مگابایت؛ سبک‌ترین مدل Q4 برای سیستم‌های ضعیف', 'About 580 MB; lightest Q4 model for weak systems'],
    'llm-2b': ['حدود ۱.۲ گیگابایت؛ کیفیت بهتر برای سیستم‌های متوسط', 'About 1.2 GB; better quality for mid-range systems'],
  };
  const COMP_ORDER = ['asr-core', 'asr-fa', 'asr-en', 'tts-core', 'ort', 'llm-08b', 'llm-2b'];
  const REQUIRED_ALL = ['asr-core', 'asr-fa', 'asr-en', 'tts-core', 'ort', 'llm-08b'];
  const COMP_SIZE = { 'asr-core': 3.9e6, 'asr-fa': 38e6, 'asr-en': 33e6, 'tts-core': 48e6, 'ort': 11e6, 'llm-08b': 532517120, 'llm-2b': 1280835840 };

  function compInstalled(id) {
    const st = O.status && O.status.components && O.status.components[id];
    return !!(st && st.installed);
  }
  function compEvent(id) { return O.events[id] || null; }
  function compBusy(id) { const e = compEvent(id); return !!(e && (e.phase === 'download' || e.phase === 'extract' || e.phase === 'create' || e.phase === 'prepare' || e.phase === 'install')); }
  function compPercent(id) {
    const e = compEvent(id);
    if (!e) return null;
    if (e.overall != null) return e.overall;
    return e.percent;
  }
  function missingFor(lang, model) {
    const need = ['asr-core', 'tts-core', 'ort'];
    need.push(lang === 'en' ? 'asr-en' : 'asr-fa');
    if (model === 'qwen3.5:2b') need.push('llm-2b');
    else if (model === 'qwen3.5:0.8b') need.push('llm-08b');
    else if (!((O.status && O.status.ollamaModels) || []).includes(model)) need.push('llm-08b');
    return need.filter(id => !compInstalled(id));
  }
  function missingLabels(ids) {
    return ids.map(id => (COMP_LABELS[id] ? T(COMP_LABELS[id][0], COMP_LABELS[id][1]) : id)).join('، ');
  }

  async function refreshStatus() {
    if (!HASZ || !Z.liveModelsStatus) { O.status = { ok: false, components: {}, ollama: {} }; return O.status; }
    try { O.status = await Z.liveModelsStatus(); } catch (e) { O.status = { ok: false, components: {}, ollama: {}, error: e.message || String(e) }; }
    updateLiveChips();
    renderOfflineSettings();
    return O.status;
  }

  function updateLiveChips() {
    const bar = $('#lv-offline-bar'); if (!bar) return;
    const asrOk = compInstalled('asr-core') && (compInstalled('asr-fa') || compInstalled('asr-en'));
    const ttsOk = compInstalled('tts-core') && compInstalled('ort');
    const llmOk = compInstalled('llm-08b') || compInstalled('llm-2b');
    const set = (key, ok, label) => {
      const el = bar.querySelector('[data-lv-chip="' + key + '"]'); if (!el) return;
      el.classList.toggle('ok', ok); el.classList.toggle('off', !ok);
      const t = el.querySelector('.zz-live-chip-t'); if (t) t.textContent = label;
    };
    set('asr', asrOk, asrOk ? T('گفتار آماده', 'Speech ready') : T('گفتار نصب نشده', 'Speech missing'));
    set('llm', llmOk, llmOk ? T('مغز آماده', 'Brain ready') : T('مغز نصب نشده', 'Brain missing'));
    set('tts', ttsOk, ttsOk ? T('صدا آماده', 'Voice ready') : T('صدا نصب نشده', 'Voice missing'));
  }

  /* ============================================================
     WORKERS
  ============================================================ */
  function fetchBuf(url) {
    return fetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.arrayBuffer(); });
  }

  function initAsrWorker() {
    if (O.asrReady) return O.asrReady;
    O.asrReady = new Promise((resolve, reject) => {
      O.asrReadyResolve = resolve; O.asrReadyReject = reject;
      try { O.asrWorker = new Worker('live/tinyasr-worker.js'); }
      catch (e) { reject(e); return; }
      O.asrWorker.onmessage = onAsrMessage;
      O.asrWorker.onerror = (e) => {
        const err = new Error((e && e.message) || 'TinyASR worker error');
        if (O.asrReadyReject) { O.asrReadyReject(err); O.asrReadyReject = null; }
        O.asrReady = null; O.asrWorker = null;
        callBridge('notice', T('خطای موتور گفتار: ', 'Speech engine error: ') + err.message);
      };
      Promise.all([
        fetchBuf('zuzo-live://models/tinyasr/tinyasr.wasm'),
        fetchBuf('zuzo-live://models/tinyasr/silero_vad.onnx'),
        fetchBuf('zuzo-live://models/tinyasr/tinypar.tpar').catch(() => null),
      ]).then(([wasm, vad, para]) => {
        const msg = { type: 'init', wasm, vad, para, mt: null, threads: 1, helper: '' };
        const transfer = [wasm, vad].concat(para ? [para] : []);
        O.asrWorker.postMessage(msg, transfer);
      }).catch(reject);
    });
    return O.asrReady;
  }

  function onAsrMessage(ev) {
    const m = ev.data;
    if (!m) return;
    if (m.type === 'ready') {
      if (O.asrReadyResolve) { O.asrReadyResolve(); O.asrReadyResolve = null; }
      return;
    }
    if (m.type === 'loaded') {
      O.asrLoaded[m.file] = true;
      const w = O.asrLoadWait[m.file]; if (w) { delete O.asrLoadWait[m.file]; w.resolve(); }
      return;
    }
    if (m.type === 'error') {
      const err = new Error(m.text || 'TinyASR error');
      if (O.asrReadyReject) { O.asrReadyReject(err); O.asrReadyReject = null; }
      for (const k of Object.keys(O.asrLoadWait)) { const w = O.asrLoadWait[k]; delete O.asrLoadWait[k]; w.reject(err); }
      if (O.asrStopWait) { const w = O.asrStopWait; O.asrStopWait = null; w.resolve(); }
      callBridge('notice', T('خطای گفتار: ', 'Speech error: ') + err.message);
      return;
    }
    if (m.type === 'events') { handleAsrEvents(m); return; }
    if (m.type === 'stopped') {
      if (O.asrStopWait) { const w = O.asrStopWait; O.asrStopWait = null; w.resolve(); }
      return;
    }
  }

  async function loadAsrModel(file) {
    await initAsrWorker();
    if (O.asrLoaded[file]) return;
    if (O.asrLoadWait[file]) return O.asrLoadWait[file].promise;
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    O.asrLoadWait[file] = { promise, resolve, reject };
    try {
      const buf = await fetchBuf('zuzo-live://models/tinyasr/' + encodeURIComponent(file));
      O.asrWorker.postMessage({ type: 'model', file, buf }, [buf]);
    } catch (e) { delete O.asrLoadWait[file]; reject(e); }
    return promise;
  }

  function wordsText(words) {
    if (!Array.isArray(words)) return '';
    let out = '';
    words.forEach((w, i) => {
      if (!w) return;
      const t = String(w.text || '');
      if (!t) return;
      if (i && !w.join) out += ' ';
      out += t;
    });
    return out;
  }
  function fullAsrText() { return (O.asrCommitted + (O.asrCommitted && O.asrPartial ? ' ' : '') + O.asrPartial).replace(/\s+/g, ' ').trim(); }

  function handleAsrEvents(m) {
    if (m.reset) { O.asrCommitted = ''; O.asrPartial = ''; }
    const evs = Array.isArray(m.ev) ? m.ev : [];
    for (const e of evs) {
      if (!e || !e.type) continue;
      if (e.type === 'commit') {
        const t = wordsText(e.words);
        if (t) O.asrCommitted = (O.asrCommitted ? O.asrCommitted + ' ' : '') + t;
        O.asrPartial = '';
      } else if (e.type === 'replace') {
        O.asrCommitted = wordsText(e.words);
        O.asrPartial = '';
      } else if (e.type === 'partial') {
        O.asrPartial = [wordsText(e.open), wordsText(e.tail)].filter(Boolean).join(' ');
      } else if (e.type === 'eou') {
        if (Number(e.p) > 0.5 && O.active && O.state === 'listening' && !O.turnEnded && fullAsrText()) {
          finishTurn();
        }
      }
    }
    callBridge('partial', fullAsrText());
  }

  function initTtsWorker() {
    if (O.ttsReady) return O.ttsReady;
    O.ttsReady = new Promise((resolve, reject) => {
      O.ttsReadyResolve = resolve; O.ttsReadyReject = reject;
      try { O.ttsWorker = new Worker('live/tinyava-worker.js'); }
      catch (e) { reject(e); return; }
      O.ttsWorker.onmessage = onTtsMessage;
      O.ttsWorker.onerror = (e) => {
        const err = new Error((e && e.message) || 'tiny-ava worker error');
        if (O.ttsReadyReject) { O.ttsReadyReject(err); O.ttsReadyReject = null; }
        O.ttsReady = null; O.ttsWorker = null;
        if (O.ttsReject) { const r = O.ttsReject; O.ttsReject = null; r(err); }
        callBridge('notice', T('خطای موتور صدا: ', 'Voice engine error: ') + err.message);
      };
      O.ttsWorker.postMessage({ type: 'load' });
    });
    return O.ttsReady;
  }

  function onTtsMessage(ev) {
    const m = ev.data;
    if (!m) return;
    if (m.type === 'ready') {
      if (O.ttsReadyResolve) { O.ttsReadyResolve(); O.ttsReadyResolve = null; }
      return;
    }
    if (m.type === 'status') {
      if (m.progress != null && m.progress < 1) callBridge('status', T('در حال آماده‌سازی صدا… ', 'Preparing voice… ') + fmtPct(m.progress * 100));
      return;
    }
    if (m.type === 'error') {
      const err = new Error(m.message || 'tiny-ava error');
      if (O.ttsReadyReject) { O.ttsReadyReject(err); O.ttsReadyReject = null; }
      if (O.ttsReject) { const r = O.ttsReject; O.ttsReject = null; r(err); }
      return;
    }
    if (m.type === 'chunk') {
      if (m.id !== O.ttsId) return;
      playTtsChunk(m.audio, m.sampleRate || 24000);
      return;
    }
    if (m.type === 'done') {
      if (m.id !== O.ttsId) return;
      O.ttsDone = true;
      maybeFinishTts();
      return;
    }
  }

  function ensurePlayCtx() {
    if (!O.playCtx || O.playCtx.state === 'closed') {
      O.playCtx = new (window.AudioContext || window.webkitAudioContext)();
      O.nextPlayTime = 0;
    }
    if (O.playCtx.state === 'suspended') O.playCtx.resume().catch(() => {});
    return O.playCtx;
  }
  function playTtsChunk(audio, sampleRate) {
    if (!audio || !audio.length) return;
    try {
      const ctx = ensurePlayCtx();
      const buf = ctx.createBuffer(1, audio.length, sampleRate || 24000);
      buf.copyToChannel(audio, 0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.02, O.nextPlayTime || 0);
      O.nextPlayTime = startAt + buf.duration;
      O.ttsSources.push(src);
      src.onended = () => {
        const i = O.ttsSources.indexOf(src); if (i >= 0) O.ttsSources.splice(i, 1);
        maybeFinishTts();
      };
      src.start(startAt);
    } catch (e) { /* ignore audio chunk errors */ }
  }
  function maybeFinishTts() {
    if (!O.ttsDone) return;
    if (O.ttsSources.length) return;
    const r = O.ttsResolve; O.ttsResolve = null; O.ttsReject = null;
    if (r) r();
  }
  function cancelTts() {
    try { if (O.ttsWorker) O.ttsWorker.postMessage({ type: 'cancel', id: O.ttsId }); } catch (e) {}
    for (const s of O.ttsSources) { try { s.stop(); } catch (e) {} }
    O.ttsSources = [];
    O.ttsDone = false;
    const r = O.ttsResolve; O.ttsResolve = null; O.ttsReject = null;
    if (r) r();
  }
  function tinyVoiceFor(text) {
    const v = O.voice || 'parisa';
    const hasFa = FA_RE.test(text);
    if (v === 'maya') return hasFa ? 'parisa' : 'en_f2';
    if (!hasFa) return 'en_f2';
    return v === 'mana' ? 'mana' : 'parisa';
  }
  function speak(text) {
    return new Promise((resolve, reject) => {
      if (!O.active) { resolve(); return; }
      O.state = 'speaking'; callBridge('state', 'speaking');
      initTtsWorker().then(() => {
        if (!O.active) { resolve(); return; }
        O.ttsId++;
        const id = O.ttsId;
        O.ttsDone = false;
        O.ttsResolve = resolve;
        O.ttsReject = reject;
        O.nextPlayTime = 0;
        O.ttsWorker.postMessage({ type: 'speak', id, text, voice: tinyVoiceFor(text), speed: 1.0, pitchShift: 0, pitchRange: 1.05 });
        setTimeout(() => { if (O.ttsResolve === resolve) { O.ttsResolve = null; O.ttsReject = null; resolve(); } }, Math.min(45000, 6000 + text.length * 120));
      }).catch(err => { reject(err); });
    });
  }

  /* ============================================================
     MICROPHONE + VAD / BARGE-IN
  ============================================================ */
  async function openMic() {
    if (O.micStream) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error(T('میکروفون در دسترس نیست', 'Microphone is not available'));
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const ctx = new AudioContext();
    const proc = `class P extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.t=0;this.p=0;this.q=0;this.o=[]}
process(i){const c=i[0][0];if(!c)return true;const r=this.r,n=c.length,x=new Float32Array(n);
for(let j=0;j<n;j++){const a=j>0?c[j-1]:this.p,b=c[j],d=j+1<n?c[j+1]:c[j];x[j]=r>=2?(a+b+d)/3:b}
let t=this.t;while(t<n-1){const k=Math.floor(t),f=t-k,a=k<0?this.q:x[k];this.o.push(a+(x[k+1]-a)*f);t+=r}
this.t=t-n;this.p=c[n-1];this.q=x[n-1];
if(this.o.length>=640){const o=Float32Array.from(this.o);this.o=[];this.port.postMessage(o,[o.buffer])}return true}}
registerProcessor("p",P)`;
    const url = URL.createObjectURL(new Blob([proc], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const src = ctx.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(ctx, 'p');
    node.port.onmessage = ev => onMicChunk(ev.data);
    src.connect(node);
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    O.micStream = stream; O.micCtx = ctx; O.micNode = node; O.micSrc = src;
  }
  function closeMic() {
    try { if (O.micNode) O.micNode.port.onmessage = null; } catch (e) {}
    try { if (O.micSrc) O.micSrc.disconnect(); } catch (e) {}
    try { if (O.micNode) O.micNode.disconnect(); } catch (e) {}
    try { if (O.micStream) O.micStream.getTracks().forEach(t => t.stop()); } catch (e) {}
    try { if (O.micCtx && O.micCtx.state !== 'closed') O.micCtx.close(); } catch (e) {}
    O.micStream = null; O.micCtx = null; O.micNode = null; O.micSrc = null;
  }
  function onMicChunk(x) {
    if (!O.active || O.muted || !x || !x.length) return;
    let sum = 0;
    for (let i = 0; i < x.length; i++) sum += x[i] * x[i];
    const rms = Math.sqrt(sum / x.length);
    callBridge('level', rms);
    if (O.state === 'listening' && O.asrWorker && !O.turnEnded) {
      try { O.asrWorker.postMessage({ type: 'audio', x }, [x.buffer]); } catch (e) {}
    } else if (O.state === 'speaking' && O.mode === 'auto') {
      const now = performance.now();
      if (rms > 0.075) {
        if (!O.bargeStart) O.bargeStart = now;
        if (now - O.bargeStart > 260) { O.bargeStart = 0; interrupt(); }
      } else if (O.bargeStart && now - O.bargeStart > 120) O.bargeStart = 0;
    }
  }

  /* ============================================================
     ASR SESSION + TURN LOOP
  ============================================================ */
  function asrModelFor(lang) {
    if (lang === 'en') return { file: 'en-fa.tzf', code: 'en' };
    return { file: 'fa.tzf', code: 'fa' };
  }
  async function startAsrSession() {
    if (!O.active) return;
    const m = asrModelFor(O.lang);
    O.asrModelFile = m.file; O.asrLangCode = m.code;
    await loadAsrModel(m.file);
    if (!O.active) return;
    O.asrCommitted = ''; O.asrPartial = ''; O.turnEnded = false;
    O.state = 'listening'; callBridge('state', 'listening'); callBridge('partial', '');
    try { O.asrWorker.postMessage({ type: 'start', file: m.file, lang: m.code }); }
    catch (e) { callBridge('notice', T('شروع تشخیص گفتار ناموفق بود: ', 'Could not start speech recognition: ') + (e.message || e)); }
  }
  async function finishTurn() {
    if (O.turnEnded || !O.active) return;
    O.turnEnded = true;
    O.state = 'thinking'; callBridge('state', 'thinking'); callBridge('partial', '');
    try {
      if (O.asrWorker) {
        const p = new Promise(resolve => { O.asrStopWait = { resolve }; setTimeout(() => { if (O.asrStopWait) { O.asrStopWait = null; resolve(); } }, 500); });
        O.asrWorker.postMessage({ type: 'stop' });
        await p;
      }
    } catch (e) {}
    const text = fullAsrText();
    if (!text) { O.turnEnded = false; resumeListening(); return; }
    callBridge('user', text);
    await askLlm(text);
  }
  function resumeListening() {
    if (!O.active) return;
    if (O.mode !== 'auto' || !O.micStream) { O.state = 'idle'; callBridge('state', 'idle'); return; }
    O.turnEnded = false;
    startAsrSession().catch(err => { callBridge('notice', T('خطای گفتار: ', 'Speech error: ') + (err.message || err)); O.state = 'idle'; callBridge('state', 'idle'); });
  }

  function systemPrompt() {
    const comp = (() => {
      const id = S.live && S.live.companion;
      return id && id !== 'zuzo' ? (S.bots || []).find(b => b.id === id) || null : null;
    })();
    const parts = [];
    if (comp) parts.push(`You are “${comp.name}”, a Zuzo Bot.` + (comp.desc ? ` Your role: ${comp.desc}` : ''));
    else parts.push('You are Zuzo, a helpful AI assistant on the user’s Windows desktop.');
    parts.push('This is a LIVE VOICE conversation. Answer in 1–3 short, natural spoken sentences. No markdown, no lists, no code blocks. Ask a short follow-up question only when useful.');
    const forced = O.lang;
    if (forced === 'fa') parts.push('Always answer in Persian.');
    else if (forced === 'en') parts.push('Always answer in English.');
    else parts.push(isFa() ? 'Answer in the user’s language (Persian if they speak Persian).' : 'Reply in the user’s language.');
    if (S.settings && S.settings.agent && S.settings.agent.persona) parts.push('Tone: ' + S.settings.agent.persona);
    return parts.join('\n');
  }

  async function askLlm(text) {
    const seq = O.seq;
    O.state = 'thinking'; callBridge('state', 'thinking');
    const provider = { baseUrl: 'http://127.0.0.1:11434/v1', apiKey: 'ollama', model: O.llmModel };
    const conv = (S.live && S.live.conv) || [];
    const history = conv.filter(l => l.role === 'user' || l.role === 'assistant').slice(-13, -1).map(l => ({ role: l.role === 'user' ? 'user' : 'assistant', content: l.text }));
    const messages = [{ role: 'system', content: systemPrompt() }, ...history, { role: 'user', content: text }];
    let answer = '';
    try {
      const chatOpts = { maxTokens: 260, temperature: 0.7 };
      if (/^qwen3.5/i.test(O.llmModel)) chatOpts.reasoningEffort = 'none';
      const r = await Z.providerChatOnce(provider, messages, chatOpts);
      if (!O.active || seq !== O.seq) return;
      if (!r || !r.ok) {
        callBridge('notice', T('پاسخ مدل دریافت نشد: ', 'No answer from the model: ') + ((r && r.error) || ''));
        resumeListening(); return;
      }
      answer = String(r.text || '').trim();
    } catch (e) {
      if (!O.active || seq !== O.seq) return;
      callBridge('notice', T('خطا در پاسخ مدل: ', 'Model reply error: ') + (e.message || String(e)));
      resumeListening(); return;
    }
    if (!answer) answer = T('متوجه نشدم؛ دوباره بگو.', 'I did not catch that; say it again.');
    callBridge('assistant', answer);
    try { await speak(answer); } catch (e) { callBridge('notice', T('خطای پخش صدا: ', 'Voice playback error: ') + (e.message || e)); }
    if (!O.active || seq !== O.seq) return;
    resumeListening();
  }

  async function sendText(text) {
    text = String(text || '').trim();
    if (!text) return;
    if (!O.active) {
      const r = await start({ mic: false });
      if (!r || !r.ok) return;
    }
    O.seq++;
    const seq = O.seq;
    if (O.state === 'listening') {
      O.turnEnded = true;
      try { if (O.asrWorker) O.asrWorker.postMessage({ type: 'stop' }); } catch (e) {}
    }
    cancelTts();
    callBridge('user', text);
    await askLlm(text);
  }

  function interrupt() {
    if (!O.active) return;
    O.seq++;
    cancelTts();
    O.turnEnded = false;
    if (O.micStream && O.mode === 'auto') {
      startAsrSession().catch(() => {});
    } else {
      O.state = 'idle'; callBridge('state', 'idle');
    }
  }

  async function ensureLlm() {
    if (!HASZ || !Z.liveLlmPrepare) throw new Error(T('نسخه دسکتاپ لازم است', 'Desktop app required'));
    const prep = await Z.liveLlmPrepare();
    if (!prep || !prep.ok) throw new Error(T('راه‌اندازی Ollama ناموفق بود', 'Could not start Ollama'));
    await refreshStatus();
    const llmOk = O.llmModel === 'qwen3.5:2b' ? compInstalled('llm-2b') : O.llmModel === 'qwen3.5:0.8b' ? compInstalled('llm-08b') : ((O.status && O.status.ollamaModels) || []).includes(O.llmModel);
    if (!llmOk) {
      throw new Error(T('مدل مغز گفتگو نصب نیست؛ از تنظیمات Live دانلودش کن', 'Conversation model is not installed; download it in Live settings'));
    }
  }

  async function start(opts) {
    opts = opts || {};
    if (O.active) return { ok: true };
    if (O.starting) return { ok: false, error: 'busy' };
    O.starting = true;
    try {
      if (!HASZ) throw new Error(T('فقط در نسخه دسکتاپ', 'Desktop app only'));
      O.mode = opts.mode || (S.live && S.live.mode) || 'auto';
      O.voice = opts.voice || (S.live && S.live.offlineVoice) || 'parisa';
      O.lang = opts.lang || (S.live && S.live.lang) || 'auto';
      O.llmModel = opts.model || (S.live && S.live.offlineModel) || 'qwen3.5:0.8b';
      await refreshStatus();
      const missing = missingFor(O.lang, O.llmModel);
      if (missing.length) return { ok: false, missing, error: T('مدل‌های آفلاین نصب نیستند: ', 'Offline models are missing: ') + missingLabels(missing) };
      O.active = true; O.seq++; O.turnEnded = false; O.state = 'idle';
      callBridge('state', 'idle'); callBridge('status', T('در حال آماده‌سازی مدل‌ها…', 'Preparing models…'));
      await ensureLlm();
      await loadAsrModel(asrModelFor(O.lang).file);
      await initTtsWorker();
      if (opts.mic !== false) await openMic();
      if (!O.active) return { ok: false, error: 'stopped' };
      if (O.mode === 'auto' && O.micStream) await startAsrSession();
      else { O.state = 'idle'; callBridge('state', 'idle'); }
      return { ok: true };
    } catch (e) {
      O.active = false;
      callBridge('error', e.message || String(e));
      return { ok: false, error: e.message || String(e) };
    } finally {
      O.starting = false;
    }
  }

  function stop() {
    O.active = false; O.seq++; O.turnEnded = false; O.state = 'idle';
    cancelTts();
    try { if (O.asrWorker) O.asrWorker.postMessage({ type: 'stop' }); } catch (e) {}
    closeMic();
    try { if (O.playCtx && O.playCtx.state !== 'closed') O.playCtx.close(); } catch (e) {}
    O.playCtx = null; O.ttsSources = []; O.ttsDone = false;
    callBridge('partial', '');
    callBridge('state', 'idle');
  }

  function pttDown() {
    if (!O.active) return;
    if (O.state === 'speaking' || O.state === 'thinking') { O.seq++; cancelTts(); O.turnEnded = false; O.state = 'idle'; }
    if (O.state !== 'listening') {
      O.turnEnded = false;
      startAsrSession().catch(err => callBridge('notice', T('خطای گفتار: ', 'Speech error: ') + (err.message || err)));
    }
  }
  function pttUp() {
    if (!O.active) return;
    if (O.state === 'listening') finishTurn();
  }

  function setMuted(m) {
    O.muted = !!m;
    if (O.muted) {
      if (O.state === 'listening') { try { if (O.asrWorker) O.asrWorker.postMessage({ type: 'stop' }); } catch (e) {} O.state = 'idle'; callBridge('state', 'idle'); }
    } else if (O.active && O.mode === 'auto' && O.micStream && O.state === 'idle') {
      O.turnEnded = false; startAsrSession().catch(() => {});
    }
  }
  function setMode(mode) { O.mode = mode === 'ptt' ? 'ptt' : 'auto'; if (O.active && O.mode === 'ptt' && O.state === 'listening') { try { O.asrWorker.postMessage({ type: 'stop' }); } catch (e) {} O.state = 'idle'; callBridge('state', 'idle'); } }
  function setVoice(v) { O.voice = v === 'mana' ? 'mana' : v === 'maya' ? 'maya' : 'parisa'; }
  function setLang(l) { O.lang = l === 'en' ? 'en' : l === 'fa' ? 'fa' : 'auto'; }
  function setModel(m) { O.llmModel = String(m || '').trim() || 'qwen3.5:0.8b'; }

  /* ============================================================
     SETTINGS UI
  ============================================================ */
  function compRowHTML(id) {
    const st = (O.status && O.status.components && O.status.components[id]) || {};
    const ev = compEvent(id);
    const installed = !!st.installed;
    const busy = compBusy(id);
    const pct = compPercent(id);
    const err = ev && ev.phase === 'error' ? ev.error : '';
    const label = COMP_LABELS[id] ? T(COMP_LABELS[id][0], COMP_LABELS[id][1]) : id;
    const desc = COMP_DESC[id] ? T(COMP_DESC[id][0], COMP_DESC[id][1]) : '';
    const size = st.size || (st.model ? 0 : 0);
    let status = installed ? `<span class="zz-live-mdl-badge ok">${T('نصب شد', 'Installed')}</span>` : `<span class="zz-live-mdl-badge">${T('نصب نشده', 'Not installed')}</span>`;
    if (busy) status = `<span class="zz-live-mdl-badge busy">${ev.phase === 'install' ? T('نصب Ollama…', 'Installing Ollama…') : ev.phase === 'create' ? T('ساخت مدل در Ollama…', 'Creating model in Ollama…') : ev.phase === 'extract' ? T('استخراج…', 'Extracting…') : T('دانلود ', 'Downloading ') + (pct != null ? fmtPct(pct) : '…')}</span>`;
    else if (err) status = `<span class="zz-live-mdl-badge err">${T('خطا', 'Error')}</span>`;
    const bar = busy ? `<div class="zz-live-mdl-bar"><i style="width:${pct != null ? Math.max(2, Math.min(100, pct)) : 8}%"></i></div>` : '';
    const errLine = err ? `<div class="zz-live-mdl-err">${esc(err)}</div>` : '';
    const actions = [];
    if (!installed && !busy) actions.push(`<button type="button" class="btn primary zz-live-mdl-btn" data-live-dl="${id}">${IC.download || IC.arrowDown || IC.plus}<span>${T('دانلود', 'Download')}</span></button>`);
    if (busy) actions.push(`<button type="button" class="btn ghost zz-live-mdl-btn" data-live-cancel="1">${T('لغو', 'Cancel')}</button>`);
    if (installed) actions.push(`<button type="button" class="sb-icon zz-live-mdl-del" data-live-del="${id}" title="${T('حذف', 'Delete')}">${IC.trash}</button>`);
    return `<div class="zz-live-mdl-row${installed ? ' ok' : ''}${busy ? ' busy' : ''}" data-live-mdl="${id}">
      <div class="zz-live-mdl-ic">${installed ? IC.check : busy ? IC.refresh : IC.download || IC.arrowDown || IC.plus}</div>
      <div class="zz-live-mdl-inf">
        <div class="zz-live-mdl-top"><b>${esc(label)}</b>${status}</div>
        <div class="zz-live-mdl-desc">${esc(desc)}${size ? ` · ${fmtSize(size)}` : ''}</div>
        ${bar}${errLine}
      </div>
      <div class="zz-live-mdl-act">${actions.join('')}</div>
    </div>`;
  }

  function renderOfflineSettings() {
    const box = $('#zz-live-offline-settings'); if (!box) return;
    if (!HASZ) { box.innerHTML = `<div class="zz-hint">${T('فقط در نسخه دسکتاپ', 'Desktop app only')}</div>`; return; }
    const st = O.status || { components: {}, ollama: {} };
    const allDone = REQUIRED_ALL.every(compInstalled);
    const anyBusy = COMP_ORDER.some(compBusy);
    const ollama = st.ollama || {};
    const totalSize = REQUIRED_ALL.reduce((sum, id) => sum + (COMP_SIZE[id] || 0), 0);
    let doneBytes = 0;
    for (const id of REQUIRED_ALL) {
      const s = st.components && st.components[id];
      if (s && s.installed) doneBytes += (s.size || COMP_SIZE[id] || 0);
      else if (compBusy(id)) doneBytes += (COMP_SIZE[id] || 0) * Math.max(0, Math.min(100, compPercent(id) || 0)) / 100;
    }
    const overall = Math.min(100, Math.round((doneBytes / totalSize) * 100));
    box.innerHTML = `
      <div class="zz-live-mdl-head">
        <div class="zz-live-mdl-sum">
          <div class="zz-live-mdl-sum-t">${allDone ? T('همه مدل‌های آفلاین آماده‌اند', 'All offline models are ready') : T('آماده‌سازی Live آفلاین', 'Set up offline Live')}</div>
          <div class="zz-live-mdl-sum-d">${T('میکروفون → TinyASR → Qwen3.5 → tiny-ava v2 → اسپیکر؛ بعد از دانلود، بدون اینترنت کار می‌کند.', 'Microphone → TinyASR → Qwen3.5 → tiny-ava v2 → speaker; works without internet after download.')}</div>
          <div class="zz-live-mdl-overall"><i style="width:${overall}%"></i></div>
          <div class="zz-live-mdl-meta"><span>${T('پیشرفت کلی: ', 'Overall: ')}${overall}%</span><span>${ollama.installed ? T('Ollama نصب است', 'Ollama installed') : T('Ollama نصب نیست', 'Ollama not installed')}${ollama.running ? ' · ' + T('در حال اجرا', 'running') : ''}</span></div>
        </div>
        <div class="zz-live-mdl-head-act">
          ${anyBusy ? `<button type="button" class="btn ghost" id="zz-live-mdl-cancel">${T('لغو دانلود', 'Cancel download')}</button>` : `<button type="button" class="btn primary" id="zz-live-mdl-all" ${allDone ? 'disabled' : ''}>${IC.download || IC.arrowDown || IC.plus}<span>${T('دانلود همه ضروری‌ها', 'Download all required')}</span></button>`}
          <button type="button" class="btn ghost" id="zz-live-mdl-folder">${IC.folder || IC.gear}<span>${T('پوشه مدل‌ها', 'Models folder')}</span></button>
        </div>
      </div>
      <div class="zz-live-mdl-list">
        ${COMP_ORDER.map(compRowHTML).join('')}
      </div>
      <div class="zz-live-mdl-note">${T('مدل‌های گفتار و صدا در پوشه داده Zuzo ذخیره می‌شوند و مدل‌های Qwen با Ollama دانلود می‌شوند. همه چیز خودکار است؛ فقط دکمه دانلود را بزن.', 'Speech and voice models are stored in Zuzo’s data folder and Qwen models are downloaded with Ollama. Everything is automatic; just press Download.')}</div>`;
    bindOfflineSettings(box);
  }

  function bindOfflineSettings(box) {
    $$('[data-live-dl]', box).forEach(b => b.onclick = () => downloadOne(b.dataset.liveDl));
    $$('[data-live-del]', box).forEach(b => b.onclick = async () => {
      const id = b.dataset.liveDel;
      b.disabled = true;
      try { await Z.liveModelsDelete(id); } catch (e) {}
      delete O.events[id];
      await refreshStatus();
    });
    $$('[data-live-cancel]', box).forEach(b => b.onclick = async () => { try { await Z.liveModelsCancel(); } catch (e) {} });
    const all = $('#zz-live-mdl-all', box); if (all) all.onclick = () => downloadAll();
    const cancel = $('#zz-live-mdl-cancel', box); if (cancel) cancel.onclick = async () => { try { await Z.liveModelsCancel(); } catch (e) {} O.downloadingAll = false; };
    const folder = $('#zz-live-mdl-folder', box); if (folder) folder.onclick = () => { try { if (O.status && O.status.dir && Z.openPath) Z.openPath(O.status.dir); } catch (e) {} };
  }

  async function downloadOne(id) {
    if (!HASZ || !Z.liveModelsDownload) return { ok: false };
    O.events[id] = { type: 'component', id, phase: 'prepare', percent: 0 };
    renderOfflineSettings();
    let r;
    try { r = await Z.liveModelsDownload(id); } catch (e) { r = { ok: false, error: e.message || String(e) }; }
    if (r && r.ok) { delete O.events[id]; }
    else if (r && r.error !== 'cancelled') { O.events[id] = { type: 'component', id, phase: 'error', error: r.error || 'error' }; }
    else { delete O.events[id]; }
    await refreshStatus();
    return r;
  }

  async function downloadAll() {
    if (O.downloadingAll) return;
    O.downloadingAll = true;
    try {
      for (const id of REQUIRED_ALL) {
        if (compInstalled(id)) continue;
        const r = await downloadOne(id);
        if (!r || !r.ok) break;
      }
    } finally { O.downloadingAll = false; renderOfflineSettings(); }
  }

  function onModelEvent(ev) {
    if (!ev || ev.type !== 'component' || !ev.id) return;
    if (ev.phase === 'done') { delete O.events[ev.id]; }
    else if (ev.phase === 'error' || ev.phase === 'cancelled') { if (ev.phase === 'error') O.events[ev.id] = ev; else delete O.events[ev.id]; }
    else O.events[ev.id] = Object.assign({}, O.events[ev.id] || {}, ev);
    if (ev.phase === 'done' || ev.phase === 'error' || ev.phase === 'cancelled') refreshStatus();
    else { renderOfflineSettings(); updateLiveChips(); }
  }

  function initSettingsHook() {
    if (O.settingsBound) return;
    O.settingsBound = true;
    const prev = window.__zzAfterSettings;
    window.__zzAfterSettings = function (section, body) {
      if (typeof prev === 'function') { try { prev(section, body); } catch (e) { console.error('settings hook', e); } }
      if (section === 'live') {
        const box = $('#zz-live-offline-settings', body);
        if (box) { renderOfflineSettings(); refreshStatus(); }
      }
    };
  }

  /* ============================================================
     BOOT + EXPORTS
  ============================================================ */
  function boot() {
    if (!HASZ) return;
    try { if (Z.onLiveModelsEvent) Z.onLiveModelsEvent(onModelEvent); } catch (e) {}
    initSettingsHook();
    refreshStatus();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0));
  else setTimeout(boot, 0);

  window.ZZ_OFFLINE_LIVE = {
    start, stop, sendText, interrupt, pttDown, pttUp, setMode, setMuted, setVoice, setLang, setModel,
    refreshStatus, status: () => O.status, state: () => O, missingFor, compInstalled, downloadOne, downloadAll, ollamaModels: () => ((O.status && O.status.ollamaModels) || []),
  };
})();
