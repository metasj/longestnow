# Engine and launch
Back to [state](../state.md).

- Repo: `~/Work/longestnow/tln` (branch main, first commit 60f6fbf); GitHub `metasj/longestnow` (public; keep raw archive out). Live at longestnow.org over HTTPS; Pages via `.github/workflows/pages.yml`; registrar Namecheap.
- Import: `bin/import-archive.js` gave 1,333 posts (`/e/`, numbered from 2001), 54 notes (`/w/`, from 4001), 851 comments, 69 pingbacks, 140 media. Old addresses answer at `/sj/<path>` and `/<path>`. Numbers fixed in `content/import-map.json`.
- Missing: 3 wp- posts (fetcher fixed, re-run), 2 posts 404, 9 images (T-03).
- Build check: a full build takes about 2 s; the device VM is too slow, build on the Mac or in the cloud container.
- Pending SJK: push fixes (images .gitignore, decoded slug redirects, Node 24 actions), tick Enforce HTTPS.
- Next: T-01, T-02 (Seams). Seams = head/sidebar/pages slots plus a feature registry so features stop colliding in `lib/render.js` and `bin/tln.js`.
