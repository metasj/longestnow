'use strict';
// The archive fetcher, run against a small stand-in for the old blog served from this machine.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { crawl, classify, months, mediaCandidates } = require('../bin/fetch-archive');

const page = body => `<html><body>${body}</body></html>`;
const POST = '2021/09/30/a-post/';

// A blog of one month in two pages, two posts, a comment page, a standing page, and one picture.
function standIn() {
  const hits = {};
  let failOnce = true;
  const site = {
    '/sj/': page('<a href="/sj/2021/09/">Sept</a> <a href="/sj/about">About</a> <a href="/sj/wp-login.php?action=register">Register</a> <a href="/sj/category/meta/">meta</a> <a href="/other/">elsewhere</a>'),
    '/sj/2021/09/': page(`<a href="https://blogs.harvard.edu/sj/${POST}">A post</a> <a href="/sj/2021/09/page/2/">Older</a>`),
    '/sj/2021/09/page/2/': page('<a href="/sj/2021/09/02/flaky/#more">Flaky</a>'),
    [`/sj/${POST}`]: page(`<img src="https://i0.wp.com/blogs.harvard.edu/sj/files/2021/09/pic-300x96.png?resize=300%2C96"> <a href="/sj/${POST}comment-page-1/#comment-7">a comment</a>`),
    [`/sj/${POST}comment-page-1/`]: page('<p id="comment-7">Said a reader.</p>'),
    '/sj/2021/09/02/flaky/': page('<p>Served on the second try.</p>'),
    '/sj/about/': page('<p>About.</p>'),
    '/sj/category/meta/': page('<p>Listing.</p>'),
    '/sj/feed/': '<rss></rss>',
    '/sj/files/2021/09/pic.png': 'PNG',
  };
  const server = http.createServer((req, res) => {
    hits[req.url] = (hits[req.url] || 0) + 1;
    if (req.url === '/sj/2021/09/02/flaky/' && failOnce) { failOnce = false; res.writeHead(503); return res.end(); }
    if (!(req.url in site)) { res.writeHead(404); return res.end(); }
    res.writeHead(200); res.end(site[req.url]);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, hits, base: `http://127.0.0.1:${server.address().port}/sj/` })));
}

const quiet = { delay: 0, from: '2021-09', to: '2021-10', wayback: '', log() {} };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tln-fetch-'));

test('addresses are sorted into kinds, and unwanted ones dropped', () => {
  assert.equal(classify(''), 'home');
  assert.equal(classify('2003/03/'), 'month');
  assert.equal(classify('2003/03/page/2/'), 'month');
  assert.equal(classify('2023/06/30/a-post/'), 'post');
  assert.equal(classify('2023/06/30/a-post/comment-page-1/'), 'comments');
  assert.equal(classify('asylum/'), 'page');
  assert.equal(classify('feed/'), 'feed');
  for (const skipped of ['wp-login.php?action=register', '2003/', '2003/03/04/', 'page/2/', 'tag/wikipedia/', '2023/06/30/a-post/feed/'])
    assert.equal(classify(skipped), null, skipped);
  assert.equal(classify('tag/wikipedia/', { listings: true }), 'listing');
  assert.deepEqual(months('2003-11', '2004-02'), ['2003/11/', '2003/12/', '2004/01/', '2004/02/']);
});

test('an image is looked for in the archive first, at full size, and then where the page had it', () => {
  const base = 'https://archive.blogs.harvard.edu/sj/';
  assert.deepEqual(mediaCandidates('https://i0.wp.com/blogs.harvard.edu/sj/files/2023/06/shot-300x96.png?resize=300%2C96', base, base), [
    'https://archive.blogs.harvard.edu/sj/files/2023/06/shot.png',
    'https://archive.blogs.harvard.edu/sj/files/2023/06/shot-300x96.png',
    'https://i0.wp.com/blogs.harvard.edu/sj/files/2023/06/shot-300x96.png',
    'https://blogs.harvard.edu/sj/files/2023/06/shot-300x96.png',
  ]);
  // A picture borrowed from another site: the proxy, then that site, then the Wayback Machine.
  assert.deepEqual(mediaCandidates('https://i0.wp.com/gizmodo.com/assets/2007/07/b.jpg?w=300', base, base, 'https://web.archive.org/web/2id_/'), [
    'https://i0.wp.com/gizmodo.com/assets/2007/07/b.jpg',
    'https://gizmodo.com/assets/2007/07/b.jpg',
    'https://web.archive.org/web/2id_/http://gizmodo.com/assets/2007/07/b.jpg',
  ]);
  assert.deepEqual(mediaCandidates('http://stats.berkman.harvard.edu/piwik.php?idsite=2', base, base), []);
  assert.deepEqual(mediaCandidates('https://example.com/cat.png', base, base), []);
});

test('a whole small blog is fetched, a failure is retried, and nothing outside it is touched', async () => {
  const { server, hits, base } = await standIn();
  const out = tmp();
  try {
    const done = await crawl({ ...quiet, base, out, media: true });
    const saved = rel => fs.existsSync(path.join(out, rel));
    assert.ok(saved('pages/index.html') && saved('pages/2021/09/index.html') && saved('pages/2021/09/page/2/index.html'));
    assert.ok(saved(`pages/${POST}index.html`), 'a post linked by its old live address is still found');
    assert.ok(saved(`pages/${POST}comment-page-1/index.html`), 'comment pages come too');
    assert.ok(saved('pages/about/index.html') && saved('pages/feed/index.xml'));
    assert.ok(saved('pages/2021/09/02/flaky/index.html'), 'a page that failed once was tried again');
    assert.equal(hits['/sj/2021/09/02/flaky/'], 2);
    assert.ok(saved('media/127.0.0.1/sj/files/2021/09/pic.png'), 'the full-size picture is saved');
    assert.ok(!hits['/other/'] && !hits['/sj/wp-login.php?action=register'] && !hits['/sj/category/meta/']);
    assert.deepEqual(done.kinds, { home: 1, month: 2, post: 2, comments: 1, page: 1, feed: 1, media: 1 });
    // The month that does not exist and the comments feed are recorded as failures, not lost.
    assert.deepEqual(done.failures.map(f => f.status), [404, 404]);
    const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
    assert.equal(manifest.pages[`${base}${POST}`].bytes, fs.statSync(path.join(out, `pages/${POST}index.html`)).size);

    // A second run asks only for what failed before.
    const before = { ...hits };
    const again = await crawl({ ...quiet, base, out, media: true });
    assert.equal(again.fetched, 0);
    assert.deepEqual([again.requests, again.missing], [0, 2], 'what the server said does not exist is not asked for again');
    assert.equal((await crawl({ ...quiet, base, out, media: true, retryMissing: true })).requests, 2, 'unless asked');
    assert.equal(again.kept, 9);
    assert.equal(hits[`/sj/${POST}`], before[`/sj/${POST}`]);
  } finally { server.close(); }
});

test('a dry run writes nothing, and a limit stops the run early so that it can be resumed', async () => {
  const { server, base } = await standIn();
  const dry = tmp(), part = tmp();
  try {
    await crawl({ ...quiet, base, out: dry, dryRun: true });
    assert.deepEqual(fs.readdirSync(dry), []);
    const first = await crawl({ ...quiet, base, out: part, limit: 3 });
    assert.equal(first.requests, 3);
    assert.ok(first.waiting > 0);
    const rest = await crawl({ ...quiet, base, out: part });
    assert.equal(rest.kinds.post, 2);
  } finally { server.close(); }
});

test('a picture gone from its proxy is taken from an archive, or from an address found by hand, and saved where the page expects it', async () => {
  const { server, base } = await standIn();
  const port = new URL(base).port, out = tmp();
  // The stand-in's fetch: the proxy and the first archive have nothing, a second place has the bytes.
  const proxied = 'https://i0.wp.com/gone.example/a/pic.jpg', lost = 'https://i0.wp.com/gone.example/a/lost.jpg';
  const fake = async (url, init) => {
    if (url.startsWith(base)) {
      if (url === `${base}${POST}`) return new Response(page(`<img src="${proxied}?w=300"><img src="${lost}">`), { status: 200 });
      return fetch(url, init);
    }
    if (url === 'https://wb.example/http://gone.example/a/pic.jpg') return new Response('JPG', { status: 200, headers: { 'content-type': 'image/jpeg' } });
    if (url === 'https://wb.example/http://gone.example/a/lost.jpg') return new Response('<html>no capture</html>', { status: 200, headers: { 'content-type': 'text/html' } });
    if (url === 'https://elsewhere.example/found.jpg') return new Response('FOUND', { status: 200, headers: { 'content-type': 'image/jpeg' } });
    return new Response('', { status: 404 });
  };
  try {
    const first = await crawl({ ...quiet, base, out, media: true, wayback: 'https://wb.example/', fetch: fake });
    assert.equal(fs.readFileSync(path.join(out, 'media/i0.wp.com/gone.example/a/pic.jpg'), 'utf8'), 'JPG');
    const manifest = () => JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8')).pages;
    assert.equal(manifest()[proxied].source, 'https://wb.example/http://gone.example/a/pic.jpg', 'the manifest says where it really came from');
    assert.ok(first.failures.some(f => f.url === lost), 'a page of HTML in place of a picture is a miss');

    const map = path.join(out, 'found.json');
    fs.writeFileSync(map, JSON.stringify({ [lost]: 'https://elsewhere.example/found.jpg' }));
    const second = await crawl({ ...quiet, base, out, media: true, wayback: 'https://wb.example/', fetch: fake, map });
    assert.equal(fs.readFileSync(path.join(out, 'media/i0.wp.com/gone.example/a/lost.jpg'), 'utf8'), 'FOUND');
    assert.ok(!second.failures.some(f => f.kind === 'media'));
  } finally { server.close(); }
});
