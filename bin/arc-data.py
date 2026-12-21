#!/usr/bin/env python3
"""Bongard Atlas, ARC room: the ARC tasks it shows, in a compact form (each grid as rows of digits, '/').

    curl -L -o /tmp/cc.json https://huggingface.co/datasets/imone/conceptarc-converted/resolve/main/arc-agi_concept-challenges.json
    curl -L -o /tmp/cs.json https://huggingface.co/datasets/imone/conceptarc-converted/resolve/main/arc-agi_concept-solutions.json
    curl -L -o /tmp/tr.parquet https://huggingface.co/datasets/lordspline/arc-agi/resolve/main/data/training-00000-of-00001.parquet
    python3 bin/arc-data.py /tmp/cc.json /tmp/cs.json /tmp/tr.parquet

ConceptARC (Moskvichev, Odouard and Mitchell, 2023): 160 tasks in 16 concept groups. ARC-AGI-1 public
training set (Chollet, 2019): 400 tasks. Writes content/projects/bongard/atlas/data/arc-concept.json and
arc-training.json.
"""
import json, os, sys
import pandas as pd

cc, cs, tr = sys.argv[1:4]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'content', 'projects', 'bongard', 'atlas', 'data')
g = lambda m: '/'.join(''.join(str(int(v)) for v in r) for r in m)
c, s = json.load(open(cc)), json.load(open(cs))
concept = [{'id': k, 'train': [[g(p['input']), g(p['output'])] for p in t['train']],
            'test': [[g(p['input']), g(o)] for p, o in zip(t['test'], s[k])]} for k, t in sorted(c.items())]
json.dump(concept, open(os.path.join(ROOT, 'arc-concept.json'), 'w'), separators=(',', ':'))
d = pd.read_parquet(tr)
training = [{'id': 'training %d' % (i + 1), 'train': [[g(p['input']), g(p['output'])] for p in r['train']],
             'test': [[g(p['input']), g(p['output'])] for p in r['test']]} for i, r in d.iterrows()]
json.dump(training, open(os.path.join(ROOT, 'arc-training.json'), 'w'), separators=(',', ':'))
print(len(concept), 'concept tasks,', len(training), 'training tasks')
