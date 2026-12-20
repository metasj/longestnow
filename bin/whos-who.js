#!/usr/bin/env node
'use strict';
// Who's who: the regulars of the old blog, read out of the imported comments and posts, and written
// into the garden page "Who's who" between its two markers. Everything it uses is already public on
// the old archive: names as they were given, and the sites their owners attached to them. No email
// address was ever in the archive, and none is written here.
//
//   node bin/whos-who.js            rewrite content/garden/Who's who.md
//   node bin/whos-who.js --json     print the gathered table instead
const fs = require('fs');
const path = require('path');
const { loadVault, urlOf } = require('../lib/core');

const ROOT = path.join(__dirname, '..');
const PAGE = path.join(ROOT, 'content', 'garden', "Who's who.md");
const OWN = new Set(["Who's who", 'Friends of the site', "Friends' feed"]);
const START = '<!-- whos-who:start -->';
const END = '<!-- whos-who:end -->';

// The author, under the names they commented as.
// Names that are one person by the author's knowledge, though no site joins them.
const ALIAS = { mako: 'Benjamin Mako Hill', 'p.': 'phoebe' };
const SELF = new Set(['metasj', 'sj', 'sj.', 'sj klein', 'samuel klein', 'sjklein', 'anonymous']);
// Spam and pingbacks dressed as people. Kept short: a name that sells something, a host that does.
const SPAMMY = /spam|spi\b|\b(rolex|hosting|maps|training|media|spice|mobile|runescape|student|dough|patch|battery|crack|keygen|serial|tray|casino|loan|viagra|replica|spam|mmo|gratitude)\b|[»|:]| - | – /i;
const SPAM_HOST = /justfree\.com|^https?:\/\/link$|pandorabattery|mmo-worlds|sancairodicopenhagen|gogratitude|riftwalkthrough/i;
// Big presses and platforms: cited often, but not friends in the sense this page means.
const PLATFORM = /(^|\.)(wikipedia|wikimedia|wikinews|wikisource|wiktionary|wikibooks|mediawiki|youtube|twitter|t|nytimes|amazon|google|flickr|guardian|theguardian|tinyurl|washingtonpost|wired|wp|newyorker|facebook|bbc|huffingtonpost|theregister|arstechnica|msnbc|cnn|vimeo|forbes|nydailynews|npr|politico|boston|docs|usatoday|thedailybeast|news|slate|yahoo|whitehouse|technorati|heise|harvard|mit|laptop|archive|github|amazon|theatlantic|slashdot|dailykos|wonkette|cmu|simmons|ycombinator|wikicities|wikipedia\.com)\.[a-z.]+$/;

const host = u => { try { return new URL(u).hostname.replace(/^www\d?\./, '').toLowerCase(); } catch { return ''; } };
// A person's site, ignoring subdomains except on hosts shared by many (livejournal, blogspot, …).
const SHARED = /(livejournal|blogspot|wordpress|blogs|tumblr|archive|harvard|github)\.(com|org|edu|io)$/;
const site = u => { const h = host(u); return SHARED.test(h) ? h : h.split('.').slice(-2).join('.'); };
const year = d => String(d || '').slice(0, 4);
const span = (a, b) => (a === b ? a : `${a}–${b.slice(2)}`);
// A link that points at a person: their own domain, a profile, or the encyclopedia article on them.
const personal = (name, url) => {
  const h = host(url).replace(/[.-]/g, ''), last = name.split(' ').at(-1).toLowerCase().normalize('NFKD').replace(/[^a-z]/g, '');
  if (last.length > 2 && h.includes(last)) return true;
  if (/(^|\.)(twitter|x|livejournal|blogspot|tumblr|medium|github)\.com$/.test(host(url))) return true;
  const w = /wikipedia\.org\/wiki\/([^#?]+)/.exec(url);
  return !!w && decodeURIComponent(w[1]).replace(/_/g, ' ').replace(/[^\p{L} ]/gu, '').includes(name.split(' ').at(-1).replace(/[^\p{L}]/gu, ''));
};
const fullName = n => /^[A-Z][\p{L}'’.-]+( [A-Z][\p{L}'’.-]+){1,3}$/u.test(n);

function gather(dir = ROOT) {
  const v = loadVault(dir);
  // Leave out this page and its siblings, which link back into the archive and would count themselves.
  v.posts = v.posts.filter(p => !OWN.has(p.title));
  const byId = new Map(v.posts.map(p => [p.id, p]));
  const people = new Map();
  for (const [pid, list] of Object.entries(v.comments)) {
    for (const c of list) {
      const name = ALIAS[c.author.trim()] || c.author.trim();
      if (c.via === 'pingback' || c.via === 'trackback' || c.via === 'form' || c.status !== 'approved') continue;
      if (SELF.has(name.toLowerCase()) || SPAMMY.test(name) || SPAM_HOST.test(c.url || '')) continue;
      const k = name.toLowerCase();
      const e = people.get(k) || { name, n: 0, posts: new Set(), years: [], urls: new Map() };
      e.n++; e.posts.add(pid); e.years.push(year(c.date));
      if (c.url) e.urls.set(c.url, (e.urls.get(c.url) || 0) + 1);
      people.set(k, e);
    }
  }
  // One person, several names: the same site attached to each (phoebe and p., mako and Benjamin Mako Hill).
  const byHost = new Map();
  for (const e of [...people.values()].sort((a, b) => b.n - a.n)) {
    const hs = [...e.urls.keys()].map(site).filter(x => x && !PLATFORM.test(x) && !SPAM_HOST.test(x));
    const into = hs.map(h => byHost.get(h)).find(Boolean);
    if (into) {
      into.n += e.n; e.posts.forEach(p => into.posts.add(p)); into.years.push(...e.years); into.also.push(e.name);
      if (fullName(e.name) && !fullName(into.name)) { into.also.push(into.name); into.name = e.name; into.also = into.also.filter(n => n !== e.name); }
      people.delete(e.name.toLowerCase());
    } else e.also = [];
    for (const h of hs) if (!byHost.has(h)) byHost.set(h, into || e);
  }
  const commenters = [...people.values()].map(e => ({
    name: e.name, also: e.also, n: e.n, years: span(e.years.sort()[0], e.years.at(-1)),
    url: [...e.urls].sort((a, b) => b[1] - a[1])[0]?.[0] || '',
    posts: [...e.posts].map(id => byId.get(id)).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date)),
  })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));

  // People named in posts: a link whose words are a person's name, and the text that names them.
  const LINK = /\[([^\]]{3,60})\]\((https?:\/\/[^)\s]+)\)/g;
  const NOT_A_PERSON = /\b(Wiki\w*|Commons|Foundation|Festival|Days?|Times|Guardian|Graph|Archive|Machine|Hunt|Agreement|Tool|Zone|Center|Centre|Blog|Sphere|Diary|Council|Fiction|Trail|Connection|Museum|Group|Spaceport|Checker|Genius|Club|Together|Reports|Organizers|Obama|Displacement|Zones|Project|Edition|Online|Type|Lab|Lemonade|Memos|Chaos|Story|Agenda|Observer|Interconnect|Cabaret|Country|Grid|Journals|Hacks|Olympics|Justice|Angel|Day|Scotsman|Rede|Citizenship|Pencils|Bodyslam|Acorn|Arnold|Weather|Bureau|Swartz Hackathon|Rabbi’s|PostClassic|Hypothesis|Oni|Remember|Remembering|Losing|English|At|New|Free|Vote|Big|Patents|Article|Global|Operation|Mystery|Hacking|Drumbeat|Creative|Internet|Wayback|Knowledge|Lobster|Movable|Berkman|Hewlett|Max’s|Wesley Clark Blog|The|Picture|Google|Currywurst|Anonymous|Mojave|Interwiki|Touchtone|Lord|World|Saylor|Hack|Quotably|Occupy|Cipriani|Development|Gutenberg|Toxicology|Impact|Torture|True|Open|Eastern|Exoskeleton|Book|National|Studie|Slash|Paper|Sierra|Rosetta|Meow|Tunnel|Interactive|Arquitectos|Cryptica|Party|Show|Act|Progress|Now|Republic|Sheep|Comix|Valley|Capital|Challenge|Disaster|Square|Benedict|General|Kong|Post|Cluster|Policy|Review|Investigator|Changes|Train|Model|Charts|Xchange|Biennale|Labs|Incorporated|Tumblr|Mako|Lewis)\b/;
  const named = new Map();
  for (const p of v.posts) {
    for (const [, text, url] of p.body.matchAll(LINK)) {
      const t = text.replace(/[*_]/g, '').trim();
      if (!fullName(t) || NOT_A_PERSON.test(t) || !personal(t, url)) continue;
      const e = named.get(t) || { name: t, url, posts: new Set() };
      e.posts.add(p.id); named.set(t, e);
    }
  }
  const namedList = [...named.values()].map(e => ({ name: e.name, url: e.url,
    posts: [...e.posts].map(id => byId.get(id)).filter(Boolean) }))
    .sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name));

  // Sites cited: outbound hosts, counted by how many posts link to them.
  const sites = new Map();
  for (const p of v.posts) {
    for (const [, , url] of p.body.matchAll(LINK)) {
      const h = host(url);
      if (!h || PLATFORM.test(h)) continue;
      const e = sites.get(h) || { host: h, posts: new Set(), years: [] };
      e.posts.add(p.id); e.years.push(year(p.date)); sites.set(h, e);
    }
  }
  const siteList = [...sites.values()].filter(e => e.posts.size >= 3)
    .map(e => ({ host: e.host, n: e.posts.size, years: span(e.years.sort()[0], e.years.at(-1)) }))
    .sort((a, b) => b.n - a.n || a.host.localeCompare(b.host));
  return { commenters, named: namedList, sites: siteList };
}

const md = s => String(s).replace(/([[\]|*_])/g, '\\$1');
const postLink = p => `[${md(p.title)}](/${urlOf(p)})`;
const who = e => (e.url && !SPAM_HOST.test(e.url) ? `[${md(e.name)}](${e.url})` : md(e.name)) + (e.also?.length ? ` (also ${e.also.map(md).join(', ')})` : '');

function render(g) {
  const regulars = g.commenters.filter(c => c.n >= 2);
  const once = g.commenters.filter(c => c.n === 1 && fullName(c.name));
  const lines = [START, '',
    `## Regulars in the margins`, '',
    `The ${regulars.length} people who came back to talk more than once, by how often they did, with the years they were about and the threads where you can still find them.`, '',
    '| Who | Notes | When | Where |', '| --- | ---: | --- | --- |',
    ...regulars.map(c => `| ${who(c)} | ${c.n} | ${c.years} | ${c.posts.slice(0, 2).map(postLink).join(' · ')}${c.posts.length > 2 ? ` · ${c.posts.length - 2} more` : ''} |`),
    '', `## Passing through`, '',
    `Those who left a single note under a full name, each linked to the thread they spoke in: ${once.map(c => `${who(c)} ([${c.years}](/${urlOf(c.posts[0] || { slug: '', type: 'post' })}))`).join(', ')}.`, '',
    `## Named in the posts`, '',
    `People the posts point to by name, linked where the post linked them: ${g.named.map(e => `[${md(e.name)}](${e.url})${e.posts.length > 1 ? ` (${e.posts.length})` : ''}`).join(', ')}.`, '',
    `## Sites the posts kept returning to`, '',
    `Leaving aside the great platforms and presses, these are the smaller hosts linked from three or more posts, with how many and over which years: ${g.sites.map(s => `${s.host} (${s.n}, ${s.years})`).join(', ')}.`, '',
    END];
  return lines.join('\n');
}

if (require.main === module) {
  const g = gather();
  if (process.argv.includes('--json')) { console.log(JSON.stringify(g, (k, v) => (k === 'posts' ? v.map(p => p.id) : v), 1)); process.exit(0); }
  const page = fs.readFileSync(PAGE, 'utf8');
  const a = page.indexOf(START), b = page.indexOf(END);
  if (a < 0 || b < 0) throw new Error(`${PAGE} has no ${START} … ${END} markers`);
  fs.writeFileSync(PAGE, page.slice(0, a) + render(g) + page.slice(b + END.length));
  console.log(`Who's who: ${g.commenters.length} commenters, ${g.named.length} people named, ${g.sites.length} sites`);
}

module.exports = { gather, render };
