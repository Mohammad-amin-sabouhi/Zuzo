'use strict';
const { proxyFetch } = require('./http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { spawn, execFile } = require('child_process');
const dns = require('dns').promises;

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.cache', '__pycache__', 'venv', '.venv']);
const MAX_READ = 16000;
const MAX_FETCH_BYTES = 1024 * 1024;

function isPrivateIp(ip) {
  if (!ip) return true;
  const s = String(ip).toLowerCase();
  if (s.includes(':')) {
    if (s === '::' || s === '::1') return true;
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s);
    if (mapped) return isPrivateIp(mapped[1]);
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(s);
  }
  const p = s.split('.').map(Number);
  if (p.length !== 4 || p.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = p;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 192 && b === 0 && p[2] === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

async function assertPublicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error('Invalid URL.'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('Only http and https URLs are allowed.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (!host) throw new Error('Invalid URL.');
  if (/^localhost$/i.test(host) || /\.localhost$/i.test(host)) throw new Error('Local addresses are not allowed.');
  let addrs;
  try { addrs = await dns.lookup(host, { all: true }); }
  catch { throw new Error('Host not found: ' + host); }
  if (!addrs.length || addrs.some(a => isPrivateIp(a.address))) throw new Error('Private network addresses are not allowed.');
  return u;
}

function truncate(s, n) {
  s = String(s == null ? '' : s);
  return s.length > n ? s.slice(0, n) + `\n… [${s.length - n} more characters truncated]` : s;
}

function safePath(workspace, rel) {
  const root = path.resolve(workspace || '.');
  const p = path.resolve(root, String(rel || '.').replace(/^([\\/])+/, ''));
  const r = path.relative(root, p);
  if (r === '..' || r.startsWith('..' + path.sep) || path.isAbsolute(r)) throw new Error('Path is outside the workspace: ' + rel);
  return p;
}

function stripHtml(html) {
  return String(html)
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|br|section|article)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
}

const TOOL_SCHEMAS = [
  { type: 'function', function: { name: 'list_files', description: 'List files and folders in the workspace. Use empty path for the workspace root.', parameters: { type: 'object', properties: { path: { type: 'string', description: 'Relative folder path (default ".")' }, depth: { type: 'integer', description: 'Max depth 1-4 (default 2)' } } } } },
  { type: 'function', function: { name: 'read_file', description: 'Read a text file from the workspace. Returns numbered lines.', parameters: { type: 'object', properties: { path: { type: 'string' }, start_line: { type: 'integer' }, end_line: { type: 'integer' } }, required: ['path'] } } },
  { type: 'function', function: { name: 'write_file', description: 'Create or fully overwrite a file in the workspace with the given content.', parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } } },
  { type: 'function', function: { name: 'edit_file', description: 'Replace an exact piece of text in an existing workspace file.', parameters: { type: 'object', properties: { path: { type: 'string' }, old_text: { type: 'string' }, new_text: { type: 'string' }, replace_all: { type: 'boolean' } }, required: ['path', 'old_text', 'new_text'] } } },
  { type: 'function', function: { name: 'search_files', description: 'Search text in workspace files and return matching lines with path and line number.', parameters: { type: 'object', properties: { query: { type: 'string' }, path: { type: 'string', description: 'Relative folder (default ".")' }, is_regex: { type: 'boolean' } }, required: ['query'] } } },
  { type: 'function', function: { name: 'run_command', description: 'Run a shell command in the workspace. On Windows PowerShell is used by default; commands containing && or || run in cmd.exe. The user must approve each command unless auto-approve is enabled.', parameters: { type: 'object', properties: { command: { type: 'string' }, cwd: { type: 'string', description: 'Relative working folder (optional)' }, timeout: { type: 'integer', description: 'Seconds, max 300' } }, required: ['command'] } } },
  { type: 'function', function: { name: 'remember', description: 'Save an important long-term fact about the user or project into MEMORY.md.', parameters: { type: 'object', properties: { fact: { type: 'string' } }, required: ['fact'] } } },
  { type: 'function', function: { name: 'fetch_url', description: 'Fetch a public web URL and return its readable text (max 8000 chars).', parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } } },
  { type: 'function', function: { name: 'web_search', description: 'Search the public web with DuckDuckGo and return titles, URLs and snippets.', parameters: { type: 'object', properties: { query: { type: 'string' }, max_results: { type: 'integer', description: '1-10 (default 5)' } }, required: ['query'] } } },
  { type: 'function', function: { name: 'get_time', description: 'Get the current date and time on the server.', parameters: { type: 'object', properties: {} } } },
];

async function runShell(command, cwd, timeoutSec, signal) {
  return new Promise((resolve) => {
    if (signal && signal.aborted) { resolve({ output: 'Stopped.', code: -1 }); return; }
    const isWin = process.platform === 'win32';
    const unquoted = String(command).replace(/"[^"]*"|'[^']*'/g, '');
    const useCmd = /&&|\|\|/.test(unquoted);
    let file, args;
    if (isWin) {
      if (useCmd) {
        file = 'powershell.exe';
        args = ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', "$OutputEncoding=[Console]::OutputEncoding=[Text.Encoding]::UTF8; cmd.exe /d /s /c '" + String(command).replace(/'/g, "''") + "'; exit $LASTEXITCODE"];
      } else {
        file = 'powershell.exe';
        args = ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', '$OutputEncoding=[Console]::OutputEncoding=[Text.Encoding]::UTF8; ' + command];
      }
    } else {
      file = '/bin/sh';
      args = ['-c', command];
    }
    let child;
    try {
      child = spawn(file, args, { cwd, windowsHide: true, env: { ...process.env } });
    } catch (e) { resolve({ output: 'Failed to start command: ' + e.message, code: -1 }); return; }
    let out = '', err = '', done = false, timer = null;
    const killTree = () => {
      try {
        if (isWin && child.pid) execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }, () => {});
        else child.kill('SIGKILL');
      } catch {}
    };
    const finish = (code, note) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (signal) { try { signal.removeEventListener('abort', onAbort); } catch {} }
      let text = (out + (err ? (out ? '\n' : '') + err : '')).trim();
      if (note) text = (text ? text + '\n' : '') + note;
      resolve({ output: truncate(text || '(no output)', 18000), code });
    };
    const onAbort = () => { killTree(); finish(-1, 'Stopped.'); };
    if (signal) { try { signal.addEventListener('abort', onAbort, { once: true }); } catch {} }
    timer = setTimeout(() => { killTree(); finish(-1, `⏱ Command timed out after ${timeoutSec}s.`); }, timeoutSec * 1000);
    child.stdout.on('data', d => { out += d.toString('utf8'); if (out.length > 60000) out = out.slice(0, 60000); });
    child.stderr.on('data', d => { err += d.toString('utf8'); if (err.length > 60000) err = err.slice(0, 60000); });
    child.on('error', e => finish(-1, 'Failed to run command: ' + e.message));
    child.on('close', code => finish(code == null ? -1 : code, code === 0 ? '' : `\n[exit code: ${code}]`));
  });
}

async function fetchText(rawUrl, maxBytes = MAX_FETCH_BYTES, timeoutMs = 15000) {
  let current = String(rawUrl || '').trim();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let res = null;
    for (let hop = 0; hop < 4; hop++) {
      const u = await assertPublicUrl(current);
      res = await proxyFetch(u.toString(), {
        signal: ctrl.signal,
        redirect: 'manual',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ZuzoServer/1.0)', Accept: 'text/html,text/plain,application/json' },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        const next = new URL(res.headers.get('location'), u).toString();
        try { if (res.body) await res.body.cancel(); } catch {}
        current = next;
        res = null;
        continue;
      }
      break;
    }
    if (!res) throw new Error('Too many redirects.');
    if (!res.ok) { try { if (res.body) await res.body.cancel(); } catch {} throw new Error('HTTP ' + res.status); }
    const ct = res.headers.get('content-type') || '';
    let raw = '';
    if (res.body) {
      const reader = res.body.getReader();
      const dec = new TextDecoder('utf-8');
      let total = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) { try { await reader.cancel(); } catch {} break; }
        raw += dec.decode(value, { stream: true });
      }
      raw += dec.decode();
    } else {
      raw = await res.text();
    }
    return { url: current, contentType: ct, raw };
  } finally { clearTimeout(t); }
}

async function webSearch(query, maxResults = 5) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Search query is empty.');
  const n = Math.max(1, Math.min(10, Number(maxResults) || 5));
  const url = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q);
  const { raw } = await fetchText(url, MAX_FETCH_BYTES, 15000);
  const results = [];
  const re = /<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>)?/gi;
  let m;
  while ((m = re.exec(raw)) && results.length < n) {
    let link = m[1].replace(/&amp;/g, '&');
    try {
      const u = new URL(link, 'https://duckduckgo.com');
      const uddg = u.searchParams.get('uddg');
      if (uddg) link = decodeURIComponent(uddg);
    } catch {}
    const title = stripHtml(m[2] || '').replace(/\s+/g, ' ').trim();
    const snippet = stripHtml(m[3] || '').replace(/\s+/g, ' ').trim();
    if (title && link) results.push({ title, url: link, snippet });
  }
  return results;
}

function createExecutor({ workspace, memory, requestApproval, emit, settings, signal, mcp, mcpSchemas }) {
  const ws = path.resolve(workspace || '.');
  const cfg = settings || {};
  const safeEmit = (ev) => { try { if (typeof emit === 'function') emit(ev); } catch {} };
  const exec = async (name, args) => {
    args = args || {};
    switch (name) {
      case 'list_files': {
        const root = safePath(ws, args.path || '.');
        const maxDepth = Math.max(1, Math.min(4, Number(args.depth) || 2));
        const lines = [];
        const walk = async (dir, depth, prefix) => {
          let entries;
          try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { lines.push(prefix + '[error: ' + e.message + ']'); return; }
          entries.sort((a, b) => (Number(b.isDirectory()) - Number(a.isDirectory())) || a.name.localeCompare(b.name));
          for (const e of entries) {
            if (e.name.startsWith('.') && e.name !== '.env.example') continue;
            if (e.isDirectory() && SKIP_DIRS.has(e.name)) continue;
            const full = path.join(dir, e.name);
            if (e.isDirectory()) {
              lines.push(prefix + e.name + '/');
              if (depth < maxDepth) await walk(full, depth + 1, prefix + '  ');
            } else {
              let size = 0; try { size = (await fsp.stat(full)).size; } catch {}
              lines.push(prefix + e.name + ` (${size} B)`);
            }
            if (lines.length > 400) { lines.push('… (list truncated)'); return; }
          }
        };
        await walk(root, 1, '');
        return 'Contents of ' + (args.path || '.') + ':\n' + (lines.join('\n') || '(empty)');
      }
      case 'read_file': {
        const p = safePath(ws, args.path);
        const st = await fsp.stat(p);
        if (st.size > 800 * 1024) throw new Error('File is too large (over 800 KB).');
        const raw = await fsp.readFile(p, 'utf8');
        if (raw.includes('\u0000')) throw new Error('File is not text.');
        const lines = raw.split(/\r?\n/);
        const start = Math.max(1, Number(args.start_line) || 1);
        const end = Math.min(lines.length, Number(args.end_line) || start + 249, start + 499);
        const body = lines.slice(start - 1, end).map((l, i) => `${start + i}: ${l}`).join('\n');
        return truncate(`File ${args.path} (lines ${start}–${Math.min(end, lines.length)} of ${lines.length}):\n${body}`, MAX_READ);
      }
      case 'write_file': {
        const p = safePath(ws, args.path);
        await fsp.mkdir(path.dirname(p), { recursive: true });
        await fsp.writeFile(p, String(args.content ?? ''), 'utf8');
        safeEmit({ type: 'file_change', path: path.relative(ws, p), action: 'write' });
        return `File saved: ${args.path} (${String(args.content ?? '').length} chars)`;
      }
      case 'edit_file': {
        const p = safePath(ws, args.path);
        const raw = await fsp.readFile(p, 'utf8');
        const oldT = String(args.old_text ?? '');
        if (!oldT) throw new Error('old_text is empty.');
        if (!raw.includes(oldT)) throw new Error('The target text was not found in the file. Read the file again.');
        const n = args.replace_all ? raw.split(oldT).join(String(args.new_text ?? '')) : raw.replace(oldT, () => String(args.new_text ?? ''));
        await fsp.writeFile(p, n, 'utf8');
        safeEmit({ type: 'file_change', path: path.relative(ws, p), action: 'edit' });
        return `File edited: ${args.path}`;
      }
      case 'search_files': {
        const root = safePath(ws, args.path || '.');
        if (String(args.query || '').length > 500) throw new Error('Search pattern is too long.');
        let re;
        try { re = args.is_regex ? new RegExp(args.query, 'i') : new RegExp(String(args.query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); }
        catch (e) { throw new Error('Invalid search pattern: ' + e.message); }
        const hits = []; let scanned = 0;
        const walk = async (dir) => {
          if (hits.length >= 120 || scanned > 800) return;
          let entries; try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
          for (const e of entries) {
            if (hits.length >= 120 || scanned > 800) return;
            if (e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue;
            const full = path.join(dir, e.name);
            if (e.isDirectory()) { await walk(full); continue; }
            let st; try { st = await fsp.stat(full); } catch { continue; }
            if (st.size > 512 * 1024) continue;
            scanned++;
            let txt; try { txt = await fsp.readFile(full, 'utf8'); } catch { continue; }
            if (txt.includes('\u0000')) continue;
            txt.split(/\r?\n/).forEach((line, i) => {
              if (hits.length < 120 && re.test(line)) hits.push(`${path.relative(ws, full)}:${i + 1}: ${line.trim().slice(0, 220)}`);
            });
          }
        };
        await walk(root);
        return hits.length ? `Search results (${hits.length}):\n` + hits.join('\n') : 'No matches found.';
      }
      case 'run_command': {
        const command = String(args.command || '').trim();
        if (!command) throw new Error('Command is empty.');
        let cwd = ws;
        if (args.cwd) cwd = safePath(ws, args.cwd);
        try { if (!(await fsp.stat(cwd)).isDirectory()) cwd = ws; } catch { cwd = ws; }
        const timeout = Math.max(5, Math.min(300, Number(args.timeout) || Number(cfg.commandTimeout) || 60));
        if (signal && signal.aborted) throw Object.assign(new Error('stopped'), { name: 'AbortError' });
        if (!cfg.autoApproveCommands && requestApproval) {
          const ok = await requestApproval({ kind: 'command', command, cwd: path.relative(ws, cwd) || '.', timeout });
          if (signal && signal.aborted) throw Object.assign(new Error('stopped'), { name: 'AbortError' });
          if (!ok) return 'The user denied this command. Do not run it; explain or suggest an alternative.';
        } else if (!cfg.autoApproveCommands && !requestApproval) {
          return 'Command approval is required, but no approval channel is available. Ask the user to enable auto-approve or approve from the dashboard.';
        }
        const r = await runShell(command, cwd, timeout, signal);
        return `$ ${command}\n${r.output}`;
      }
      case 'remember': {
        const fact = String(args.fact || '').trim();
        if (!fact) throw new Error('Fact is empty.');
        if (memory && typeof memory.append === 'function') await memory.append(fact);
        safeEmit({ type: 'memory_updated' });
        return 'Saved to long-term memory.';
      }
      case 'fetch_url': {
        const { url, contentType, raw } = await fetchText(args.url, MAX_FETCH_BYTES, 15000);
        const text = contentType.includes('html') ? stripHtml(raw) : raw;
        return `Content of ${url}:\n` + truncate(text, 8000);
      }
      case 'web_search': {
        const results = await webSearch(args.query, args.max_results);
        if (!results.length) return 'No search results found.';
        return results.map((r, i) => `${i + 1}. ${r.title}\n${r.url}\n${r.snippet}`).join('\n\n');
      }
      case 'get_time': {
        return new Date().toString();
      }
      default: {
        if (mcp && typeof name === 'string' && name.startsWith('mcp__')) return await mcp.call(name, args);
        throw new Error('Unknown tool: ' + name);
      }
    }
  };

  const FILE_TOOLS = new Set(['list_files', 'read_file', 'write_file', 'edit_file', 'search_files']);
  exec.schemas = () => {
    const list = TOOL_SCHEMAS.filter(t => {
      const n = t.function.name;
      if (n === 'fetch_url' && cfg.webEnabled === false) return false;
      if (n === 'web_search' && cfg.webEnabled === false) return false;
      if (n === 'remember' && cfg.memoryEnabled === false) return false;
      if (FILE_TOOLS.has(n) && cfg.fileToolsEnabled === false) return false;
      if (n === 'run_command' && cfg.terminalEnabled === false) return false;
      return true;
    });
    if (cfg.toolsEnabled === false) return [];
    if (cfg.mcpEnabled !== false && Array.isArray(mcpSchemas) && mcpSchemas.length) return list.concat(mcpSchemas);
    return list;
  };
  return exec;
}

module.exports = { createExecutor, TOOL_SCHEMAS, safePath, runShell, fetchText, webSearch };
