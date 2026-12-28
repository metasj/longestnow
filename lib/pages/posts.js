'use strict';
// One page or note each, and the redirects that lead to them.
const MarkdownIt = require('markdown-it');
const { esc, slugify, clip, splitAlias } = require('../core');
const anchors = require('../anchors');
const sensorium = require('../sensorium');
const { niceDate, count, rootOf } = require('../words');
const commentMarkdown = new MarkdownIt({ html: false, linkify: true, typographer: true });

module.exports = function (site) {
  const { index, fragments, byId, service, fill, suggestable, link, tagLink, list, box, changeLine, shell, write } = site;

  // Pilcrows: every paragraph of a page gets its own address, #p1, #p2 and on, for citing a spot.
  const pilcrows = html => { let n = 0; return html.replace(/<p>/g, () => `<p id="p${++n}">`); };

  function headOf(p, root) {
    const [year, month] = p.date.split('-');
    const dates = p.type === 'post'
      ? `<a href="${root}archive/${year}/${month}/" title="Everything from this month">${niceDate(p.date)}</a>${p.updated > p.date ? `\u2013${niceDate(p.updated)}` : ''}`
      : `${niceDate(p.date)}\u2013${niceDate(p.updated)}`;
    // What kind of page this is, said first, with a way to the others of its kind. Files and addresses stay as they were.
    const kind = p.type === 'post'
      ? `<a class="kind" href="${root}archive/" title="All essays, by year and month">Essay</a>`
      : `<a class="kind" href="${root}wiki/" title="All wiki pages">Wiki page</a>`;
    return `<h1>${esc(p.title)}</h1>
<p class="tags">${p.tags.length ? `${p.tags.map(tag => tagLink(tag, root)).join(', ')} <span class="sep">\u00b7</span> ` : ''}<a class="service-link edit-link" href="${root}${service}edit/${p.url}">edit this page</a></p>
${p.description ? `<p class="lead">${esc(p.description)}</p>` : ''}
<p class="meta">${kind} <span class="sep">\u00b7</span> ${p.type === 'post' && p.author ? `<span class="by">by ${esc(p.author)}</span> <span class="sep">\u00b7</span> ` : ''}${dates} <span class="sep">\u00b7</span> <a href="#backlinks">backlinks</a> <span class="sep">\u00b7</span> <a href="#comments">${count(p.approved.length, 'comment')}</a></p>
${p.toc.length >= 3 ? `<p class="toc-top"><span class="quiet">Contents:</span> ${p.toc.map(h => `<a href="#${h.id}">${esc(h.text)}</a>`).join(' <span class="sep">\u00b7</span> ')}</p>` : ''}`;
  }

  // Former names that now lead here, by rename or by a fold ("Old title#Section"): one backlink line each,
  // "redirected <date>". The date is the page's last update, which a rename or a fold sets. Bare numbers and
  // slug-only spellings of a name already listed are left out; the old addresses all still work.
  function redirectsTo(p, root) {
    const seen = new Set();
    return p.aliases.map(splitAlias).filter(a => a.name && !/^\d+$/.test(a.name))
      .sort((x, y) => Number(/\s|[A-Z]/.test(y.name)) - Number(/\s|[A-Z]/.test(x.name)))
      .filter(a => { const k = slugify(a.name); if (seen.has(k)) return false; seen.add(k); return true; })
      .map(a => `<a href="${root}${p.url}${a.section ? `#${p.id}-${slugify(a.section)}` : ''}">${esc(a.name)}</a> <span class="ctx">redirected ${niceDate(p.updated)}</span>`);
  }

  function contextOf(p, root) {
    return [
      box('Contents', p.toc.length > 1 ? `<ol class="toc">${p.toc.map(h => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join('')}</ol>` : ''),
      box('Backlinks', list([...p.backlinks.map(b =>
        `${link(byId.get(b.from), root)} <span class="ctx">${b.embed ? 'transcludes this page' : esc(clip(b.context, 220))}</span>`), ...redirectsTo(p, root)], 'Nothing links here yet.'), 'backlinks'),
      box('Related changes', p.related.length ? list(p.related.map(change => changeLine(change, root))) : ''),
      box(`<span title="${p.llm === 'open' ? 'Open to LLM gardeners, except where marked \u270d' : 'Kept by hand, and closed to LLM edits'}">This page</span>`, `<p class="facts"><a href="${root}id/${p.id}/" title="An address that will follow this page through any change of title">Permanent link</a></p>`),
    ].join('\n');
  }

  // Comments in the talk column. One that is tied to words on the page quotes them, and links to where they are marked.
  function talkOf(p, placed) {
    const comments = p.approved.map(c => {
      const quoted = c.anchor && c.anchor.exact
        ? `<p class="quoted">${placed.has(c.id) ? `<a href="#a-${esc(c.id)}">` : ''}\u201c${esc(c.anchor.exact)}\u201d${placed.has(c.id) ? '</a>' : ''}</p>` : '';
      return `<li class="comment" id="c-${esc(c.id)}">
<div class="comment-meta"><span class="author">${esc(c.author)}</span> <span class="sep">\u00b7</span> ${niceDate(c.date)}</div>
${quoted}${commentMarkdown.render(c.body)}</li>`;
    }).join('\n');
    const form = p.comments !== 'open' ? '<p class="quiet">Comments are closed on this page.</p>' : `<form id="comment-form" data-post="${p.id}" novalidate>
<p class="on" hidden></p>
<label class="who">Name <input name="author" maxlength="60" autocomplete="name"></label>
<label class="hp" aria-hidden="true">Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label>
<label title="No account is needed. A comment appears once someone has read it.">Comment <textarea name="body" maxlength="5000" rows="4" placeholder="Select words in the text first to comment on them in particular"></textarea></label>
<div class="puzzle">
<p class="ask"></p>
<div class="pz" role="img" aria-label="A small picture puzzle"></div>
<p class="typed" hidden><input name="answer" autocomplete="off" aria-label="Your answer, then Enter"><span class="mark" aria-hidden="true"></span></p>
<p class="swap"><button type="button" class="another">\u21bb another</button> <button type="button" class="words" title="A question in words instead">in words</button></p>
</div>
<button type="submit" disabled>Send for review</button>
<p class="result" role="status"></p>
</form>`;
    return `<section class="talk" id="comments"><h2>Comments</h2>
${p.approved.length ? `<ol class="comments">${comments}</ol>` : '<p class="quiet">None yet.</p>'}
${form}</section>`;
  }

  for (const p of index.posts) {
    const root = rootOf(p.url);
    const marked = anchors.mark(pilcrows(fill(fragments[p.id], root)), p.approved);
    write(p.url, shell(p.url, {
      title: `${p.title} \u00b7 ${index.site.title}`, page: p,
      ids: [...p.links, ...p.backlinks.map(b => b.from), ...p.related.map(change => String(change.id))],
      head: headOf(p, root),
      body: `<article class="post type-${p.type}" data-id="${p.id}"${suggestable(p)}>\n${marked.html}\n${p.type === 'post' ? sensorium.riddle(marked.html, p) : ''}</article>`,
      context: contextOf(p, root),
      talk: talkOf(p, marked.placed),
    }));
  }

  // ---- redirects: former names, permanent links, old-site paths ----

  // A script carries the reader's #p5 along to the new address, which a plain refresh would drop.
  for (const r of index.redirects) {
    const to = rootOf(r.from) + r.to;
    write(r.from, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Moved</title>
<script>location.replace(${JSON.stringify(to).replace(/</g, '\\u003c')}${to.includes('#') ? '' : ' + location.hash'})</script>
<noscript><meta http-equiv="refresh" content="0; url=${to}" data-kind="${r.kind}"></noscript>
<link rel="canonical" href="${to}"></head>
<body><p>This page has moved to <a href="${to}">${esc(r.id ? byId.get(r.id).title : r.to)}</a>.</p></body></html>
`);
  }
};
