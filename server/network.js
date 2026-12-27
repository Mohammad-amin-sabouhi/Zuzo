'use strict';
const os = require('os');
const net = require('net');
const http = require('http');
const https = require('https');
const tls = require('tls');

function getInterfaces() {
  const out = [];
  const ifs = os.networkInterfaces();
  for (const [name, list] of Object.entries(ifs)) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      out.push({
        name,
        address: a.address,
        netmask: a.netmask,
        mac: a.mac,
        internal: !!a.internal,
      });
    }
  }
  return out;
}

let cachedLocalProxy = '';

function getProxyEnv() {
  const e = process.env;
  const pick = (...keys) => {
    for (const k of keys) if (e[k]) return String(e[k]).trim();
    return '';
  };
  const httpProxy = pick('HTTP_PROXY', 'http_proxy');
  const httpsProxy = pick('HTTPS_PROXY', 'https_proxy');
  const allProxy = pick('ALL_PROXY', 'all_proxy');
  const noProxy = pick('NO_PROXY', 'no_proxy');
  const active = !!(httpProxy || httpsProxy || allProxy);
  if (!active && cachedLocalProxy) {
    return { http: cachedLocalProxy, https: cachedLocalProxy, all: cachedLocalProxy, noProxy: 'localhost,127.0.0.1,::1', active: true, source: 'local' };
  }
  return { http: httpProxy, https: httpsProxy, all: allProxy, noProxy, active, source: active ? 'env' : '' };
}

function proxyForUrl(url, proxy) {
  if (!proxy || !proxy.active) return '';
  const no = String(proxy.noProxy || '').split(',').map(s => s.trim()).filter(Boolean);
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') return '';
    for (const n of no) {
      if (n === '*') return '';
      const clean = n.replace(/^\*\./, '').toLowerCase();
      if (host === clean || host.endsWith('.' + clean)) return '';
    }
    if (u.protocol === 'https:') return proxy.https || proxy.all || proxy.http || '';
    return proxy.http || proxy.all || proxy.https || '';
  } catch { return proxy.all || proxy.http || proxy.https || ''; }
}

function proxyGetText(targetUrl, proxyUrl, timeoutMs = 2200) {
  return new Promise((resolve, reject) => {
    let target, proxy;
    try { target = new URL(targetUrl); proxy = new URL(proxyUrl); } catch (e) { reject(e); return; }
    if (!/^https?:$/.test(target.protocol)) { reject(new Error('Unsupported URL')); return; }
    const proxyPort = Number(proxy.port) || (proxy.protocol === 'https:' ? 443 : 80);
    const proxyAuth = proxy.username ? 'Basic ' + Buffer.from(decodeURIComponent(proxy.username) + ':' + decodeURIComponent(proxy.password)).toString('base64') : '';
    let finished = false;
    const finish = (err, text) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (err) reject(err); else resolve(text);
    };
    const timer = setTimeout(() => finish(new Error('Proxy request timed out')), timeoutMs);
    const readRes = (res, done) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', c => { data += c; if (data.length > 8192) { try { res.destroy(); } catch {} done(null, data); } });
      res.on('end', () => done(null, data));
      res.on('error', done);
    };
    if (target.protocol === 'http:') {
      const headers = { Host: target.host, 'User-Agent': 'Zuzo-Server/1.0' };
      if (proxyAuth) headers['Proxy-Authorization'] = proxyAuth;
      const req = http.request({ hostname: proxy.hostname, port: proxyPort, method: 'GET', path: target.href, headers }, res => readRes(res, finish));
      req.on('error', finish);
      req.end();
      return;
    }
    const headers = { Host: target.host };
    if (proxyAuth) headers['Proxy-Authorization'] = proxyAuth;
    const req = http.request({ hostname: proxy.hostname, port: proxyPort, method: 'CONNECT', path: target.hostname + ':' + (Number(target.port) || 443), headers });
    req.on('connect', (res, socket) => {
      if (res.statusCode !== 200) { try { socket.destroy(); } catch {} finish(new Error('Proxy CONNECT failed: ' + res.statusCode)); return; }
      const tlsSocket = tls.connect({ socket, servername: target.hostname });
      const hreq = https.request({
        hostname: target.hostname,
        port: Number(target.port) || 443,
        path: target.pathname + target.search,
        method: 'GET',
        headers: { Host: target.host, 'User-Agent': 'Zuzo-Server/1.0' },
        createConnection: () => tlsSocket,
      }, hres => readRes(hres, finish));
      hreq.on('error', finish);
      hreq.end();
    });
    req.on('error', finish);
    req.end();
  });
}

async function fetchText(url, opts = {}) {
  const timeoutMs = opts.timeoutMs || 2200;
  const proxyUrl = opts.proxy || '';
  if (proxyUrl) {
    try { return await proxyGetText(url, proxyUrl, timeoutMs); } catch (e) { if (opts.proxyOnly) throw e; }
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => { try { ctrl.abort(); } catch {} }, timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'Zuzo-Server/1.0', Accept: 'application/json,text/plain,*/*' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.text();
  } finally { clearTimeout(timer); }
}

function parseIpText(text) {
  const s = String(text || '').trim();
  if (!s) return '';
  try { const j = JSON.parse(s); if (j && j.ip) return String(j.ip).trim(); } catch {}
  const m = s.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/);
  if (m) return m[0];
  const v6 = s.match(/\b(?:[0-9a-f]{1,4}:){2,7}[0-9a-f]{1,4}\b/i);
  return v6 ? v6[0] : '';
}

async function detectPublicIps(opts = {}) {
  const timeoutMs = opts.timeoutMs || 1800;
  const proxy = opts.proxy || '';
  const endpoints = [
    'https://api.ipify.org?format=json',
    'https://ifconfig.me/ip',
    'https://ipinfo.io/ip',
    'https://icanhazip.com',
  ];
  const results = await Promise.allSettled(endpoints.map(async url => {
    const text = await fetchText(url, { timeoutMs, proxy });
    return parseIpText(text);
  }));
  const ips = [];
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value && !ips.includes(r.value)) ips.push(r.value);
  }
  return ips;
}

function probePort(port, host = '127.0.0.1', timeoutMs = 250) {
  return new Promise(resolve => {
    const s = net.connect({ port, host });
    let done = false;
    const finish = (ok) => { if (done) return; done = true; try { s.destroy(); } catch {} resolve(ok); };
    s.setTimeout(timeoutMs, () => finish(false));
    s.once('connect', () => finish(true));
    s.once('error', () => finish(false));
  });
}

async function detectLocalProxies() {
  const candidates = [
    { port: 7890, type: 'http' }, { port: 1080, type: 'socks' }, { port: 3128, type: 'http' },
    { port: 8080, type: 'http' }, { port: 8118, type: 'http' }, { port: 8888, type: 'http' },
  ];
  const found = [];
  await Promise.all(candidates.map(async c => {
    if (await probePort(c.port, '127.0.0.1', 220)) found.push(c);
  }));
  found.sort((a, b) => a.port - b.port);
  return found;
}

async function detectNetwork(opts = {}) {
  const port = Number(opts.port || 8787);
  const host = String(opts.host || '0.0.0.0');
  const timeoutMs = Number(opts.timeoutMs || 1800);
  const interfaces = getInterfaces();
  const localIps = [...new Set(interfaces.filter(i => !i.internal).map(i => i.address))];
  const envProxy = getProxyEnv();
  const localProxies = await detectLocalProxies();
  const dedicated = localProxies.find(p => p.type === 'http' && [7890, 3128, 8118].includes(p.port));
  cachedLocalProxy = dedicated ? `http://127.0.0.1:${dedicated.port}` : '';
  const proxy = envProxy.active ? envProxy : getProxyEnv();
  const proxyUrl = proxyForUrl('https://api.ipify.org', proxy);
  const publicIps = opts.skipPublic ? [] : await detectPublicIps({ timeoutMs, proxy: proxyUrl });
  const bindHost = host === 'auto' ? '0.0.0.0' : host;
  const exposed = !['127.0.0.1', 'localhost', '::1'].includes(bindHost);
  const localUrl = `http://127.0.0.1:${port}`;
  const lanUrls = localIps.map(ip => `http://${ip}:${port}`);
  const publicUrls = publicIps.map(ip => `http://${ip}:${port}`);
  const configuredPublic = String(opts.publicUrl || '').replace(/\/+$/, '');
  const publicUrl = configuredPublic || publicUrls[0] || lanUrls[0] || localUrl;
  const recommendedUrl = exposed ? publicUrl : localUrl;
  const openIps = [...new Set([...localIps, ...publicIps])];
  return {
    hostname: os.hostname(),
    port,
    bindHost,
    exposed,
    interfaces,
    localIps,
    publicIps,
    openIps,
    proxy,
    localProxies,
    localUrl,
    lanUrls,
    publicUrls,
    publicUrl,
    recommendedUrl,
    detectedAt: new Date().toISOString(),
  };
}

function findAvailablePort(startPort, host = '0.0.0.0', maxTries = 12) {
  return new Promise(resolve => {
    let port = Number(startPort) || 8787;
    let tries = 0;
    const tryPort = () => {
      const srv = net.createServer();
      srv.once('error', () => {
        try { srv.close(); } catch {}
        tries++;
        if (tries >= maxTries) { resolve(port); return; }
        port++;
        tryPort();
      });
      srv.once('listening', () => {
        try { srv.close(() => resolve(port)); } catch { resolve(port); }
      });
      srv.listen(port, host);
    };
    tryPort();
  });
}

module.exports = {
  getInterfaces, getProxyEnv, proxyForUrl, proxyGetText, fetchText, parseIpText,
  detectPublicIps, detectLocalProxies, detectNetwork, findAvailablePort, probePort, getDetectedLocalProxy: () => cachedLocalProxy,
};
