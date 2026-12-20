// Locks, for a whole web folder: a service worker that serves a sealed site (lib/lock.js, lockSite).
//
// It is installed at /o/<short>/lock-sw.js with the scope /o/<short>/site/, once the reader's password
// has opened the site's manifest (theme/lock.js). The key and manifest wait in IndexedDB; the key cannot
// be read back out of it, only used. Each request under the scope is answered by fetching the sealed
// file and opening it here. Without a key, a request is sent back to the password page.
'use strict';
const SCOPE = new URL('./site/', self.location).href;
const SHORT = new URL('./', self.location).pathname.split('/').filter(Boolean).pop();

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('tln-lock', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('keys');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function opened() {
  const db = await idb();
  return new Promise(resolve => {
    const req = db.transaction('keys').objectStore('keys').get(SHORT);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  });
}

let cache = null;
async function site() {
  if (!cache) cache = opened();
  const s = await cache;
  if (!s) cache = null;
  return s;
}

self.addEventListener('message', event => { if (event.data === 'forget' || event.data === 'refresh') cache = null; });

async function answer(request) {
  if (request.mode === 'navigate') cache = null;   // a new page: look again, in case the site was locked again
  const url = new URL(request.url);
  let rel = decodeURIComponent(url.href.slice(SCOPE.length).split(/[?#]/)[0]);
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const s = await site();
  if (!s) return Response.redirect(new URL('../', SCOPE).href, 302);
  const entry = s.files[rel];
  if (!entry) return new Response('Not in this locked site: ' + rel, { status: 404, headers: { 'content-type': 'text/plain' } });
  const [id, type, size] = entry;
  const sealed = new Uint8Array(await (await fetch(new URL(id, s.base).href, { mode: 'cors', credentials: 'omit' })).arrayBuffer());
  let plain;
  try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.slice(0, 12) }, s.key, sealed.slice(12)); }
  catch (e) { return new Response('This file could not be opened.', { status: 500 }); }
  const headers = { 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'no-store' };
  // Audio and video ask for ranges; Safari will not play without them.
  const range = request.headers.get('range');
  const m = range && /bytes=(\d*)-(\d*)/.exec(range);
  if (m) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    return new Response(plain.slice(start, end + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1) } });
  }
  return new Response(plain, { status: 200, headers: { ...headers, 'content-length': String(size) } });
}

self.addEventListener('fetch', event => {
  if (event.request.url.startsWith(SCOPE) && event.request.method === 'GET') event.respondWith(answer(event.request));
});
