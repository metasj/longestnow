# Gatehouse, Trowel and Ledger
Back to [state](../state.md). Spec: `docs/gate.md`. Related: [cloudflare](cloudflare.md).

- Trowel: admin edits at `/trowel/`, GitHub fine-grained token (repo-only, Contents r/w), one commit per save (page plus Ledger line). Pull on the Mac before pushing afterwards.
- Ledger: `content/ledger.jsonl` (private editlog in intent, public in the repo); every edit door writes it.
- Gatehouse: comments via `/gate/*` on the Tally Worker (D1 `gate_pending`, `gate_spent`; needs `GATE_SECRET` and `nodejs_compat`). Moderation queue on `/trowel/` (keys a/x/u/e/j/k, Shift-A, Enter); one Apply is one commit. All essays and 55 wiki pages (as talk pages) are open, all held for moderation.
- Patches: `gatehouse/gatehouse.patch` and `moderation.patch` in the project folder.
- Next: T-18 (go live), T-12, T-13 (editing and Suggestions), T-14 parked.
