#!/usr/bin/env python3
"""Bongard Atlas: fetch from oebp.org what the Hugging Face mirror lacks.

    python3 bin/bongard-fetch.py /tmp/bp.parquet /tmp/oebp-cache

Reads the mirror (to know which problems it already has), then, gently (two requests a second), fetches
concepts.php and every missing BP page up to a run of 40 absent numbers past the highest known, and each
missing problem's panel images. Writes <cache>/pages/BP<n>.html, <cache>/examples/<file>, and
<cache>/oebp.json: {"concepts": {...}, "problems": [...]} for bin/bongard-data.py --extra <cache>.
Run it again to resume; cached files are not fetched twice.
"""
import html, json, os, re, sys, time, urllib.request, urllib.error
import pandas as pd

BASE = 'https://oebp.org'
SRC, CACHE = sys.argv[1], sys.argv[2]
os.makedirs(os.path.join(CACHE, 'pages'), exist_ok=True)
os.makedirs(os.path.join(CACHE, 'examples'), exist_ok=True)
last = [0.0]

def get(path, dest, gap=0.5):
    if os.path.exists(dest):
        return open(dest, 'rb').read()
    wait = gap - (time.time() - last[0])
    if wait > 0: time.sleep(wait)
    last[0] = time.time()
    req = urllib.request.Request(BASE + path, headers={'User-Agent': 'bongard-atlas-fetch/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=40) as r: body = r.read()
    except urllib.error.HTTPError as e:
        body = b'' if e.code == 404 else None
        if body is None: raise
    open(dest, 'wb').write(body)
    return body

def text(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()

HEADS = ['REFERENCE', 'CROSSREFS', 'KEYWORD', 'CONCEPT', 'WORLD', 'AUTHOR', 'COMMENTS', 'EXAMPLE', 'Welcome |']

def section(flat, name):
    i = flat.find(' ' + name + ' ')
    if i < 0: return ''
    rest = flat[i + len(name) + 2:]
    ends = [rest.find(' ' + h + ' ') for h in HEADS if rest.find(' ' + h + ' ') >= 0]
    return rest[:min(ends)] if ends else rest

def parse_bp(n, page):
    t = re.search(r'<a href="/BP%d">BP%d</a></td><td[^>]*>\s*</td><td[^>]*>(.*?)</td>' % (n, n), page, re.S)
    if not t: return None
    desc = text(t.group(1))
    if not desc or re.match(r'(404: Bongard Problem not found|Allocated for user)', desc): return None
    cut = page.find('style = "width:50%;">')
    imgs = [(m.start(), m.group(1)) for m in re.finditer(r'src="/examples/([^"]+)"', page)]
    left = [f for pos, f in imgs if cut < 0 or pos < cut]
    right = [f for pos, f in imgs if cut >= 0 and pos > cut]
    flat = ' ' + text(page) + ' '
    concepts = re.findall(r'([A-Za-z0-9_\-]+) \( info \| search \)', section(flat, 'CONCEPT'))
    keywords = [re.sub(r'\s*\(see left / right \)', '', k).strip() for k in section(flat, 'KEYWORD').split(',') if k.strip()]
    # Meta pages: a concept's own page ("BPs that feature concept: ...") or a keyword's; their examples are
    # other problems, listed by number under the description.
    about = re.search(r'This MBP is about BPs that feature concept: "([^"]+)"', flat)
    head = flat[flat.find(' BP%d ' % n) + len(' BP%d ' % n) + len(desc):]
    head = head[:head.find('( edit')] if '( edit' in head else ''
    members = [int(x) for x in re.findall(r'BP(\d+)', head)]
    kind = 'concept' if about else 'keyword' if 'meta' in keywords and 'keyword' in keywords else 'meta' if 'meta' in keywords else ''
    xs = section(flat, 'CROSSREFS').split('Adjacent-numbered pages')[0].strip()
    return {'id': n, 'description': desc, 'author': section(flat, 'AUTHOR').strip(), 'concepts': concepts,
            'keywords': keywords, 'crossreferences': xs, 'comments': section(flat, 'COMMENTS').strip()[:600],
            'left': left, 'right': right, 'kind': kind, 'about': about.group(1) if about else '', 'members': members}

def main():
    have = set(int(x) for x in pd.read_parquet(SRC, columns=['id']).id)
    cpage = get('/concepts.php', os.path.join(CACHE, 'concepts.php.html')).decode('utf-8', 'replace')
    concepts = {}
    for row in re.findall(r'<tr>(.*?)</tr>', cpage, re.S):
        if 'concept:' not in row: continue
        cells = re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)
        c = text(cells[0]).replace(' ', '_') if cells else ''
        if not c: continue
        see = re.search(r'See\s*<a[^>]*>([^<]+)</a>', row)
        meta = re.search(r'href\s*=\s*"/BP(\d+)"', row)
        concepts[c] = {'see': see.group(1).strip() if see else None, 'meta': int(meta.group(1)) if meta and not see else None,
                       'p': bool(re.search(r'>\s*P\s*<', row))}
    print(len(concepts), 'concepts', sum(1 for v in concepts.values() if v['see']), 'aliases', flush=True)
    out, absent, n = [], 0, 0
    top = max(have)
    while True:
        n += 1
        if n > top and absent >= 40: break
        if n in have: absent = 0; continue
        page = get('/BP%d' % n, os.path.join(CACHE, 'pages', 'BP%d.html' % n)).decode('utf-8', 'replace')
        bp = parse_bp(n, page) if page else None
        if not bp: absent += 1; continue
        absent = 0
        for f in bp['left'] + bp['right']:
            get('/examples/' + f, os.path.join(CACHE, 'examples', f), 0.3)
        out.append(bp)
        if len(out) % 25 == 0: print(len(out), 'fetched, at BP%d' % n, flush=True)
    json.dump({'concepts': concepts, 'problems': out}, open(os.path.join(CACHE, 'oebp.json'), 'w'), ensure_ascii=False)
    print(len(out), 'new problems;', sum(1 for p in out if p['left'] and p['right']), 'with panels on both sides')

main()
