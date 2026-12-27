'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');

let safeStorage = null;
try { ({ safeStorage } = require('electron')); } catch {}
const ENC_PREFIX = 'enc:v1:';

function canEncrypt() {
  try { return !!(safeStorage && typeof safeStorage.isEncryptionAvailable === 'function' && safeStorage.isEncryptionAvailable()); }
  catch { return false; }
}

class Store {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.file = path.join(dataDir, 'state.json');
    this.libraryDir = path.join(dataDir, 'library');
    this.memoryDir = path.join(dataDir, 'memory');
    this.workspaceDir = path.join(dataDir, 'workspace');
    this.backgroundsDir = path.join(dataDir, 'backgrounds');
    this._queue = Promise.resolve();
    for (const d of [dataDir, this.libraryDir, this.memoryDir, this.workspaceDir, this.backgroundsDir]) {
      fs.mkdirSync(d, { recursive: true });
    }
    this._ensureMemory();
  }
  _backgroundPresets() {
    return [
      { id: 'silver', file: 'bg-01.png', nameFa: 'نقره مایع', nameEn: 'Liquid Silver', src: 'file_01MATR1SQBKTBY03Q37Q1J5V2H', wallpaper: 'image (1).png' },
      { id: 'crystal', file: 'bg-02.png', nameFa: 'کریستال', nameEn: 'Crystal', src: 'file_01MATR3XK2453VW6C6A0TXDTN9', wallpaper: 'image.png' },
      { id: 'chrome', file: 'bg-03.png', nameFa: 'موج کروم', nameEn: 'Chrome Wave', src: 'file_01MATR6AQNGQMAQ5C7XWDRE9G8', wallpaper: 'image (2).png' },
      { id: 'stone', file: 'bg-04.png', nameFa: 'سنگ', nameEn: 'Stone', src: 'file_01MATR8MC1N25S4PXMVGXJYJP2', wallpaper: 'image (4).png' },
      { id: 'spiral', file: 'bg-05.png', nameFa: 'مارپیچ', nameEn: 'Spiral', src: 'file_01MATRAVKV4NJF84381X39DT89', wallpaper: 'image (3).png' },
      { id: 'galaxy', file: 'bg-06.png', nameFa: 'کهکشان', nameEn: 'Galaxy', src: 'file_01MATRDXWQXY0HCZBP4VACS0C3', wallpaper: 'image (5).png' },
      { id: 'glass', file: 'bg-07.png', nameFa: 'شیشه', nameEn: 'Glass', src: 'file_01MATRJZMTXGKDA7QXBGTSVKDJ', wallpaper: 'image (6).png' },
      { id: 'layers', file: 'bg-08.png', nameFa: 'لایه‌ها', nameEn: 'Layers', src: 'file_01MATRMZJWHW0WQ0YPBFD9PZHY', wallpaper: 'image (7).png' },
      { id: 'tunnel', file: 'bg-09.png', nameFa: 'تونل', nameEn: 'Tunnel', src: 'file_01MATRQ0QPJR7BS1P5QXXN42S2', wallpaper: 'image (8).png' },
    ];
  }
  ensureBackgrounds() {
    const presets = this._backgroundPresets();
    const home = os.homedir();
    const roots = [
      path.join(__dirname, '..', '..', 'assets', 'backgrounds'),
      path.join(process.resourcesPath || '', 'assets', 'backgrounds'),
    ];
    const projectRoot = path.join(__dirname, '..', '..');
    for (const p of presets) {
      const dest = path.join(this.backgroundsDir, p.file);
      if (fs.existsSync(dest)) continue;
      const candidates = [
        path.join(home, '.capy', 'files', p.src, 'image.png'),
        path.join(projectRoot, 'wallpaper', p.wallpaper || ''),
        path.join(projectRoot, 'Wallpaper', p.wallpaper || ''),
        ...roots.map(r => path.join(r, p.file)),
      ];
      for (const src of candidates) {
        try {
          if (src && fs.existsSync(src)) { fs.copyFileSync(src, dest); break; }
        } catch {}
      }
    }
    return presets;
  }
  listBackgrounds() {
    this.ensureBackgrounds();
    return this._backgroundPresets().filter(p => fs.existsSync(path.join(this.backgroundsDir, p.file))).map(p => ({
      id: p.id, nameFa: p.nameFa, nameEn: p.nameEn, file: p.file, url: 'zuzo-local://bg/' + p.file,
    }));
  }
  _ensureMemory() {
    const files = {
      'MEMORY.md': '# حافظه Zuzo\n\nاین فایل حافظه بلندمدت دستیار است. نکات مهم گفتگوها اینجا ذخیره می‌شوند.\n',
      'USER.md': '# پروفایل کاربر\n\n- نام: \n- زبان: فارسی\n- ترجیح‌ها: \n',
      'SOUL.md': '# شخصیت Zuzo\n\nدستیار دقیق، صادق، مختصر و مفید. پاسخ‌ها را به زبان کاربر می‌دهد و برای کارهای فنی راه‌حل عملی ارائه می‌کند.\n',
    };
    for (const [name, body] of Object.entries(files)) {
      const p = path.join(this.memoryDir, name);
      if (!fs.existsSync(p)) fs.writeFileSync(p, body, 'utf8');
    }
  }
  _encryptState(state) {
    try {
      if (!state || typeof state !== 'object') return state;
      const out = { ...state };
      if (Array.isArray(state.providers)) {
        out.providers = state.providers.map(p => {
          if (!p || typeof p !== 'object') return p;
          const key = typeof p.apiKey === 'string' ? p.apiKey : '';
          if (!key || key.startsWith(ENC_PREFIX)) return p;
          if (!canEncrypt()) return p;
          try { return { ...p, apiKey: ENC_PREFIX + safeStorage.encryptString(key).toString('base64') }; }
          catch (e) { console.warn('Zuzo: encrypting API key failed, storing plaintext:', e && e.message); return p; }
        });
      }
      if (state.mouse && typeof state.mouse === 'object') {
        const mk = typeof state.mouse.apiKey === 'string' ? state.mouse.apiKey : '';
        if (mk && !mk.startsWith(ENC_PREFIX) && canEncrypt()) {
          try { out.mouse = { ...state.mouse, apiKey: ENC_PREFIX + safeStorage.encryptString(mk).toString('base64') }; }
          catch (e) { console.warn('Zuzo: encrypting Mouse API key failed, storing plaintext:', e && e.message); }
        }
      }
      return out;
    } catch { return state; }
  }
  _decryptState(state) {
    try {
      if (!state || typeof state !== 'object') return state;
      const out = { ...state };
      if (Array.isArray(state.providers)) {
        out.providers = state.providers.map(p => {
          if (!p || typeof p !== 'object') return p;
          const key = typeof p.apiKey === 'string' ? p.apiKey : '';
          if (!key.startsWith(ENC_PREFIX)) return p;
          if (!canEncrypt()) {
            console.warn('Zuzo: safeStorage is unavailable; encrypted API key cannot be decrypted.');
            return { ...p, apiKey: '' };
          }
          try {
            const plain = safeStorage.decryptString(Buffer.from(key.slice(ENC_PREFIX.length), 'base64'));
            return { ...p, apiKey: plain };
          } catch (e) {
            console.warn('Zuzo: decrypting API key failed:', e && e.message);
            return { ...p, apiKey: '' };
          }
        });
      }
      if (state.mouse && typeof state.mouse === 'object') {
        const mk = typeof state.mouse.apiKey === 'string' ? state.mouse.apiKey : '';
        if (mk.startsWith(ENC_PREFIX)) {
          if (!canEncrypt()) {
            console.warn('Zuzo: safeStorage is unavailable; encrypted Mouse API key cannot be decrypted.');
            out.mouse = { ...state.mouse, apiKey: '' };
          } else {
            try { out.mouse = { ...state.mouse, apiKey: safeStorage.decryptString(Buffer.from(mk.slice(ENC_PREFIX.length), 'base64')) }; }
            catch (e) { console.warn('Zuzo: decrypting Mouse API key failed:', e && e.message); out.mouse = { ...state.mouse, apiKey: '' }; }
          }
        }
      }
      return out;
    } catch { return state; }
  }
  async readState() {
    try { await this._queue.catch(() => {}); } catch {}
    try {
      const raw = await fsp.readFile(this.file, 'utf8');
      return this._decryptState(JSON.parse(raw));
    } catch { return null; }
  }
  async writeState(state) {
    const toWrite = this._encryptState(state);
    this._queue = this._queue.catch(() => {}).then(async () => {
      const tmp = this.file + '.tmp';
      await fsp.writeFile(tmp, JSON.stringify(toWrite, null, 1), 'utf8');
      await fsp.rename(tmp, this.file);
    }).catch(err => { console.error('store write failed', err); throw err; });
    return this._queue;
  }
  async writeMemory(name, content) {
    const safe = String(name || '').replace(/[^a-zA-Z0-9_.-]/g, '');
    const allowed = ['MEMORY.md', 'USER.md', 'SOUL.md'];
    if (!allowed.includes(safe)) throw new Error('نام فایل حافظه مجاز نیست');
    await fsp.writeFile(path.join(this.memoryDir, safe), String(content ?? ''), 'utf8');
    return true;
  }
  async readMemory(name) {
    const safe = String(name || '').replace(/[^a-zA-Z0-9_.-]/g, '');
    if (!['MEMORY.md', 'USER.md', 'SOUL.md'].includes(safe)) throw new Error('نام فایل حافظه مجاز نیست');
    return fsp.readFile(path.join(this.memoryDir, safe), 'utf8');
  }
  async readAllMemory() {
    const out = {};
    for (const n of ['MEMORY.md', 'USER.md', 'SOUL.md']) {
      try { out[n] = await fsp.readFile(path.join(this.memoryDir, n), 'utf8'); } catch { out[n] = ''; }
    }
    return out;
  }
  async appendMemory(text) {
    const p = path.join(this.memoryDir, 'MEMORY.md');
    const line = `- [${new Date().toLocaleDateString('fa-IR')}] ${String(text).replace(/\s+/g, ' ').trim()}\n`;
    await fsp.appendFile(p, line, 'utf8');
    return true;
  }
  async importFiles(paths) {
    const out = [];
    for (const src of paths || []) {
      try {
        const st = await fsp.stat(src);
        if (!st.isFile()) continue;
        const base = path.basename(src);
        const ext = path.extname(base);
        const stem = base.slice(0, base.length - ext.length);
        let name = base, i = 1;
        while (fs.existsSync(path.join(this.libraryDir, name))) name = `${stem} (${i++})${ext}`;
        await fsp.copyFile(src, path.join(this.libraryDir, name));
        const mime = mimeOf(ext.toLowerCase());
        out.push({
          id: 'lib_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4),
          type: mime.startsWith('image/') ? 'image' : 'file',
          name: base,
          file: name,
          mime,
          size: st.size,
          createdAt: Date.now(),
        });
      } catch (e) { console.error('import failed', src, e.message); }
    }
    return out;
  }
  async deleteLibraryFile(file) {
    const safe = path.basename(String(file || ''));
    if (!safe) return false;
    try { await fsp.unlink(path.join(this.libraryDir, safe)); return true; } catch { return false; }
  }
  async clearLibrary() {
    for (const entry of await fsp.readdir(this.libraryDir)) {
      try { await fsp.rm(path.join(this.libraryDir, entry), { recursive: true, force: true }); } catch {}
    }
  }
  async clearAll() {
    for (const entry of await fsp.readdir(this.libraryDir)) {
      try { await fsp.rm(path.join(this.libraryDir, entry), { recursive: true, force: true }); } catch {}
    }
    await fsp.writeFile(path.join(this.memoryDir, 'MEMORY.md'), '# حافظه Zuzo\n', 'utf8');
    await fsp.writeFile(path.join(this.memoryDir, 'USER.md'), '# پروفایل کاربر\n', 'utf8');
    await fsp.writeFile(path.join(this.memoryDir, 'SOUL.md'), '# شخصیت Zuzo\n\nدستیار دقیق، صادق، مختصر و مفید.\n', 'utf8');
  }
}

function mimeOf(ext) {
  return ({
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bmp': 'image/bmp',
    '.pdf': 'application/pdf', '.txt': 'text/plain', '.md': 'text/markdown', '.json': 'application/json', '.js': 'text/javascript', '.ts': 'text/plain',
    '.html': 'text/html', '.css': 'text/css', '.csv': 'text/csv', '.xml': 'application/xml', '.py': 'text/x-python', '.zip': 'application/zip',
  })[ext] || 'application/octet-stream';
}

module.exports = { Store, mimeOf };
