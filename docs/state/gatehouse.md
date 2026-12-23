# Gatehouse, Trowel, Quill and Ledger
Back to [state](../state.md). Spec: `docs/gate.md` (see its Quill section). Related: [cloudflare](cloudflare.md), [puzzles-almanac](puzzles-almanac.md).

- Trowel: admin desk at `/trowel/`, GitHub fine-grained token (repo-only, Contents r/w); the desk applies a batch as **one commit** (pages plus Ledger lines). Pull on the Mac before pushing afterwards.
- Ledger: `content/ledger.jsonl` (SJK's "private editlog", but it is committed, so public); every edit door writes it (`via: quill` for Quill).
- Gatehouse: comments, suggestions and amendments via `/gate/*` on the Tally Worker (D1 `gate_pending`, `gate_spent`, `gate_suggest`; `GATE_SECRET` is set). All essays and 55 wiki pages (as talk pages) accept comments, all held. Queue keys a/x/u/e/j/k, Shift-A, Enter.
- Suggestions (stage 1, done): any reader proposes a change per section with `theme/suggest.js`; the queue shows a line diff; stale if the base text is not found once. Held edit: a reader can amend their own waiting comment.
- Quill (done 2026-12-21): admin double-clicks text on any project page or essay section, edits in place, edits queue as suggestions with the Trowel key (no puzzle); Apply searches the folder's md, html and js (never `data/`) for the old text exactly once. Text built by scripts stays stale, so T-30 adds "copy stale edits as a task".
- Nyms (done 2026-12-23): name fields may be left empty; the visit's nym signs instead (`theme/nym.js`, glossary "Nyms"). The Worker still only sees a name.
- Gotchas: puzzles' `cipher.update` needs `'utf8'` in workerd; after any change to `gate.mjs`, `lib/gate.js` or `lib/puzzles.js`, SJK must redeploy the Worker and re-run `schema.sql` if tables changed.
- Next: T-30 images in the section editor (finishes T-12); T-14 multi-cursor wiki is parked.
