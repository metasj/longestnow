# Curator, Tally, Feedback and the Cloudflare Worker
Back to [state](../state.md). Specs: `docs/curator.md`, `docs/tally.md`.

- Curator: `/find/`, hotkeys `/` and Cmd-K, `lib/search.js` writes `out/search-index.json`.
- Tally Worker: https://tally.wwsjd.workers.dev, deployed by SJK 2026-12-19 (D1). Carries visit/country counts, Feedback (`POST /feedback`, table `feedback`) and Gatehouse routes.
- cf CLI: Cloudflare now prefers `cf` over wrangler. SJK installed `cf@latest` globally; `npx cf migrate --dry-run` would change only `cloudflare.config.ts` and notes that an ancestor `package.json` was left alone (T-04); note that no `cloudflare.config.ts` is in the repo, so check where it came from first. Recommended: proceed on a branch, giving `worker/tally/` its own `package.json` with `cf` as a devDependency, then redeploy and check `/feedback` and `/gate/*`. A deployed Worker keeps running until you deploy, so the dry run and migrate are low risk.
