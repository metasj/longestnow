# Engine and launch
Back to [state](../state.md). Code map: [code-state](../code-state.md).

- Repo: `~/Work/longestnow/tln` (branch main); GitHub `metasj/longestnow` (public; the raw archive stays out). Live at longestnow.org over HTTPS; Pages via `.github/workflows/pages.yml` (Node 24 actions; runs `npm test` first). Registrar Namecheap.
- State on 2026-12-21: all work committed and pushed; deploys green after T-26 (the unanchored `.gitignore` `data/` had hidden the Bongard data, and one service test wrote into a folder git no longer had).
- Import: `bin/import-archive.js` gave 1,333 posts (`/e/`, numbered from 2001), 54 notes (`/w/`, from 4001), 851 comments, 69 pingbacks, 140 media. Old addresses answer at `/sj/<path>` and `/<path>`; numbers fixed in `content/import-map.json`.
- Missing: 3 wp- posts (fetcher fixed, re-run), 2 posts 404, 9 images (T-03).
- Working from the cloud or VM: build on the Mac or in the cloud container (a full build takes about 2 s); the device mount blocks `rm`, so hand SJK a one-line command (perl or sed) for Mac file steps rather than asking to connect a browser.
- Lesson: test on a clean clone before pushing.
- Seams (T-02, Day 4): a new feature is one file in `lib/features/`; core pages in `lib/pages/`. Next: T-33 tests for untested modules.
- Read on (T-39, 2026-12-23): `<!--more-->` folds the rest of a post. A full re-import with `bin/import-archive.js` would drop the 55 cuts and bring `/w/c-and-m/` back as a note, as it would undo any hand edit; import only the missing posts. Moved files are in `tln-original/_transfer/_to_delete/read-on/`. Redirect pages now carry the reader's `#hash` when they have none of their own.
