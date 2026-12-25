# Code state

The map of the code, so a small model (or a person in a hurry) can go from a request to the right two or three files without climbing the tree. Companion to [state.md](state.md), which says *what is open*; this says *where things are*. Written 2026-12-20 from a scan of the repo's top-level exports and test counts. The one-line purposes are inferred from names and the specs in `docs/`; correct any that are wrong when you notice.

## Architecture in one screen

Markdown files in `content/` plus `site.json` go in; a static site in `out/` comes out; a small optional service and a Cloudflare Worker handle writes.

1. **Read** (`lib/core.js`): `loadVault` reads pages (`content/blog` as posts at `/e/`, `content/garden` as notes at `/w/`), `buildResolver` and `splitAlias` turn `[[links]]` and old addresses into targets, `buildIndex` returns everything (pages, links, backlinks, comments). `excerptOf` and `clip` make snippets.
2. **Features** (`lib/features/`, one file each, found by name): each says which sidebar links, stylesheets, scripts and theme files it brings, what it loads, which pages it writes, what it puts beside them, and any `tln` command. The keys are listed at the top of `lib/features/index.js`.
3. **Write out** (`lib/render.js` `emit`, a short conductor): `lib/site.js` (what a page writer is handed), `lib/frame.js` (the frame round every page, naming no feature), `lib/pages/` (posts, home, archive, tags, wiki, changes), then each feature's pages.
4. **Theme** (`theme/`): browser-side JS and CSS, copied to `out/`. Each feature has its own `theme/<name>.js` (and often `.css`). `theme/site.js` is shared boot code.
5. **Writes**: locally `lib/service.js` (`createService`, `./run`); live through Trowel in the browser (`theme/trowel.js`) committing via the GitHub API; reader input through the Cloudflare Worker (`worker/tally/`: `tally.mjs`, `feedback.mjs`, `gate.mjs`, D1 `schema.sql`).
6. **Record**: every edit door writes the Ledger (`lib/ledger.js`, `content/ledger.jsonl`).

Never touch: `out/`, `out.next/`, `data/`, `node_modules/`, raw archive. Never read whole: `content/` (1,300+ posts), `test/sample`.

## Where to look first (task type → files)

| If the request is about… | Open first | Then | Test |
|---|---|---|---|
| Page layout, sidebar, head, footer | `lib/frame.js`, `lib/pages/` | `theme/style.css`, `theme/site.js`, `lib/site.js` | `test/core.test.js` |
| Colours, palettes, logo drift | `theme/almanac.js`, `theme/palettes.js` | `theme/style.css` (`--ln-*`, `--sx-*`) | `test/almanac.test.js`, `test/sensorium.test.js` |
| Sound, cues, frisson | `theme/sound.js`, `theme/sensorium.js` | `lib/sensorium.js` | `test/sensorium.test.js` |
| Word or visual puzzles (captcha, proof of care) | `lib/puzzles.js` (`word`, `odd`, `peak`, `saddle`, `mirror`, `cube`, `judge`) | puzzle UI inside `theme/site.js`; `bin/tln.js` | `test/puzzles.test.js` |
| Comments, moderation queue | `lib/gate.js`, `worker/tally/gate.mjs` | `theme/trowel.js`, `lib/views.js` (`queue`) | `test/gate.test.js` |
| Quill (admin in-place edits on any project page, queued) | `theme/quill.js`, `theme/suggest.js` (admin mode) | `theme/trowel.js` (`placeOf`), `lib/projects.js` (`copyFiles`) | `test/gate.test.js`, `test/projects.test.js` |
| Suggestions (reader edits), editing one's held comment | `theme/suggest.js`, `worker/tally/gate.mjs` (`suggest`, `amend`) | `theme/trowel.js` (`approveComments`, `diffOf`), `theme/site.js` (`attachPuzzle`, `shown`) | `test/gate.test.js` |
| Puzzles (pictures, word puzzle) | `lib/puzzles.js` | `theme/site.js` (`attachPuzzle`), `theme/style.css` (`.puzzle`) | `test/puzzles.test.js` |
| Admin/in-place editing, Suggestions | `theme/trowel.js`, `lib/ops.js` (`saveBody`, `applySuggestion`, `manualSections`) | `lib/service.js`, `lib/views.js` | `test/service.test.js` |
| Renames, aliases, redirects, folds | `lib/core.js` (`splitAlias`, `buildResolver`), `lib/ops.js` (`rename`) | — | `test/fold.test.js`, `test/core.test.js` |
| `/o/` project pages, Members gate | `lib/projects.js`, `theme/projects.css` | `docs/projects.md`, `site.json` | `test/projects.test.js` |
| Locks, sealed folders | `lib/lock.js`, `theme/lock.js`, `theme/lock-sw.js` | `bin/r2-upload.sh` | `test/lock.test.js` |
| Bongard Atlas | `content/projects/bongard/atlas/`, `bin/bongard-*.py`, `bin/arc-data.py` | `docs/bongard.md` | `test/bongard.test.js` |
| Search and Curator | `lib/search.js`, `theme/curator.js` | `docs/curator.md` | `test/search.test.js` |
| Visit counter, Feedback box | `lib/tally.js`, `lib/feedback.js`, `worker/tally/*.mjs`, `theme/tally.js`, `theme/feedback.js` | `docs/tally.md` | `test/tally.test.js`, `test/feedback.test.js` |
| Friends, who's who | `lib/friends.js`, `bin/friends.js`, `bin/whos-who.js`, `content/friends.json` | `.github/workflows/friends.yml` | `test/friends.test.js` |
| Barn, Site updates | `lib/barn.js`, `lib/updates.js`, `content/updates/` | `lib/features/barn.js`, `lib/features/updates.js` | none yet |
| Old-blog import and fetch | `bin/import-archive.js`, `bin/fetch-archive.js` | `content/import-map.json` | `test/fetch-archive.test.js` |
| Hosting, deploy | `.github/workflows/pages.yml`, `site.json` | `worker/tally/wrangler.toml` | none |
| New feature | `docs/glossary.md` first (name it), then `lib/<name>.js` + `theme/<name>.js` + `test/<name>.test.js` | add `lib/features/<name>.js` (no shared list to edit) | write the test first |
| Content-only edits (rename, move, copy) | the `content/` file named in the request; use `lib/ops.js` operations | — | `npm test` is enough |

Commands: `npm test` (all, `node --test test/*.test.js`), one file `node --test test/x.test.js`, `npm run build` (about 2 s), `node bin/tln.js serve`.

## Catalog

Functions are top-level declarations. Test counts are cases per file.

| File | Functions | Test (cases) |
|---|---|---|
| `lib/images.js` | widthOf sizedImages (markdown-it plugin used by core, projects, barn, lock) | images (6) |
| `lib/core.js` | toPost loadThreads loadUpdates loadVault buildResolver splitAlias makeMarkdown preprocess excerptOf clip buildIndex | core (22), clip (4), fold (5) |
| `lib/render.js` | emit: core pages, features, assets | via core |
| `lib/site.js`, `lib/frame.js`, `lib/pages/` | makeSite, the frame, the core pages | via core |
| `lib/features/` | one file per feature; `index.js` gathers slots, hooks, commands | seams |
| `lib/ops.js` | tidy find writePage log nextId create publish rename manualSections saveBody adopt checkSources itemFile addItem setItem applySuggestion diff | service (15) |
| `lib/service.js` | editRights createService | service |
| `lib/views.js` | frame newPage editPage drafts queue people account | service |
| `lib/accounts.js` | capabilities hashPassword openAccounts | service |
| `lib/ledger.js` | lineCounts entry record read | ledger (3) |
| `lib/gate.js` | cleanAnchor cleanBody cleanComment cleanSuggestion commentHeader | gate (14) |
| `lib/lock.js` | passwords keepPassword keyOf seal open render lock lockSite openSite | lock (4) |
| `lib/projects.js` | load copyFiles emit | projects (4) |
| `lib/barn.js` | walk sync load copyFiles emit | none |
| `lib/sensorium.js` | emit | sensorium (5) |
| `lib/search.js` | projectsOnDisk errandsOf build write | search (5) |
| `lib/updates.js` | placeOf commitsByDay draftDay draft | none |
| `lib/puzzles.js` | seeded shuffled odd peak saddle mirror cube spark word seal unseal sample deal judge checkPass | puzzles (10) |
| `lib/puzzle-table.js` | emit (the `/puzzles/` page; list in PUZZLES) | puzzle-table (3) |
| `lib/tally.js` | countryOf additions summary hit fileStore | tally (7) |
| `lib/feedback.js` | clean | feedback (4) |
| `theme/nym.js`, `bin/nym-words.js` | clean draw keeper start; names wordsFrom | nym (6) |
| `lib/friends.js` | parseFeed discover | friends (4) |
| `lib/anchors.js` | mark | none |
| `bin/tln.js` | publishFolder build parseArgs; core commands (barn, updates, years, lock live in `lib/features/`) | none |
| `theme/almanac.js` | OKLCH logo colours | almanac (6) |
| `bin/bongard-*.py`, `bin/arc-data.py` | Bongard data fetch and build | bongard (9) |

Gaps worth a test when next touched (T-33): barn, updates, anchors, the `bin/tln.js` commands. Counts last checked 2026-12-21 against HEAD ff649e4.

## Recurring task types (add a line each time one repeats)

Rule: the **second** time a kind of request arrives, add a line here saying how to proceed. Keep each to one line: *request shape → files → test → trap*.

- Tune a puzzle's size or look → `lib/puzzles.js` + test asserting on the generated string, no browser → trap: the Worker needs `'utf8'` on `cipher.update`.
- Change a palette or colour speed → `theme/almanac.js` or `theme/palettes.js` → `test/almanac.test.js` (preview `?almanac=<date>`) → trap: contrast must stay at or above 3:1.
- Add a link to the sidebar → a `nav` entry in the feature's own `lib/features/<name>.js`, with a free `at` number → `npm run build`, grep `out/index.html`.
- Rename or move a page → use `ops.rename`, never by hand → `test/fold.test.js` → trap: old addresses must keep working.
- New project page → copy `content/projects/_template` → build → trap: status stub hides it from the public list.
- Add a link or tab to the sidebar's right-hand edge (Comments, Find, Sensorium) → the feature's `nav` entry and `theme/style.css` → build and look; they share one right-edge rail (thumb index, T-31 done), so keep tabs alike and overlapping about 10%.
- Add a feature name → entry in `docs/glossary.md` (alphabetical) and its Index table, plus the reader copy `content/garden/Glossary.md`.

## Cheap prompt rewriter (sketch)

Goal: before a costly model sees a request, a small model (Haiku 5.5) rewrites it into the lean form from [state.md](state.md#asking-for-a-patch-a-good-request), using only this file and the checklist. It reads two documents of a few KB, never the tree.

Input: the raw request, the open-tasks section of `docs/state.md`, and this file.

Steps the small model follows:
1. Match the request to a row of "Where to look first". If none matches, answer "locate only" (below).
2. Match it to a task number in the checklist; if none, propose a new `T-nn` line.
3. Fill the template, naming at most four files and one test.
4. Flag costly shapes and refuse to pass them on: "whole site", "all pages", "everything", "the repo", attached tarballs, requests with no named behaviour to test.
5. Add one line on which model should run it (Haiku for content, Sonnet for patch plus test, Opus for design).

Output template:
```
Task: T-nn <one line>
Files (edit): <up to 4 paths>   Read only: <up to 2 paths>   Off limits: out/, data/, content/ except <named>
Test: <file> — assert <behaviour>; run `node --test <file>`
Deliver: patch as <name>.patch in /mnt/project-files/<lane>/ ; tick T-nn; update docs/state/<x>.md
Model: <Haiku|Sonnet|Opus>
```
Locate-only template, for a request with no match: `Task: find where <thing> lives. Reply with paths and line numbers only. Do not edit. Allowed: grep over lib/ theme/ bin/ test/ only.`

Example. Raw: "the word puzzle thing is too long, fix it". Rewritten: Task T-10; Files `lib/puzzles.js`; Read `test/puzzles.test.js`; Test: assert `word()` output fits two lines; Deliver `puzzles.patch`; Model Sonnet.

Making it real (T-23): a `bin/rewrite.js` that sends the request, the open tasks and this file to Haiku 5.5 and prints the template, and a `bin/code-catalog.js` that regenerates the Catalog tables above from the source so they never drift. Both are small; neither exists yet.
