// Persian text front-end for pocket-tts-farsi-v2 (port of normalize_fa.py and
// the sentence / ezafe-aware chunking from training/farsi/synthesize.py).

const ZWNJ = "‌";
const PERSIAN_LETTERS = "آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی" + "ئ";
const KEPT_PUNCT = ".،؛؟!:";
const ALLOWED = new Set([...PERSIAN_LETTERS, ZWNJ, ...KEPT_PUNCT, " "]);
const CHAR_MAP = {
  "ي": "ی", "ى": "ی", "ۍ": "ی", "ې": "ی", "ك": "ک", "ڪ": "ک",
  "ة": "ه", "ۀ": "ه", "أ": "ا", "إ": "ا", "ٱ": "ا", "ٲ": "ا",
  "ٳ": "ا", "ؤ": "و", "ۂ": "ه", "ۃ": "ه", "ء": "", "ـ": "",
};
const DIACRITICS = /[ً-ٰٕۖ-ۭٖ-ٟ]/g;
const INVISIBLES = /[​‍‎‏‪-‮⁦-⁩﻿­]/g;
const PUNCT_MAP = {
  ",": "،", "?": "؟", ";": "؛", "٬": "", "٫": ".", "…": ".", "»": " ", "«": " ", "“": " ", "”": " ",
  "‘": " ", "’": " ", '"': " ", "'": " ", "`": " ", "(": " ", ")": " ", "[": " ", "]": " ", "{": " ",
  "}": " ", "–": " ", "—": " ", "−": " ", "-": " ", "‐": " ", "/": " ", "\\": " ", "*": " ", "_": " ",
  "|": " ", "×": " ", "=": " ", "+": " ",
};

const ONES = ["", "یک", "دو", "سه", "چهار", "پنج", "شش", "هفت", "هشت", "نه"];
const TEENS = ["ده", "یازده", "دوازده", "سیزده", "چهارده", "پانزده", "شانزده", "هفده", "هجده", "نوزده"];
const TENS = ["", "", "بیست", "سی", "چهل", "پنجاه", "شصت", "هفتاد", "هشتاد", "نود"];
const HUNDREDS = ["", "صد", "دویست", "سیصد", "چهارصد", "پانصد", "ششصد", "هفتصد", "هشتصد", "نهصد"];
const SCALES = [[10n ** 12n, "تریلیون"], [10n ** 9n, "میلیارد"], [10n ** 6n, "میلیون"], [10n ** 3n, "هزار"]];
const FRACTION_UNITS = { 1: "دهم", 2: "صدم", 3: "هزارم" };
const JOIN = " و ";

function underThousand(n) {
  const parts = [];
  if (n >= 100) { parts.push(HUNDREDS[Math.floor(n / 100)]); n %= 100; }
  if (n >= 20) { parts.push(TENS[Math.floor(n / 10)]); n %= 10; }
  if (n >= 10 && n < 20) { parts.push(TEENS[n - 10]); n = 0; }
  if (n > 0) parts.push(ONES[n]);
  return parts.join(JOIN);
}

function numberToWords(n) {
  n = BigInt(n);
  if (n === 0n) return "صفر";
  const parts = [];
  for (const [value, name] of SCALES) {
    if (n >= value) {
      const count = n / value; n %= value;
      const head = count === 1n && value === 1000n ? "" : underThousand(Number(count)) + " ";
      parts.push((head + name).trim());
    }
  }
  if (n > 0n) parts.push(underThousand(Number(n)));
  return parts.join(JOIN);
}

const oneByOne = (d) => [...d].map((c) => (c === "0" ? "صفر" : ONES[+c])).join(" ");

function numberToken(_, whole, frac) {
  if (whole.length > 12 || (whole.startsWith("0") && whole.length > 1))
    return " " + oneByOne(whole) + (frac ? " " + oneByOne(frac) : "") + " ";
  whole = whole.replace(/^0+/, "") || "0";
  let words = numberToWords(whole);
  if (frac) {
    frac = frac.replace(/0+$/, "");
    if (!frac) return " " + words + " ";
    const unit = FRACTION_UNITS[frac.length];
    words += unit ? " ممیز " + numberToWords(frac) + " " + unit : " ممیز " + oneByOne(frac);
  }
  return " " + words + " ";
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function normalize(text) {
  text = text.normalize("NFC").replace(INVISIBLES, "").replace(DIACRITICS, "");
  text = [...text].map((c) => (c in CHAR_MAP ? CHAR_MAP[c] : c)).join("");
  text = text.replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
  text = text.replace(/٬/g, "").replace(/٫/g, ".");
  text = text.replace(/[٪%]/g, " درصد ");
  text = text.replace(/(?<=\d),(?=\d\d\d\b)/g, "");
  text = text.replace(/(\d+)(?:[.](\d+))?/g, numberToken);
  text = [...text].map((c) => (c in PUNCT_MAP ? PUNCT_MAP[c] : c)).join("");
  text = [...text].map((c) => (ALLOWED.has(c) ? c : " ")).join("");
  text = text.replace(/‌+/g, ZWNJ);
  text = text.replace(/\s*‌\s*/g, (m) => (m.includes(" ") ? " " : ZWNJ));
  const L = `[${PERSIAN_LETTERS}]`;
  text = text.replace(new RegExp(`(?<!${L})‌|‌(?!${L})`, "g"), "");
  const P = `[${esc(KEPT_PUNCT)}]`;
  text = text.replace(new RegExp(`\\s+(${P})`, "g"), "$1");
  text = text.replace(new RegExp(`(${P})\\1+`, "g"), "$1");
  text = text.replace(/\s+/g, " ").trim();
  return text.replace(new RegExp(`^[${esc(KEPT_PUNCT)} ]+`), "");
}

const isPhonemic = (t) =>
  ![...t].some((c) => PERSIAN_LETTERS.includes(c)) && /[A-Za-z]/.test(t);

// Sentences (. ! ؟) and clauses (، ؛ :) of normalized Persian text.
// Returns [{text, end: "sentence"|"clause"}].
function splitPersian(text) {
  const out = [];
  for (const s of text.split(/(?<=[.!؟])\s+/)) {
    const clauses = s.split(/(?<=[،؛:])\s+/).filter((c) => c.trim());
    clauses.forEach((c, i) => out.push({ text: c.trim(), end: i === clauses.length - 1 ? "sentence" : "clause" }));
  }
  return out.filter((c) => /[^\s.!؟،؛:]/.test(c.text));
}

// Text handed to the G2P for one clause: punctuation removed ("؟" collides
// with the glottal-stop symbol, the rest is discarded by the G2P anyway).
const g2pInput = (clause) => clause.replace(/[.!؟?،؛:]/g, " ").replace(/\s+/g, " ").trim();

const TO_PH = { "/": "a", a: "A", "@": "?", $: "S", c: "C" };
const toPhonemes = (raw) => [...raw].map((c) => TO_PH[c] ?? c).join("").replace(/\s+/g, " ").trim();
const stripEzafe = (t) => t.replace(/1/g, "");

// ---------------- SentencePiece BPE (tokenizer_ph.model) ----------------
class BPE {
  constructor(pieces) {
    this.map = new Map();
    pieces.forEach(([p, score, type], id) => { if (type === 1) this.map.set(p, { id, score }); });
    this.cache = new Map();
  }
  encodeWord(w) {
    // w includes its leading ▁
    let syms = [...w];
    for (;;) {
      let best = -1, bestScore = -Infinity;
      for (let i = 0; i < syms.length - 1; i++) {
        const e = this.map.get(syms[i] + syms[i + 1]);
        if (e && e.score > bestScore) { best = i; bestScore = e.score; }
      }
      if (best < 0) break;
      syms.splice(best, 2, syms[best] + syms[best + 1]);
    }
    return syms.map((s) => (this.map.has(s) ? this.map.get(s).id : 0));
  }
  encode(text) {
    text = text.normalize("NFKC").replace(/\s+/g, " ").trim();
    if (!text) return [];
    const ids = [];
    for (const w of text.split(" ")) {
      const key = "▁" + w;
      let r = this.cache.get(key);
      if (!r) { r = this.encodeWord(key); this.cache.set(key, r); }
      ids.push(...r);
    }
    return ids;
  }
}

// ---------------- chunking (port of split_text / _pack) ----------------
// ezafe-marked words bind to the next word; so does a trailing conjunction ("va" = and)
const bindsToNext = (w) => w.endsWith("1") || w === "va" || w === "ke";

function pack(words, count, fits, nChunks, target) {
  const out = []; let cur = "";
  for (const w of words) {
    const trial = (cur + " " + w).trim();
    const owed = out.length < nChunks - 1;
    const bound = !!cur && bindsToNext(cur.split(" ").at(-1));
    if (cur && !bound && (!fits(trial) || (owed && count(trial) > target))) { out.push(cur); cur = w; }
    else cur = trial;
  }
  if (cur) out.push(cur);
  return out;
}

function packWords(piece, count, maxTokens) {
  const fits = (s) => count(s) <= maxTokens;
  if (fits(piece)) return [piece];
  const words = piece.split(" ");
  const total = count(piece);
  let n = Math.max(1, Math.ceil(total / maxTokens)), chunks;
  for (let k = 0; k < 4; k++) {
    chunks = pack(words, count, fits, n, Math.ceil(total / n));
    if (chunks.length <= n) return chunks;
    n = chunks.length;
  }
  return chunks;
}

// clauses: [{ph, end}] phonemized clauses (ezafe marks kept). Returns
// [{text (ezafe kept), end: "sentence"|"clause"|"none"}].
function planChunks(clauses, count, maxTokens = 18, minTokens = 8) {
  const fits = (s) => count(s) <= maxTokens;
  const parts = [];
  for (const c of clauses) {
    const ps = packWords(c.ph, count, maxTokens);
    ps.forEach((p, i) => parts.push({ text: p, end: i === ps.length - 1 ? c.end : "none" }));
  }
  const merged = [];
  for (const p of parts) {
    const prev = merged.at(-1);
    // keep a clause/sentence boundary (and its pause) when the chunk before it is long enough
    const keepApart = prev && prev.end !== "none" && count(prev.text) >= minTokens;
    if (prev && !keepApart && fits(prev.text + " " + p.text)) {
      prev.text += " " + p.text; prev.end = p.end;
    } else merged.push({ ...p });
  }
  for (let i = merged.length - 1; i > 0; i--) {
    if (count(merged[i].text) >= minTokens || merged[i - 1].end !== "none") continue;
    while (count(merged[i].text) < minTokens) {
      const ws = merged[i - 1].text.split(" ");
      if (ws.length < 2 || count(ws.slice(0, -1).join(" ")) < minTokens) break;
      if (bindsToNext(ws.at(-2))) break;
      merged[i - 1].text = ws.slice(0, -1).join(" ");
      merged[i].text = ws.at(-1) + " " + merged[i].text;
    }
  }
  return merged;
}

// Split long clause text (Persian words) into G2P windows of <= maxWords.
function g2pWindows(text, maxWords = 30) {
  const ws = text.split(" ").filter(Boolean), out = [];
  for (let i = 0; i < ws.length; i += maxWords) out.push(ws.slice(i, i + maxWords).join(" "));
  return out;
}
