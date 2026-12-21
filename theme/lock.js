// Locks, in the reader's browser: open a project sealed by `tln lock` (lib/lock.js) with its password.
// The password never leaves the page. Once opened, the page stays open for this tab.
(function () {
  'use strict';
  var box = document.getElementById('lock');
  if (!box) return;
  var form = box.querySelector('form'), result = box.querySelector('.result'), shelf = document.getElementById('unlocked');
  var KEY = 'tln-lock:' + box.dataset.short;
  var bytes = function (s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); };
  var sealed = fetch(box.dataset.src, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('missing'); return r.json(); });

  function unseal(password) {
    return sealed.then(function (s) {
      return crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']).then(function (base) {
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: bytes(s.salt), iterations: s.rounds, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      }).then(function (key) {
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(s.iv) }, key, bytes(s.data));
      });
    }).then(function (plain) { return JSON.parse(new TextDecoder().decode(plain)); });
  }

  function show(page, password) {
    try { sessionStorage.setItem(KEY, password); } catch (e) {}
    var h1 = document.querySelector('#main .head h1');
    if (h1) h1.textContent = page.title;
    if (page.tagline) { var lead = document.createElement('p'); lead.className = 'lead'; lead.textContent = page.tagline; h1.after(lead); }
    // The page is the admin's own work, sealed by the admin: it is trusted as HTML.
    shelf.innerHTML = page.html;
    shelf.hidden = false;
    box.hidden = true;
    if (window.tlnMarginalia) window.tlnMarginalia();
  }

  // ---- a whole sealed site: keep the key where the service worker can use it, then go in ----
  function idb() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open('tln-lock', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('keys'); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function keep(value) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('keys', 'readwrite');
        if (value) tx.objectStore('keys').put(value, box.dataset.short); else tx.objectStore('keys').delete(box.dataset.short);
        tx.oncomplete = resolve; tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function enterSite(password) {
    return sealed.then(function (s) {
      return crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']).then(function (base) {
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: bytes(s.salt), iterations: s.rounds, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      }).then(function (key) {
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(s.iv) }, key, bytes(s.data)).then(function (plain) {
          var manifest = JSON.parse(new TextDecoder().decode(plain));
          return keep({ key: key, files: manifest.files, base: new URL(s.base, location.href).href });
        });
      });
    }).then(function () {
      if (!('serviceWorker' in navigator)) throw new Error('This browser cannot open a locked site.');
      return navigator.serviceWorker.register('lock-sw.js', { scope: './site/' });
    }).then(function (reg) {
      var sw = reg.installing || reg.waiting || reg.active;
      if (sw && sw.state !== 'activated') return new Promise(function (resolve) { sw.addEventListener('statechange', function () { if (sw.state === 'activated') resolve(); }); });
      if (reg.active) reg.active.postMessage('refresh');
    }).then(function () { location.href = 'site/'; });
  }

  function attempt(password, quiet) {
    if (!quiet) result.textContent = 'Opening\u2026';
    if (box.dataset.kind === 'site') return enterSite(password).catch(function (err) {
      result.textContent = err && err.name === 'OperationError' ? 'That password does not open this site.' : (err.message || 'It could not be opened.');
    });
    return unseal(password).then(function (page) { show(page, password); }, function () {
      if (!quiet) result.textContent = 'That password does not open this page.';
      try { sessionStorage.removeItem(KEY); } catch (e) {}
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var input = form.querySelector('input[type=password]');
    if (input.value) attempt(input.value, false);
    // Empty: a sealed site goes in with the key this device kept when it was last opened.
    else if (box.dataset.kind === 'site') location.href = 'site/';
  });
  var kept = null;
  try { kept = sessionStorage.getItem(KEY); } catch (e) {}
  if (kept && box.dataset.kind !== 'site') attempt(kept, true);
  // A sealed site already opened on this device: offer to go in, or to lock it again.
  var again = box.querySelector('.lock-again');
  if (again) again.addEventListener('click', function (e) {
    e.preventDefault();
    keep(null).then(function () {
      if (navigator.serviceWorker) navigator.serviceWorker.getRegistrations().then(function (regs) { regs.forEach(function (r) { if (r.active) r.active.postMessage('forget'); }); });
      result.textContent = 'Relocked on this device.';
    });
  });
  sealed.catch(function () { result.textContent = 'The locked page is missing.'; });
})();
