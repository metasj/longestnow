'use strict';
// Feedback: the sidebar's quick note, checked once and kept by the service or the Tally Worker.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const feedback = require('../lib/feedback');
const { createService } = require('../lib/service');
const { previewOf } = require('../bin/tln');
const { site, make, read, exists } = require('./helpers');

test('a note keeps its page, time, text and any name, trimmed to size', () => {
  const e = feedback.clean({ page: 'e/mulch/', text: '  Lovely.  ', name: ' Ada ' }, '2026-12-20T10:00:00Z');
  assert.deepStrictEqual(e, { t: '2026-12-20T10:00:00Z', page: '/e/mulch/', text: 'Lovely.', name: 'Ada' });
  assert.strictEqual(feedback.clean({ text: 'x'.repeat(5000) }).text.length, feedback.LIMITS.text);
  assert.ok(!('name' in feedback.clean({ text: 'hi', name: '' })));
});

test('an empty note, or one with the hidden field filled in, is refused', () => {
  assert.throws(() => feedback.clean({ text: '   ' }), /write something/);
  assert.throws(() => feedback.clean({ text: 'buy now', website: 'spam.example' }), /not accepted/);
});

test('the service keeps notes in data/feedback.jsonl, and every page has the link and script', async t => {
  const dir = site();
  make(dir);
  const home = read(dir, 'out/index.html');
  assert.ok(home.includes('id="feedback-open"') && home.includes('assets/feedback.js') && exists(dir, 'out/assets/feedback.js'));
  const server = createService({ dir, out: path.join(dir, 'out'), preview: previewOf(dir), build: () => make(dir), passMinMs: 0 });
  await new Promise(resolve => server.listen(0, resolve));
  t.after(() => server.close());
  const post = body => fetch(`http://localhost:${server.address().port}/api/feedback`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) });
  assert.strictEqual((await post({ page: '/w/about/', text: 'More poems, please.' })).status, 200);
  assert.strictEqual((await post({ page: '/', text: '' })).status, 400);
  const lines = read(dir, 'data/feedback.jsonl').trim().split('\n').map(JSON.parse);
  assert.strictEqual(lines.length, 1);
  assert.strictEqual(lines[0].page, '/w/about/');
  assert.strictEqual(lines[0].text, 'More poems, please.');
});

test('the Worker takes notes only from the site, and stores them in D1', async () => {
  const { handle } = await import('../worker/tally/tally.mjs');
  const rows = [];
  const env = {
    ORIGINS: 'https://longestnow.org',
    DB: { prepare: () => ({ bind: (...v) => ({ run: async () => rows.push(v) }) }) },
  };
  const ask = origin => handle(new Request('https://tally.example/feedback', { method: 'POST', headers: { origin }, body: JSON.stringify({ page: '/', text: 'Hello' }) }), env);
  assert.strictEqual((await ask('https://elsewhere.example')).status, 403);
  assert.strictEqual((await ask('https://longestnow.org')).status, 200);
  assert.strictEqual(rows.length, 1);
  assert.deepStrictEqual(rows[0].slice(1), ['/', null, 'Hello']);
});
