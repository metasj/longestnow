# Projects (`/o/`) and Web that was
Back to [state](../state.md). Spec: `docs/projects.md`. See also [bongard](bongard.md).

- Layout: `content/projects/<short>/index.md` plus files, served at `/o/<short>/`; `lib/projects.js`, `theme/projects.css`, `_template`. Search reads `out/o/projects.json`.
- Stubs (status: in preparation): bagel, leopard, publicai, wcp, waikiki, wikiusa, ideonomy, silk. Sources go in `~/Work/longestnow/projects/` (T-16).
- Members gate: projects show only to Trowel-signed-in readers, noindex, soft hide only (repo is public). `site.json "projects":"public"` lifts it. Planned stage gate: stub/start/C/B/A/good/featured.
- Locks: `node bin/tln.js lock <folder> --short x --password ...` seals into `locked.json`; web-folder locks use `theme/lock-sw.js`. Last Chance to See (712 MB) goes to Cloudflare R2 (T-17). Its public page `content/projects/last-chance/index.md` (context, background, since then, footnotes, related) was written 2026-12-21 and shows "Not yet sealed" until SJK runs the lock; `tln lock` keeps a hand-written public page (`locked: site`).
- Web that was: `/o/webthatwas/<name>/`. googlish (2003 capture) and OVPC (velociraptorz.org, 18 pages, cleaned by `ovpc/clean.py`) done. Store links point at `/x/` until a shop exists (T-20). web.archive.org is blocked in the cloud; SJK fetches on the Mac.
- Dashboards: longnow and longestnow snapshots 2026-12-20.
- Exchange (lane D): see `/swag-shop.md` in memory and the prototype in `shop/`; T-19.
