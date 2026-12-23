'use strict';
// Locks: a project behind a password, on a host that serves only files.
//
// GitHub Pages cannot ask for a password (no .htaccess), and this repository is public, so a locked
// project's words and pictures never enter it in the clear. Its source stays in a folder of the admin's
// own (by default ~/Work/longestnow/projects/<short>/). `tln lock` renders that folder to one page,
// pictures folded in, and seals it with the password: AES-256-GCM under a key drawn from the password
// by PBKDF2 (SHA-256, 600,000 rounds). What reaches the repository is content/projects/<short>/,
// holding a public header (index.md: title and the locked flag) and the sealed page (locked.json).
// The reader's browser opens it with the same password (theme/lock.js); nothing is sent anywhere.
//
// Passwords are kept, one per project, in data/locks.json, which never leaves the admin's machine.
const fs = require('fs');
const path = require('path');
const { webcrypto } = require('crypto');
const matter = require('gray-matter');
const MarkdownIt = require('markdown-it');

const ROUNDS = 600000;
const GENERATED = '# Locked: made by `tln lock`'; // the first line of a generated public header
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif', pdf: 'application/pdf' };
const md = new MarkdownIt({ html: true, linkify: true, typographer: true }).use(require('markdown-it-footnote')).use(require('./images').sizedImages); // [^1] notes become marginalia
const b64 = buf => Buffer.from(buf).toString('base64');
const passwordsFile = dir => path.join(dir, 'data', 'locks.json');

function passwords(dir) { try { return JSON.parse(fs.readFileSync(passwordsFile(dir), 'utf8')); } catch { return {}; } }
function keepPassword(dir, short, password) {
  const all = { ...passwords(dir), [short]: password };
  fs.mkdirSync(path.dirname(passwordsFile(dir)), { recursive: true });
  fs.writeFileSync(passwordsFile(dir), JSON.stringify(all, null, 1) + '\n', { mode: 0o600 });
}

async function keyOf(password, salt) {
  const base = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ROUNDS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function seal(payload, password) {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const data = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(password, salt), new TextEncoder().encode(JSON.stringify(payload)));
  return { v: 1, kdf: 'PBKDF2-SHA256', rounds: ROUNDS, cipher: 'AES-256-GCM', salt: b64(salt), iv: b64(iv), data: b64(data) };
}

async function open(sealed, password) {
  const bytes = s => Uint8Array.from(Buffer.from(s, 'base64'));
  const plain = await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(sealed.iv) }, await keyOf(password, bytes(sealed.salt)), bytes(sealed.data));
  return JSON.parse(new TextDecoder().decode(plain));
}

// The source folder as one page: its index.md rendered, and every file it points to by a relative
// address folded in as a data: address, so the sealed page needs nothing beside it.
function render(source) {
  const { data: d, content } = matter(fs.readFileSync(path.join(source, 'index.md'), 'utf8'), {});
  const html = md.render(content).replace(/(src|href)="(?![a-z][a-z0-9+.-]*:|\/|#)([^"]+)"/gi, (whole, attr, rel) => {
    const file = path.resolve(source, decodeURIComponent(rel));
    const ext = path.extname(file).slice(1).toLowerCase();
    if (!file.startsWith(path.resolve(source) + path.sep) || !MIME[ext] || !fs.existsSync(file)) return whole;
    return `${attr}="data:${MIME[ext]};base64,${b64(fs.readFileSync(file))}"`;
  });
  return { header: d, html };
}

// Lock (or re-lock) one project: source folder -> content/projects/<short>/{index.md, locked.json}.
async function lock(dir, source, { short, password, title, base, out } = {}) {
  short = short || path.basename(path.resolve(source)).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  password = password || passwords(dir)[short];
  if (!password) throw new Error(`no password for ${short}: give one with --password`);
  if (!fs.existsSync(path.join(source, 'index.md')) && fs.existsSync(path.join(source, 'index.html'))) return lockSite(dir, source, { short, password, title, base, out });
  if (password.length < 8) throw new Error('a password needs at least 8 characters');
  const { header, html } = render(source);
  const named = String(title || header.title || short);
  const sealed = await seal({ title: named, tagline: header.tagline || '', html }, password);
  const target = path.join(dir, 'content', 'projects', short);
  fs.mkdirSync(target, { recursive: true });
  // Only the title is public, and only if the source does not ask to hide it.
  const shown = header.public_title !== undefined ? String(header.public_title) : named;
  fs.writeFileSync(path.join(target, 'index.md'), `---\n# Locked: made by \`tln lock\` from a private folder. Edit that folder and lock again; do not edit here.\ntitle: ${JSON.stringify(shown)}\nlocked: true\nstatus: ${JSON.stringify(String(header.status || 'published'))}\norder: ${Number(header.order) || 100}\n---\n`);
  fs.writeFileSync(path.join(target, 'locked.json'), JSON.stringify(sealed) + '\n');
  keepPassword(dir, short, password);
  return { short, bytes: sealed.data.length, target };
}

// ---- a whole web folder behind a password ----
//
// A folder with an index.html and no index.md is a small site of its own (pages, scripts, pictures,
// sound). Each file is sealed by itself, under a name that says nothing (a hash of its path), and a
// sealed manifest maps paths to those names. In the browser a service worker, given the key once the
// password has opened the manifest, serves /o/<short>/site/<path> by fetching and opening the sealed
// file (theme/lock-sw.js). The sealed files can sit in the repository (sealed/ beside the page) or on
// any host that allows cross-origin reads, such as a public Cloudflare R2 bucket (--base <url>).

const SITE_MIME = { ...MIME, html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  json: 'application/json', csv: 'text/csv', txt: 'text/plain; charset=utf-8', mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'video/mp4', webm: 'video/webm',
  ogg: 'audio/ogg', wav: 'audio/wav', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', ico: 'image/x-icon', xml: 'application/xml' };

const walkFiles = (root, rel = '') => fs.readdirSync(path.join(root, rel), { withFileTypes: true }).flatMap(e =>
  e.name.startsWith('.') ? [] : e.isDirectory() ? walkFiles(root, path.join(rel, e.name)) : e.isFile() ? [path.join(rel, e.name).split(path.sep).join('/')] : []);

async function lockSite(dir, source, { short, password, title, base, out } = {}) {
  const crypto = require('crypto');
  if (password.length < 8) throw new Error('a password needs at least 8 characters');
  const target = path.join(dir, 'content', 'projects', short);
  const sealedDir = out ? path.resolve(out) : path.join(target, 'sealed');
  fs.mkdirSync(sealedDir, { recursive: true });
  // Locking again is incremental: if the last lock opens with this password, its salt (so its key)
  // is kept, and every file whose bytes have not changed keeps its sealed file and name. Only new or
  // changed files are sealed, under new names (so no cache can serve an old copy), and only they need
  // uploading. A new password reseals everything.
  const bytesOf = s => Uint8Array.from(Buffer.from(s, 'base64'));
  let salt, key, before = {};
  const lockedFile = path.join(target, 'locked.json');
  if (fs.existsSync(lockedFile)) {
    try {
      const last = JSON.parse(fs.readFileSync(lockedFile, 'utf8'));
      const opened = await openSite(last, password, id => fs.readFileSync(path.join(sealedDir, id)));
      salt = bytesOf(last.salt); key = await keyOf(password, salt);
      before = opened.manifest.files;
      if (!base && last.base !== 'sealed/') base = last.base;
      before.open = opened.file;
    } catch { before = {}; }
  }
  if (!key) { salt = webcrypto.getRandomValues(new Uint8Array(16)); key = await keyOf(password, salt); }
  const files = {};
  let bytes = 0, sealedNow = 0, kept = 0;
  for (const rel of walkFiles(source)) {
    const plain = fs.readFileSync(path.join(source, rel));
    const sha = crypto.createHash('sha256').update(plain).digest('hex');
    const mime = SITE_MIME[path.extname(rel).slice(1).toLowerCase()] || 'application/octet-stream';
    const was = Object.prototype.hasOwnProperty.call(before, rel) && Array.isArray(before[rel]) ? before[rel] : null;
    let same = false;
    if (was && was[2] === plain.length && fs.existsSync(path.join(sealedDir, was[0]))) {
      // Locks made before this change carry no hash: open the old sealed file once and compare.
      same = was[3] ? was[3] === sha : await before.open(rel).then(old => old.equals(plain), () => false);
    }
    if (same) { files[rel] = [was[0], mime, plain.length, sha]; kept++; }
    else {
      const id = crypto.randomBytes(16).toString('hex');
      const iv = webcrypto.getRandomValues(new Uint8Array(12));
      const data = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
      fs.writeFileSync(path.join(sealedDir, id), Buffer.concat([Buffer.from(iv), Buffer.from(data)]));
      files[rel] = [id, mime, plain.length, sha]; sealedNow++;
    }
    bytes += plain.length;
  }
  // Sealed files no page needs any more are cleared from the sealed folder (it holds nothing else).
  const wanted = new Set(Object.values(files).map(f => f[0]));
  let cleared = 0;
  for (const name of fs.readdirSync(sealedDir)) if (/^[0-9a-f]{32}$/.test(name) && !wanted.has(name)) { fs.rmSync(path.join(sealedDir, name)); cleared++; }
  if (!files['index.html']) throw new Error('the folder needs an index.html');
  const named = title || (fs.readFileSync(path.join(source, 'index.html'), 'utf8').match(/<title>([^<]*)<\/title>/i) || [])[1] || short;
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const manifest = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify({ title: named, files })));
  const sealed = { v: 2, kind: 'site', kdf: 'PBKDF2-SHA256', rounds: ROUNDS, cipher: 'AES-256-GCM', salt: b64(salt), iv: b64(iv), data: b64(manifest), base: base || 'sealed/' };
  fs.mkdirSync(target, { recursive: true });
  // A public page written by hand (context, background, pictures) stays as it is, marked locked: site;
  // only a missing or generated one is (re)written as a bare title.
  const page = path.join(target, 'index.md');
  const pageKept = fs.existsSync(page) && !fs.readFileSync(page, 'utf8').includes(GENERATED);
  if (pageKept) {
    const { data: d, content } = matter(fs.readFileSync(page, 'utf8'), {});
    if (d.locked !== 'site') fs.writeFileSync(page, matter.stringify(content, { ...d, locked: 'site' }));
  } else fs.writeFileSync(page, `---\n${GENERATED} from a private folder. Edit that folder and lock again; do not edit here.\ntitle: ${JSON.stringify(named)}\nlocked: site\norder: 100\n---\n`);
  fs.writeFileSync(path.join(target, 'locked.json'), JSON.stringify(sealed) + '\n');
  keepPassword(dir, short, password);
  return { short, target, kept: pageKept, sealed: sealedNow, unchanged: kept, cleared, sealedDir, files: Object.keys(files).length, bytes };
}

// Open a sealed site's manifest, and one of its files (for tests and checks).
async function openSite(sealed, password, readFile) {
  const bytes = s => Uint8Array.from(Buffer.from(s, 'base64'));
  const key = await keyOf(password, bytes(sealed.salt));
  const manifest = JSON.parse(new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(sealed.iv) }, key, bytes(sealed.data))));
  const file = async rel => { const blob = readFile(manifest.files[rel][0]); return Buffer.from(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: blob.subarray(0, 12) }, key, blob.subarray(12))); };
  return { manifest, file };
}

module.exports = { lock, lockSite, openSite, seal, open, render, passwords, ROUNDS };
