/* Pocket-TTS Farsi v2 Web Worker (WebGPU / WASM, local ONNX files). Source: hbsanaweb/pocket-tts-farsi-v2-webgpu. */
importScripts("zuzo-live://models/pocket/ort/ort.webgpu.min.js");
importScripts("pocket-text-worker.js");

const BASE = "zuzo-live://models/pocket/";
ort.env.wasm.wasmPaths = BASE + "ort/";
ort.env.wasm.numThreads = 1;

const SR = 24000, FRAME = 1920, L = 6, H = 16, HD = 64, DIM = 1024, LD = 32;
const TEMP = 0.3, EOS_THR = -2.0, MAX_TOK = 18, CAP_RATIO = 0.97;
const PAUSE = { none: 0.12, clause: 0.22, sentence: 0.38 };

const post = (type, data = {}, transfer = []) => self.postMessage({ type, ...data }, transfer);

async function fetchBuf(path) {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.arrayBuffer();
}

let flow, dec, g2pE, g2pD, bpe, lut, W, bos, device = "webgpu", variant = "q4";
const voiceCache = new Map();
const g2pCache = new Map();
let cancelledId = -1;

function f16ToF32(h) {
  const s = (h & 0x8000) >> 15, e = (h & 0x7c00) >> 10, f = h & 0x03ff;
  if (e === 0) return (s ? -1 : 1) * Math.pow(2, -14) * (f / 1024);
  if (e === 31) return f ? NaN : (s ? -Infinity : Infinity);
  return (s ? -1 : 1) * Math.pow(2, e - 15) * (1 + f / 1024);
}
const F16 = new Float32Array(65536);
for (let i = 0; i < 65536; i++) F16[i] = f16ToF32(i);

async function init(opts) {
  try { await initOnce(opts); }
  catch (err) {
    if (device === 'webgpu' && !opts._wasmRetry) {
      post("status", { text: "WebGPU unavailable, falling back to WASM…" });
      flow = dec = g2pE = g2pD = null; voiceCache.clear(); g2pCache.clear();
      return init(Object.assign({}, opts, { device: 'wasm', _wasmRetry: true }));
    }
    throw err;
  }
}
async function initOnce(opts) {
  const t0 = performance.now();
  let adapter = null;
  if (opts.device !== "wasm" && "gpu" in navigator) {
    try { adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" }); } catch {}
  }
  device = adapter ? "webgpu" : "wasm";
  variant = "q4";
  const flowFile = "onnx/flow_lm_step_q4.onnx";
  const decFile = "onnx/mimi_decoder.onnx";
  post("info", { device, variant, files: [flowFile, decFile] });
  const files = [flowFile, decFile, "onnx/g2p_encoder_kv.onnx", "onnx/g2p_decoder_kv.onnx", "text_embeddings.f16.bin",
    "latent_proj.f32.bin", "bos_emb.f32.bin", "tokenizer_ph.json"];
  const [flowB, decB, geB, gdB, lutB, wB, bosB, tokB] = await Promise.all(files.map(fetchBuf));
  const tDl = performance.now();
  lut = new Uint16Array(lutB); W = new Float32Array(wB); bos = new Float32Array(bosB);
  bpe = new BPE(JSON.parse(new TextDecoder().decode(tokB)).pieces);
  post("status", { text: "compiling model…" });
  const gpuOpts = { executionProviders: [device], graphOptimizationLevel: "all" };
  const flowOpts = { ...gpuOpts };
  if (device === "webgpu") {
    flowOpts.preferredOutputLocation = {};
    for (let i = 0; i < L; i++) { flowOpts.preferredOutputLocation[`present_key_${i}`] = "gpu-buffer"; flowOpts.preferredOutputLocation[`present_value_${i}`] = "gpu-buffer"; }
  }
  flow = await ort.InferenceSession.create(flowB, flowOpts);
  [dec, g2pE, g2pD] = await Promise.all([
    ort.InferenceSession.create(decB, gpuOpts),
    ort.InferenceSession.create(geB, { executionProviders: ["wasm"] }),
    ort.InferenceSession.create(gdB, { executionProviders: ["wasm"] }),
  ]);
  const tInit = performance.now();
  const vs = await voiceState(opts.voice || "female_short");
  await generateChunk(vs, "salAm", 3);
  post("ready", { device, variant, downloadMs: tDl - t0, initMs: tInit - tDl, warmMs: performance.now() - tInit });
}

async function g2p(text) {
  if (g2pCache.has(text)) return g2pCache.get(text);
  const bytes = new TextEncoder().encode(text);
  const ids = new BigInt64Array(bytes.length + 1);
  bytes.forEach((b, i) => (ids[i] = BigInt(b + 3))); ids[bytes.length] = 1n;
  const enc = await g2pE.run({ input_ids: new ort.Tensor("int64", ids, [1, ids.length]) });
  const feed = {};
  for (const i of [0, 1]) {
    feed[`cross_key_${i}`] = enc[`cross_key_${i}`]; feed[`cross_value_${i}`] = enc[`cross_value_${i}`];
    feed[`past_key_${i}`] = new ort.Tensor("float32", new Float32Array(0), [1, 6, 0, 64]);
    feed[`past_value_${i}`] = new ort.Tensor("float32", new Float32Array(0), [1, 6, 0, 64]);
  }
  const out = []; let tok = 0;
  const maxLen = Math.min(512, bytes.length * 2 + 16);
  for (let s = 0; s < maxLen; s++) {
    feed.token = new ort.Tensor("int64", BigInt64Array.from([BigInt(tok)]), [1, 1]);
    const r = await g2pD.run(feed);
    const v = r.logits.data; let best = 0;
    for (let i = 1; i < v.length; i++) if (v[i] > v[best]) best = i;
    for (const i of [0, 1]) { feed[`past_key_${i}`] = r[`present_key_${i}`]; feed[`past_value_${i}`] = r[`present_value_${i}`]; }
    if (best === 1) break;
    out.push(best); tok = best;
  }
  const res = new TextDecoder().decode(new Uint8Array(out.filter((x) => x >= 3).map((x) => x - 3)));
  g2pCache.set(text, res);
  return res;
}

function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
const noiseT = () => {
  const n = new Float32Array(LD), sd = Math.sqrt(TEMP);
  for (let i = 0; i < LD; i++) n[i] = gauss() * sd;
  return new ort.Tensor("float32", n, [1, LD]);
};
function emptyPast() {
  const p = [];
  for (let i = 0; i < 2 * L; i++) p.push(new ort.Tensor("float32", new Float32Array(0), [1, H, 0, HD]));
  return p;
}
async function step(embeds, S, past) {
  const feed = { inputs_embeds: new ort.Tensor("float32", embeds, [1, S, DIM]), noise: noiseT() };
  for (let i = 0; i < L; i++) { feed[`past_key_${i}`] = past[2 * i]; feed[`past_value_${i}`] = past[2 * i + 1]; }
  const o = await flow.run(feed);
  const presents = [];
  for (let i = 0; i < L; i++) presents.push(o[`present_key_${i}`], o[`present_value_${i}`]);
  return { latent: o.latent.data, eos: o.eos_logit.data[0], presents };
}
const dispose = (ts) => ts.forEach((t) => { try { t.dispose(); } catch {} });

function proj(lat) {
  const x = new Float32Array(DIM);
  for (let r = 0; r < DIM; r++) { let s = 0; const o = r * LD; for (let c = 0; c < LD; c++) s += W[o + c] * lat[c]; x[r] = s; }
  return x;
}

async function voiceFromEmbeds(emb, frames) {
  const r = await step(emb, frames, emptyPast());
  return r.presents;
}

async function voiceState(name) {
  if (voiceCache.has(name)) return voiceCache.get(name);
  const buf = await fetchBuf(`voices/${name}.f32.bin`);
  const emb = new Float32Array(buf);
  const pres = await voiceFromEmbeds(emb, emb.length / DIM);
  voiceCache.set(name, pres);
  return pres;
}

let stats = { steps: 0, stepMs: 0 };
async function generateChunk(voice, ph, maxFrames) {
  const ids = bpe.encode(ph);
  const cap = maxFrames || Math.ceil((ids.length / 3 + 2) * 12.5);
  const emb = new Float32Array(ids.length * DIM);
  ids.forEach((id, j) => { const o = id * DIM; for (let k = 0; k < DIM; k++) emb[j * DIM + k] = F16[lut[o + k]]; });
  let r = await step(emb, ids.length, voice);
  let past = r.presents;
  let x = proj(bos);
  const lats = [];
  const t = performance.now();
  for (let s = 0; s < cap; s++) {
    r = await step(x, 1, past);
    dispose(past); past = r.presents;
    if (r.eos > EOS_THR) break;
    lats.push(r.latent); x = proj(r.latent);
  }
  dispose(past);
  stats.steps += lats.length + 1; stats.stepMs += performance.now() - t;
  if (!lats.length) return { audio: new Float32Array(0), frames: 0, cap };
  const lat = new Float32Array(lats.length * LD);
  lats.forEach((l, i) => lat.set(l, i * LD));
  const { audio } = await dec.run({ latent: new ort.Tensor("float32", lat, [1, lats.length, LD]) });
  const a = new Float32Array(await audio.getData());
  try { audio.dispose(); } catch {}
  return { audio: a, frames: lats.length, cap };
}

function trimSilence(a, keepMs = 120) {
  if (!a.length) return a;
  let s2 = 0; for (const v of a) s2 += v * v;
  const rms = Math.sqrt(s2 / a.length); if (rms <= 0) return a;
  const win = Math.floor(0.02 * SR), thr = 0.04 * rms; let first = -1, last = -1;
  for (let i = 0; i < Math.max(a.length - win, 1); i += win) {
    let e = 0; for (let j = i; j < i + win && j < a.length; j++) e += a[j] * a[j];
    if (Math.sqrt(e / win) > thr) { if (first < 0) first = i; last = i; }
  }
  if (first < 0) return a;
  const m = Math.floor(keepMs / 1000 * SR);
  return a.slice(Math.max(0, first - m), Math.min(a.length, last + win + m));
}

const concat = (arrs) => { const n = arrs.reduce((s, a) => s + a.length, 0), o = new Float32Array(n); let p = 0; for (const a of arrs) { o.set(a, p); p += a.length; } return o; };

async function robustChunk(voice, ph, depth = 0) {
  const text = stripEzafe(ph).replace(/\s+/g, " ").trim();
  let shortest = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await generateChunk(voice, text);
    if (r.frames < CAP_RATIO * r.cap) return trimSilence(r.audio);
    if (!shortest || r.audio.length < shortest.length) shortest = r.audio;
  }
  const words = ph.split(" ");
  if (depth >= 2 || words.length < 4) return trimSilence(shortest);
  const half = words.length >> 1;
  const a = await robustChunk(voice, words.slice(0, half).join(" "), depth + 1);
  const b = await robustChunk(voice, words.slice(half).join(" "), depth + 1);
  return concat([a, new Float32Array(Math.floor(0.05 * SR)), b]);
}

async function synth({ text, voice, id }) {
  const t0 = performance.now();
  stats = { steps: 0, stepMs: 0 };
  const count = (s) => bpe.encode(stripEzafe(s)).length;
  let clauses;
  if (isPhonemic(text)) {
    clauses = text.split(/(?<=[.!,])\s+|\n+/).map((c) => ({ ph: c.replace(/[.!,]/g, " ").replace(/\s+/g, " ").trim(), end: /[.!]$/.test(c.trim()) ? "sentence" : "clause" })).filter((c) => c.ph);
  } else {
    const norm = normalize(text);
    if (!norm) throw new Error("No Persian text found.");
    clauses = [];
    for (const c of splitPersian(norm)) {
      const parts = [];
      for (const w of g2pWindows(g2pInput(c.text))) parts.push(toPhonemes(await g2p(w)));
      const ph = parts.join(" ").trim();
      if (ph) clauses.push({ ph, end: c.end });
    }
  }
  const tG2p = performance.now();
  const chunks = planChunks(clauses, count, MAX_TOK);
  post("plan", { id, chunks: chunks.map((c) => stripEzafe(c.text)), g2pMs: tG2p - t0 });
  const vs = await voiceState(voice);
  const pieces = [];
  for (let i = 0; i < chunks.length; i++) {
    if (cancelledId === id) return;
    let a = await robustChunk(vs, chunks[i].text);
    if (cancelledId === id) return;
    if (i < chunks.length - 1) a = concat([a, new Float32Array(Math.floor(PAUSE[chunks[i].end] * SR))]);
    pieces.push(a);
    const copy = a.slice();
    post("chunk", { id, index: i, total: chunks.length, audio: copy }, [copy.buffer]);
  }
  const all = concat(pieces);
  const ms = performance.now() - t0;
  post("done", { id, ms, g2pMs: tG2p - t0, seconds: all.length / SR, steps: stats.steps, stepMs: stats.stepMs / Math.max(1, stats.steps) });
}

let queue = Promise.resolve();
self.onmessage = (e) => {
  const m = e.data;
  if (m.type === "cancel") { cancelledId = m.id; return; }
  queue = queue.then(async () => {
    try {
      if (m.type === "init") await init(m);
      else if (m.type === "synth") await synth(m);
    } catch (err) {
      post("error", { id: m.id, message: String(err && err.message || err) });
    }
  });
};
