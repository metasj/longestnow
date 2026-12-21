# Bongard Atlas (/o/bongard/)

A project page (`content/projects/bongard/index.md`) with the Atlas as its demo, a page of its own at
`/o/bongard/atlas/` (an `index.html` in a project subfolder is served as it is, without the site frame).

## Files

- `atlas/index.html`, `atlas.css`: the page, in the house style, light and dark.
- `atlas/atlas-core.js`: the reckoning, shared by the browser and `test/bongard.test.js`: Families, Kinship,
  Concept graph, Clusters, Umbrella, Tag well, Placement, Leak check, Frontiers.
- `atlas/atlas.js`: the rooms Explore, Sky, Clusters, Umbrellas, Frontiers, and the problem sheet (Stranger trial).
- `atlas/arc.js`: the ARC room (ConceptARC by group, ARC-AGI-1 training, Before and after, Longer sequences).
- `atlas/forge.js`: the Forge and its Worlds (line art 12, animation 4, notation 4, sound 4), Friend's link.
- `atlas/data/problems.json` (550 KB) and `atlas/img/sheet-<k>.png` (12 sheets of 64 problems, 3.8 MB): written by
  `bin/bongard-data.py` from the OEBP's CC BY mirror on Hugging Face (instructions at the top of the script).

## Data

Two sources, both The On-Line Encyclopedia of Bongard Problems (CC BY 4.0):
1. The Hugging Face mirror (606 problems with panels, July 2026).
2. `bin/bongard-fetch.py <parquet> <cache>`: everything else from oebp.org, two requests a second, resumable
   (the first run, 20 Dec 2026, took about 75 minutes; some keyword pages take 20 s to render). It also reads
   concepts.php: 291 concepts, 49 aliases ("See ..."), 242 concept pages.

`bin/bongard-data.py <parquet> --extra <cache>` merges them: 1,202 entries, highest BP1297, of which 850 are
problems (762 with panels, at most 12 a side) and 352 are the encyclopedia's concept and keyword pages
(`kind: concept|keyword`, `about`, `members`: the problems on their left). Pages stay out of Explore (behind
the "concept pages" toggle), Kinship, Clusters and Frontiers; a page's sheet shows its members, and
"hold them all" turns one into an umbrella. Placeholders ("Allocated for user", 404s) are dropped. Each entry
keeps: left and right rule (split at the first top-level "vs."), author, year (mirror only), concepts,
keywords, cross-references, notes (600 characters), panel counts, sheet and row.

## Kinship and clusters

Each problem is a weighted bag: concepts (twice), their families, stemmed words of the rule, and telling
keywords (process keywords such as traditional, finished, left-narrow are left out). TF-IDF, cosine.
Clusters are average-link agglomeration, computed in the browser (about 0.2 s for 850).

## Leak check

Per panel: ink, pieces, holes, extent, width/height, across, down, edge per ink (pixel worlds and the
encyclopedia's own panels, frame trimmed); length, mean pitch, loudness, events (sound). For each measure,
the best single threshold; "clean" when it misplaces none of the twelve.

## Kept in the browser

localStorage keys `atlas-held`, `atlas-umbrellas`, `atlas-draft`, `atlas-drafts`, `atlas-puzzle`.
Export as JSON. Submitting drafts and umbrellas waits for reader accounts and review (Gatehouse).

## ARC room

`bin/arc-data.py` writes `data/arc-concept.json` (ConceptARC, 160 tasks, 214 KB; from the Hugging Face
conversion imone/conceptarc-converted) and `data/arc-training.json` (ARC-AGI-1 public training, 400 tasks,
503 KB; from lordspline/arc-agi, which carries no task ids, so tasks are numbered 1 to 400). Grids are rows of
digits joined by '/'. ConceptARC groups map to OEBP concepts in `GROUPS` in arc.js. Grid measures for the
Leak check: width, height, coloured cells, share coloured, colours, objects, mirror symmetry.

## Solvers room

A fixed list in atlas.js (`SOLVERS`, `READING`), after notes.fringeling.com/BongardSolvers.

## Beyond the encyclopedia

`content/projects/bongard/extra/extra.json`: problems from elsewhere, each with its source page, original image,
crop boxes and a pre-cut strip of 98-pixel panels (left six, then right six); ids from 900001, shown by
`label`. `unstated: true` when the author gives no rule. bongard-data.py folds them in on every run. First two:
Aaron Tuor's (uploaded by SJK, 20 Dec 2026).
