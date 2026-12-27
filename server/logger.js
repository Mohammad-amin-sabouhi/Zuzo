'use strict';
const fs = require('fs');
const path = require('path');

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const ring = [];
const MAX_RING = 600;
let logFile = '';
let minLevel = LEVELS[String(process.env.ZUZO_LOG_LEVEL || 'info').toLowerCase()] || LEVELS.info;

function init(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    logFile = path.join(dir, 'server.log');
  } catch { logFile = ''; }
}

function setLevel(level) {
  if (LEVELS[level]) minLevel = LEVELS[level];
}

function format(level, msg, meta) {
  const ts = new Date().toISOString();
  let line = `[${ts}] ${level.toUpperCase()} ${msg}`;
  if (meta !== undefined) {
    try { line += ' ' + (typeof meta === 'string' ? meta : JSON.stringify(meta)); } catch { line += ' [meta]'; }
  }
  return line;
}

function log(level, msg, meta) {
  const lv = LEVELS[level] ? level : 'info';
  if (LEVELS[lv] < minLevel) return;
  const line = format(lv, msg, meta);
  ring.push({ ts: Date.now(), level: lv, msg: String(msg), meta: meta === undefined ? null : meta });
  if (ring.length > MAX_RING) ring.splice(0, ring.length - MAX_RING);
  if (lv === 'error') console.error(line);
  else if (lv === 'warn') console.warn(line);
  else console.log(line);
  if (logFile) {
    try { fs.appendFileSync(logFile, line + '\n'); } catch {}
  }
}

function recent(n = 200) {
  return ring.slice(-Math.max(1, Math.min(MAX_RING, Number(n) || 200)));
}

module.exports = {
  init, setLevel, log, recent,
  debug: (m, x) => log('debug', m, x),
  info: (m, x) => log('info', m, x),
  warn: (m, x) => log('warn', m, x),
  error: (m, x) => log('error', m, x),
};
