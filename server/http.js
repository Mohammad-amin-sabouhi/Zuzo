'use strict';
const http = require('http');
const https = require('https');
const tls = require('tls');
const { Readable } = require('stream');
const network = require('./network');

function abortError() {
  const e = new Error('The operation was aborted');
  e.name = 'AbortError';
  return e;
}

function makeHeaders(raw) {
  const h = new Headers();
  for (const [k, v] of Object.entries(raw || {})) {
    if (Array.isArray(v)) v.forEach(x => { try { h.append(k, String(x)); } catch {} });
    else if (v != null) { try { h.set(k, String(v)); } catch {} }
  }
  return h;
}

function proxyRequest(url, opts, proxyUrl) {
  return new Promise((resolve, reject) => {
    let target, proxy;
    try { target = new URL(url); proxy = new URL(proxyUrl); } catch (e) { reject(e); return; }
    const proxyMod = proxy.protocol === 'https:' ? https : http;
    const proxyPort = Number(proxy.port) || (proxy.protocol === 'https:' ? 443 : 80);
    const proxyAuth = proxy.username ? 'Basic ' + Buffer.from(decodeURIComponent(proxy.username) + ':' + decodeURIComponent(proxy.password)).toString('base64') : '';
    const method = String(opts.method || 'GET').toUpperCase();
    const body = opts.body == null ? null : (Buffer.isBuffer(opts.body) ? opts.body : Buffer.from(String(opts.body)));
    const reqHeaders = { ...(opts.headers || {}) };
    if (!reqHeaders.Host && !reqHeaders.host) reqHeaders.Host = target.host;
    if (body && !reqHeaders['Content-Length'] && !reqHeaders['content-length']) reqHeaders['Content-Length'] = body.length;
    if (proxyAuth) reqHeaders['Proxy-Authorization'] = proxyAuth;
    let settled = false;
    const done = (err, value) => { if (settled) return; settled = true; if (opts.signal) { try { opts.signal.removeEventListener('abort', onAbort); } catch {} } if (err) reject(err); else resolve(value); };
    const onAbort = () => { try { req.destroy(); } catch {} done(abortError()); };
    let req;
    if (opts.signal) {
      if (opts.signal.aborted) { done(abortError()); return; }
      opts.signal.addEventListener('abort', onAbort, { once: true });
    }
    const wrapResponse = (res) => {
      const status = res.statusCode || 0;
      const headers = makeHeaders(res.headers);
      if (status === 204 || status === 205 || status === 304) { try { res.resume(); } catch {} done(null, new Response(null, { status, statusText: res.statusMessage || '', headers })); return; }
      let stream;
      try { stream = Readable.toWeb(res); } catch (e) { done(e); return; }
      done(null, new Response(stream, { status, statusText: res.statusMessage || '', headers }));
    };
    if (target.protocol === 'http:') {
      req = proxyMod.request({ hostname: proxy.hostname, port: proxyPort, method, path: target.href, headers: reqHeaders }, wrapResponse);
      req.on('error', e => done(e));
      if (body) req.write(body);
      req.end();
      return;
    }
    const connectHeaders = { Host: target.host };
    if (proxyAuth) connectHeaders['Proxy-Authorization'] = proxyAuth;
    req = proxyMod.request({ hostname: proxy.hostname, port: proxyPort, method: 'CONNECT', path: target.hostname + ':' + (Number(target.port) || 443), headers: connectHeaders });
    req.on('connect', (res, socket) => {
      if (res.statusCode !== 200) { try { socket.destroy(); } catch {} done(new Error('Proxy CONNECT failed: ' + res.statusCode)); return; }
      const tlsSocket = tls.connect({ socket, servername: target.hostname });
      const hreq = https.request({
        hostname: target.hostname,
        port: Number(target.port) || 443,
        path: target.pathname + target.search,
        method,
        headers: { ...reqHeaders, Host: target.host },
        createConnection: () => tlsSocket,
      }, wrapResponse);
      hreq.on('error', e => done(e));
      if (body) hreq.write(body);
      hreq.end();
    });
    req.on('error', e => done(e));
    req.end();
  });
}

async function proxyFetch(url, opts = {}) {
  const proxy = network.getProxyEnv();
  const proxyUrl = network.proxyForUrl(url, proxy);
  if (!proxyUrl) return fetch(url, opts);
  try {
    return await proxyRequest(url, opts, proxyUrl);
  } catch (e) {
    if (e && e.name === 'AbortError') throw e;
    return fetch(url, opts);
  }
}

module.exports = { proxyFetch, proxyRequest };
