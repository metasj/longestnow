'use strict';
// Doors: the ways into the site for readers who do not need its frame, written after the pages.
//
//   Twins      every post and note also as plain markdown, beside its HTML: /e/<slug>/index.md. A short
//              header says what the page is, where it sits, when it last changed, what it holds and what
//              it links to; then the text, with [[wikilinks]] turned into ordinary links.
//   llms.txt   a map of the site in the llmstxt.org form: what the place is, how to read it, the notes,
//              the newest posts, and where the full catalogue is.
//   robots.txt open to all.
// Pages of the site link their twin with <link rel="alternate" type="text/markdown">.
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const MarkdownIt = require('markdown-it');
const footnote = require('markdown-it-footnote');
const tokenizer = new MarkdownIt({ html: true }).use(footnote);

const yamlish = v => (/^[\w ./:,'()\u2019-]*$/.test(v) && !/^\s|\s$/.test(v) ? v : JSON.stringify(v));

// Pilcrows in the twin: each paragraph ends with a linked \u00b6 to the same paragraph of the HTML page, so a
// passage can be cited, and found again, from either form. The numbers are the HTML's own (#p1, #p2 ...),
// matched paragraph by paragraph on their opening words.
const plain = s => String(s).replace(/<[^>]+>/g, ' ').replace(/&[#a-z0-9]+;/gi, ' ').replace(/\]\([^)]*\)/g, ']')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
function markParagraphs(body, url, paras) {
  if (!paras || !paras.length) return body;
  const lines = body.split('\n');
  let j = 0;
  for (const t of tokenizer.parse(body, {})) {
    if (t.type !== 'paragraph_open' || t.hidden && false || !t.map) continue;
    const key = plain(lines.slice(t.map[0], t.map[1]).join(' ')).slice(0, 24);
    if (key.length < 4) continue;
    for (let k = j; k < Math.min(paras.length, j + 8); k++) {
      const h = paras[k].key;
      if (h.startsWith(key.slice(0, 16)) || key.startsWith(h.slice(0, 16))) {
        const at = t.map[1] - 1;
        lines[at] = lines[at].replace(/\s*$/, '') + ` [\u00b6${paras[k].n}](/${url}#p${paras[k].n})`;
        j = k + 1; break;
      }
    }
  }
  return lines.join('\n');
}

function twinOf(p, byTitle, raw, html = '') {
  const { content } = matter(raw, {});
  const resolve = name => byTitle.get(String(name).split('#')[0].trim().toLowerCase());
  // Code is left as written, so a page that shows how to write a link still shows it.
  const body = content.split(/(```[\s\S]*?```|`[^`\n]*`)/).map((part, i) => (i % 2 ? part : part
    .replace(/!\[\[([^\]|]+\.(?:png|jpe?g|gif|svg|webp))(?:\|([^\]]*))?\]\]/gi, (m, file, alt) => `![${alt || ''}](/media/${file.trim()})`)
    .replace(/!?\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (m, name, text) => {
      const t = resolve(name); const hash = name.includes('#') ? '#' + name.split('#')[1].trim() : '';
      return t ? `[${text || name}](/${t.url}${hash ? '' : 'index.md'})` : (text || name);
    })
    .replace(/\]\(\/(?!\/)/g, '](/'))).join('');
  const paras = [...String(html).matchAll(/<p id="p(\d+)"[^>]*>([\s\S]*?)<\/p>/g)].map(m => ({ n: +m[1], key: plain(m[2]).slice(0, 24) }));
  const riddle = (String(html).match(/<!-- Colophon riddle[\s\S]*?-->/) || [])[0];   // kept at the foot, as in the page's source
  const summary = (p.description || p.excerpt || '').replace(/\s+/g, ' ').trim();
  const head = [
    '---',
    `title: ${yamlish(p.title)}`,
    `address: /${p.url}`,
    `kind: ${p.type === 'post' ? 'blog post' : 'wiki note'}`,
    p.author ? `author: ${yamlish(p.author)}` : '',
    `written: ${p.date}`,
    `updated: ${p.updated}`,
    p.tags.length ? `tags: [${p.tags.map(yamlish).join(', ')}]` : '',
    summary ? `summary: ${JSON.stringify(summary)}` : '',
    p.toc.length ? `contents: [${p.toc.map(h => JSON.stringify(h.text)).join(', ')}]` : '',
    `comments: ${p.approved.length}`,
    `permanent: /id/${p.id}/`,
    p.llm === 'open'
      ? 'llm: open  # wiki note: LLM gardeners may edit it, except sections marked {manual}; sign and log every edit (see /agents.md)'
      : 'llm: closed  # kept by hand: propose a change as a suggestion, never edit it (see /agents.md)',
    '---',
  ].filter(Boolean).join('\n');
  return `${head}\n\n# ${p.title}\n\n${markParagraphs(body.trim(), p.url, paras)}\n${riddle ? `\n${riddle}\n` : ''}`;
}

function write(dir, folder) {
  const indexFile = path.join(folder, 'site-index.json');
  if (!fs.existsSync(indexFile)) return;
  const index = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
  const byTitle = new Map();
  for (const p of index.posts) { byTitle.set(p.title.toLowerCase(), p); for (const a of p.aliases || []) if (!byTitle.has(a.toLowerCase())) byTitle.set(a.toLowerCase(), p); }
  let twins = 0;
  for (const p of index.posts) {
    const src = path.join(dir, p.source || '');
    if (!p.source || !fs.existsSync(src)) continue;
    const out = path.join(folder, p.url, 'index.md');
    if (!fs.existsSync(path.dirname(out))) continue;
    const page = path.join(folder, p.url, 'index.html');
    fs.writeFileSync(out, twinOf(p, byTitle, fs.readFileSync(src, 'utf8'), fs.existsSync(page) ? fs.readFileSync(page, 'utf8') : ''));
    twins++;
  }

  const site = index.site;
  const line = p => `- [${p.title}](/${p.url}index.md)${p.description || p.excerpt ? `: ${(p.description || p.excerpt).replace(/\s+/g, ' ').trim().slice(0, 140)}` : ''}`;
  const notes = index.posts.filter(p => p.type === 'note').sort((a, b) => a.title.localeCompare(b.title));
  const posts = index.posts.filter(p => p.type === 'post').sort((a, b) => b.date.localeCompare(a.date));
  const about = index.posts.find(p => String(p.id) === String(site.about || ''));
  const glossary = index.posts.find(p => p.title === 'Glossary');
  // Finished projects (lib/projects.js writes o/public.json); the rest are unlisted and left out.
  let finished = [];
  try { finished = JSON.parse(fs.readFileSync(path.join(folder, 'o', 'public.json'), 'utf8')); } catch { }
  const projectsPart = finished.length ? `\n## Projects\n${finished.map(p => `- [${p.title}](/${p.url})${p.tagline ? `: ${p.tagline}` : ''}`).join('\n')}\n` : '';
  fs.writeFileSync(path.join(folder, 'llms.txt'), `# ${site.title}

> ${site.tagline}. A blog of ${posts.length} posts since ${posts.length ? posts[posts.length - 1].date.slice(0, 4) : ''} and a wiki of ${notes.length} notes, in one folder of markdown.

Every post and note has a plain-markdown twin: add index.md to its address. The rules for agents who read or tend the site are in [agents.md](/agents.md); the reader settings, and how to set them by address or by WebMCP, are at [/exp/prefs/](/exp/prefs/index.md). The whole catalogue, with links and backlinks, is [site-index.json](/site-index.json); a lighter one for search is [search-index.json](/search-index.json).

## Start here
${[about, glossary].filter(Boolean).map(line).join('\n')}
- [Sensorium](/exp/): the workboard for how the site feels, to people and to agents

## Wiki
${notes.map(line).join('\n')}

## Newest posts
${posts.slice(0, 40).map(line).join('\n')}
${projectsPart}
## Optional
${site.url ? `- [Feed](/feed.xml): the newest essays in full, and site updates (Atom)
- [Sitemap](/sitemap.xml): every page, with the date it last changed
` : ''}- [Archive](/archive/): every post by year and month
- [Recent changes](/changes/)
- [Tags](/t/)
- [Puzzles](/puzzles/): a daily table of small puzzles; the Longest Meow also has a [plain-text form for agents](https://meow.sidecat.site/agents.md)
`);

  const base = String(site.url || '').replace(/\/+$/, '');
  fs.writeFileSync(path.join(folder, 'robots.txt'), `User-agent: *\nAllow: /\n${base ? `\nSitemap: ${base}/sitemap.xml\n` : ''}`);
  return { twins };
}

module.exports = { write, twinOf };
