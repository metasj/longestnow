#!/usr/bin/env python3
"""Fold a glossary fragment (docs/glossary-<name>.md) into docs/glossary.md, then remove the fragment.

    python3 bin/merge-glossary.py docs/glossary-bongard.md

A fragment holds "## Name" sections and "| Name | Kind | Entry |" rows. Sections go in alphabetical order
before "## Index of names"; rows go into that table in alphabetical order. A section or row whose name is
already there is replaced, so running it twice does no harm.
"""
import os, re, sys

frag_path = sys.argv[1]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
gpath = os.path.join(root, 'docs', 'glossary.md')
frag = re.sub(r'<!--.*?-->\s*', '', open(frag_path).read(), flags=re.S)
g = open(gpath).read()

rows = [l for l in frag.splitlines() if l.startswith('| ')]
body = '\n'.join(l for l in frag.splitlines() if not l.startswith('| ')).strip()
new_secs = re.split(r'(?m)^(?=## )', body)
new_secs = [s.strip() + '\n' for s in new_secs if s.strip().startswith('## ')]

head, sep, index = g.partition('## Index of names')
if not sep: sys.exit('docs/glossary.md has no "## Index of names"')
parts = re.split(r'(?m)^(?=## )', head)
preamble, secs = parts[0], [p.rstrip() + '\n' for p in parts[1:]]
name = lambda s: s.splitlines()[0][3:].strip().lower()
have = {name(s): i for i, s in enumerate(secs)}
for s in new_secs:
    if name(s) in have: secs[have[name(s)]] = s
    else: secs.append(s)
secs.sort(key=name)

lines = index.splitlines()
table = [i for i, l in enumerate(lines) if l.startswith('| ') and not l.startswith('| Name') and not set(l) <= set('|- ')]
first = table[0] if table else next(i for i, l in enumerate(lines) if l.startswith('|-') or l.startswith('| -')) + 1
last = table[-1] if table else first - 1
key = lambda l: l.split('|')[1].strip().lower()
old = {key(lines[i]): lines[i] for i in table}
for r in rows: old[key(r)] = r
merged = sorted(old.values(), key=key)
lines = lines[:first] + merged + lines[last + 1:]

out = preamble + '\n'.join(s.rstrip() + '\n' for s in secs) + '\n' + sep + '\n'.join(lines) + ('\n' if g.endswith('\n') else '')
open(gpath, 'w').write(out)
os.remove(frag_path)
print('merged %d section(s) and %d row(s) into docs/glossary.md; removed %s' % (len(new_secs), len(rows), frag_path))
