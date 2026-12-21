# Projects (`/o/`) and Web that was
Back to [state](../state.md). Spec: `docs/projects.md`. See also [bongard](bongard.md), [gatehouse](gatehouse.md).

- Layout: `content/projects/<short>/index.md` plus files, served at `/o/<short>/`; `lib/projects.js`, `theme/projects.css`, `_template`. Search reads `out/o/projects.json`. Project pages get Marginalia (margin notes) and Quill.
- Folders now: bagel, bongard, ideonomy, last-chance, leopard, longestnow, longnow, publicai, silk, waikiki, wcp, webthatwas, wikiusa. Stubs are `status: in preparation`. Source drafts go in `~/Work/longestnow/projects/` (exists; one folder so far, `exchange-zazzle`).
- Members gate: projects show only to Trowel-signed-in readers, noindex, soft hide (the repo is public). `site.json "projects":"public"` lifts it. Planned, not built: stage gate stub/start/C/B/A/good/featured.
- Locks: `node bin/tln.js lock <folder> --short x --password ...` seals into `locked.json`; web-folder locks serve through `theme/lock-sw.js`; the lock box was restyled and shows "Open it" or "Not yet sealed" on a hand-written `locked: site` page. Re-locks are incremental (unchanged files keep names; password and `--base` remembered); `bin/r2-upload.sh` uses `rclone sync` to remote `r2`.
- Last Chance to See: public page `content/projects/last-chance/index.md`, 712 MB sealed on Cloudflare R2, committed fc5e323, works. Its source `~/Work/last-chance/web` is read-only to Claude; edits go to SJK as a perl one-liner.
- Web that was: `/o/webthatwas/<name>/`: googlish (2003 capture) and OVPC (velociraptorz.org, 18 pages, via `ovpc/clean.py`, square logo, store links to `/exchange/`). web.archive.org is blocked in the cloud, so SJK fetches on the Mac.
- Dashboards: longnow and longestnow snapshots 2026-12-20.
- Exchange (lane D): spec and prototype in `shop/`, memory `/swag-shop.md`; Zazzle store zazzle.com/store/longestnow is wired into Curator errands (`content/curator/errands.json`).
- Pending decision: flatten project folders (T-32, awaiting SJ's go in the OVPC thread).
