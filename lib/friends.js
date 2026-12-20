'use strict';
// Friends: reading feeds without a library. RSS 2.0, RSS 1.0 (RDF) and Atom are all a list of
// items with a title, a link and a date; that is all the Friends' feed needs, so a few patterns do.
const decode = s => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(xml); return m ? decode(m[1]) : ''; };
const when = s => { const t = Date.parse(s); return Number.isNaN(t) ? '' : new Date(t).toISOString(); };

function parseFeed(xml) {
  const atom = /<feed\b/i.test(xml) && !/<rss\b/i.test(xml);
  const items = [];
  for (const [, body] of xml.matchAll(atom ? /<entry\b[^>]*>([\s\S]*?)<\/entry>/gi : /<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    let link = '';
    if (atom) {
      const links = [...body.matchAll(/<link\b([^>]*)\/?>/gi)].map(m => m[1]);
      const pick = links.find(a => /rel=["']alternate/i.test(a)) || links.find(a => !/rel=/i.test(a)) || links[0] || '';
      link = (/href=["']([^"']+)/i.exec(pick) || [])[1] || '';
    } else link = tag(body, 'link') || tag(body, 'guid');
    const date = when(tag(body, atom ? 'updated' : 'pubDate') || tag(body, 'published') || tag(body, 'dc:date'));
    items.push({ title: tag(body, 'title') || '(untitled)', link: decode(link), date });
  }
  const head = xml.replace(atom ? /<entry\b[\s\S]*/i : /<item\b[\s\S]*/i, '');
  return { title: tag(head, 'title'), items: items.sort((a, b) => b.date.localeCompare(a.date)) };
}

// The feeds a page offers in its head, as absolute addresses, best first.
function discover(html, base) {
  const out = [];
  for (const [tagText] of String(html).matchAll(/<link\b[^>]*>/gi)) {
    if (!/rel=["']?alternate/i.test(tagText) || !/type=["']?application\/(rss|atom|rdf)\+xml/i.test(tagText)) continue;
    const href = (/href=["']([^"']+)/i.exec(tagText) || [])[1];
    if (!href || /comments/i.test(href)) continue;
    try { out.push(new URL(decode(href), base).href); } catch { /* not an address */ }
  }
  return [...new Set(out)];
}

// A GitHub repository's feed of releases, or of commits on its default branch when it makes none.
const codeFeeds = repo => { const m = /github\.com\/([^/]+\/[^/#?]+)/.exec(repo || ''); return m ? [`https://github.com/${m[1]}/releases.atom`, `https://github.com/${m[1]}/commits.atom`] : []; };

module.exports = { parseFeed, discover, codeFeeds, decode };
