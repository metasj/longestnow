// Pagekit: the few rules every door that writes a page must agree on, kept in one file that runs both in
// the browser (the Trowel loads it from assets/pagekit.js) and in Node (lib/ops.js's rules are checked
// against it in test/pagekit.test.js). Essays and wiki pages go through exactly the same steps; only the
// folder, and so the address (/e/ or /w/), differs.
//
//   fileName(title)      the file a page of that title lives in: Obsidian finds [[links]] by file name
//   slugify(title)       the address part, as lib/core.js makes it
//   nextId(ids)          the next free permanent number for a page made here (9000 and up)
//   newPage(fields)      the path and full text of a new page, header and all
//   setField(header,k,v) one header line set, or added at the end
//   replaceOnce(text, base, next)   a section's new text put where its old text stands exactly once, or null
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.tlnPagekit = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var KINDS = {
    post: { folder: 'blog', prefix: 'e', name: 'essay' },
    note: { folder: 'garden', prefix: 'w', name: 'wiki page' }
  };

  function fileName(title) {
    return String(title).replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim() + '.md';
  }

  function slugify(s) {
    return String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2019]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  // New pages count up from 9000 (imported history sits at 2000 to 8999).
  function nextId(ids) {
    var top = 8999;
    (ids || []).forEach(function (id) { var n = Number(id); if (n >= 9000 && n > top) top = n; });
    return String(top + 1);
  }

  // A header value written so that YAML reads it back as the same string.
  function yamlString(s) {
    s = String(s);
    return /^[\w][\w .,()&'\u2019!?-]*$/.test(s) && !/^(true|false|yes|no|null|~|\d[\d.]*)$/i.test(s) && !/:\s|\s#/.test(s) ? s : JSON.stringify(s);
  }

  function newPage(f) {
    var kind = KINDS[f.type] ? f.type : 'note';
    var title = String(f.title || '').replace(/\s+/g, ' ').trim();
    if (!title) throw new Error('a page needs a title');
    if (!fileName(title).replace(/\.md$/, '').trim() || !slugify(title)) throw new Error('a title needs some letters or digits');
    var date = f.date || new Date().toISOString().slice(0, 10);
    var lines = ['id: ' + Number(f.id), 'title: ' + yamlString(title), 'date: ' + date, 'type: ' + kind,
      'status: ' + (f.status === 'draft' ? 'draft' : 'published'), 'author: ' + yamlString(f.author || 'sj')];
    var body = String(f.body || '').replace(/\r\n/g, '\n').replace(/\s+$/, '');
    return {
      path: 'content/' + KINDS[kind].folder + '/' + fileName(title),
      url: KINDS[kind].prefix + '/' + slugify(title) + '/',
      text: '---\n' + lines.join('\n') + '\n---\n' + (body ? body + '\n' : '')
    };
  }

  function setField(header, name, value) {
    var line = name + ': ' + value, re = new RegExp('^' + name + ':.*$', 'm');
    return re.test(header) ? header.replace(re, line) : header.replace(/\s*$/, '') + '\n' + line;
  }

  // The old text must be in the page's body exactly once; anything else is left for a hand.
  var HEADER = /^---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/;
  function replaceOnce(text, base, next) {
    var m = text.match(HEADER), from = m ? m[0].length : 0;
    var at = text.indexOf(base, from);
    if (!base || at < 0 || text.indexOf(base, at + 1) >= 0) return null;
    return text.slice(0, at) + next + text.slice(at + base.length);
  }

  return { KINDS: KINDS, fileName: fileName, slugify: slugify, nextId: nextId, newPage: newPage, setField: setField, replaceOnce: replaceOnce, yamlString: yamlString };
});
