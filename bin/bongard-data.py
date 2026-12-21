#!/usr/bin/env python3
"""Bongard Atlas data: turn the OEBP mirror into the files the Atlas reads.

Source: The On-Line Encyclopedia of Bongard Problems (https://oebp.org), CC BY 4.0, as mirrored on
Hugging Face by Louis Jalouzot (datasets/LouisJalouzot/BongardProblems, one parquet file).

    pip install pyarrow pandas pillow
    curl -L -o /tmp/bp.parquet https://huggingface.co/datasets/LouisJalouzot/BongardProblems/resolve/main/data/train-00000-of-00001.parquet
    python3 bin/bongard-data.py /tmp/bp.parquet [--extra /tmp/oebp-cache]

With --extra, also folds in what bin/bongard-fetch.py gathered from oebp.org: the problems the mirror
lacks, and the concept list (aliases and each concept's meta page).

Writes content/projects/bongard/atlas/data/problems.json and img/sheet-<k>.png: sheets of 64 problems,
one row each of 98-pixel panels, the left panels (usually six) then the right. Each problem records its
sheet and row.
"""
import io, json, re, sys, os
import pandas as pd
from PIL import Image

args = sys.argv[1:]
EXTRA = args[args.index('--extra') + 1] if '--extra' in args else None
if EXTRA: args = [a for a in args if a not in ('--extra', EXTRA)]
SRC = args[0] if args else '/tmp/bp.parquet'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'content', 'projects', 'bongard', 'atlas')
P = 98
SHEET = 64
MAXSIDE = 12  # panels kept per side; the rest are at the encyclopedia

def split_sides(desc):
    d = re.sub(r'\s+', ' ', desc or '').strip()
    depth, i = 0, 0
    for m in re.finditer(r'"|\(|\)| vs\.? | versus ', d):
        t = m.group(0)
        if t == '(': depth += 1
        elif t == ')': depth = max(0, depth - 1)
        elif t == '"': depth ^= 1 << 8
        elif depth == 0:
            return d[:m.start()].strip(), d[m.end():].strip().rstrip('.')
    return d.rstrip('.'), ''

def panel(b):
    im = Image.open(io.BytesIO(b['bytes']) if isinstance(b, dict) else b)
    im.seek(0)
    im = im.convert('RGBA')
    bg = Image.new('RGBA', im.size, (255, 255, 255, 255))
    bg.alpha_composite(im)
    im = bg.convert('RGB')
    if im.size != (P, P):
        k = P / max(im.size)
        im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        box = Image.new('RGB', (P, P), 'white')
        box.paste(im, ((P - im.width) // 2, (P - im.height) // 2))
        im = box
    return im

def pixels(im):
    get = getattr(im, 'get_flattened_data', None) or im.getdata
    return get()

def main():
    d = pd.read_parquet(SRC)
    os.makedirs(os.path.join(ROOT, 'img'), exist_ok=True)
    for f in os.listdir(os.path.join(ROOT, 'img')):
        if f.endswith('.png'): os.remove(os.path.join(ROOT, 'img', f))
    out, strips = [], {}
    d = d.sort_values('id')
    rows = [dict(id=int(r.id), left=list(r.group_1), right=list(r.group_2), description=r.description, author=r.author,
                 date=r.date, concepts=list(r.concepts), keywords=list(r.keywords), crossreferences=r.crossreferences,
                 comments=r.comments, source='mirror') for r in d.itertuples()]
    concepts = {}
    if EXTRA:
        x = json.load(open(os.path.join(EXTRA, 'oebp.json')))
        concepts = x['concepts']
        have = {r['id'] for r in rows}
        ex = lambda f: os.path.join(EXTRA, 'examples', f)
        for p in x['problems']:
            if p['id'] in have: continue
            ok = lambda fs: [ex(f) for f in fs if os.path.exists(ex(f)) and os.path.getsize(ex(f)) > 0]
            rows.append(dict(p, left=ok(p['left']), right=ok(p['right']), date='', source='oebp'))
    for r in rows:
        left, right = r['left'][:MAXSIDE], r['right'][:MAXSIDE]
        strip = None
        if left and right:
            try:
                strip = Image.new('RGB', (P * (len(left) + len(right)), P), 'white')
                for i, b in enumerate(left + right): strip.paste(panel(b), (i * P, 0))
            except Exception as e:
                print('BP%d panels unreadable: %s' % (r['id'], e)); strip = None
        if strip is None: left, right = [], []
        grey = strip is None or all(abs(a - b) < 8 and abs(b - c) < 8 for a, b, c in pixels(strip))
        if strip is not None: strips[r['id']] = strip
        L, R = split_sides(r['description'])
        xref = sorted({int(x) for x in re.findall(r'BP(\d+)', r['crossreferences'] or '') if int(x) != r['id']})
        out.append({
            'id': r['id'], 'left': L, 'right': R, 'author': r['author'] or '',
            'year': (r['date'] or '')[:4], 'concepts': sorted(set(r['concepts'])), 'keywords': sorted(set(r['keywords'])),
            'xref': xref, 'comments': re.sub(r'\s+', ' ', r['comments'] or '').strip()[:600],
            'colour': not grey, 'n': [len(left), len(right)],
        })
        if r.get('kind'): out[-1].update(kind=r['kind'], about=r.get('about', ''), members=r.get('members', []))
    # Problems from beyond the encyclopedia, with their panels already cut (content/projects/bongard/extra/).
    xdir = os.path.join(ROOT, '..', 'extra')
    if os.path.exists(os.path.join(xdir, 'extra.json')):
        for x in json.load(open(os.path.join(xdir, 'extra.json'))):
            strips[x['id']] = Image.open(os.path.join(xdir, x['strip'])).convert('RGB')
            out.append({k: v for k, v in x.items() if k not in ('strip', 'crop', 'image')} | {'xref': [], 'year': '', 'colour': False})
    out.sort(key=lambda p: p['id'])
    drawn = [p for p in out if p['id'] in strips]
    cols = max(sum(p['n']) for p in drawn)
    for k in range(0, len(drawn), SHEET):
        group = drawn[k:k + SHEET]
        sheet = Image.new('RGB', (P * cols, P * len(group)), 'white')
        for row, p in enumerate(group):
            sheet.paste(strips[p['id']], (0, row * P))
            p['sheet'], p['row'] = k // SHEET, row
        sheet.quantize(64).save(os.path.join(ROOT, 'img', f'sheet-{k // SHEET}.png'))
    meta = {'source': 'The On-Line Encyclopedia of Bongard Problems (oebp.org), CC BY 4.0',
            'mirror': 'https://huggingface.co/datasets/LouisJalouzot/BongardProblems',
            'count': len(out), 'drawn': len(drawn), 'highest': max(p['id'] for p in out if not p.get('source')), 'panel': P, 'cols': cols, 'sheet': SHEET}
    with open(os.path.join(ROOT, 'data', 'problems.json'), 'w') as f:
        json.dump({'meta': meta, 'concepts': concepts, 'problems': out}, f, ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'problems written')

main()
