# State of the site

The one page to open first. It says where things stand, holds the **one open-tasks checklist** that every thread shares, and tells SJK how to work with many small threads without losing the thread. For the code itself (where to look, function and test catalog) see [code-state.md](code-state.md). Sections that grow past a screen or two move out to `docs/state/<name>.md` and leave a three-line summary and a link behind.

Last touched: 2026-12-23 (T-45 to T-47 and T-50 done; T-52 to T-54 done). Keep this line honest; change it with every edit.

## Where we are

Relaunch clock: 2026-12-21 was Day 0; the days before (18 to 20 Dec) were testing. Today is Day 2 (2026-12-23); Day 1 items are T-36 to T-44 below.

longestnow.org is live over HTTPS from `metasj/longestnow` (GitHub Pages via Actions, deploys green since T-26). Everything built on 19 to 21 Dec is committed on `main` (HEAD ff649e4 as of this writing); the tree was clean when checked. The engine and content live together in `~/Work/longestnow/tln`; the old blog is imported (1,333 posts at `/e/`, 54 notes at `/w/`, 851 comments). Every essay and wiki page is open for comments and suggestions, all held for moderation; Quill lets SJ edit text in place anywhere and Apply the batch as one commit.

**Deploy rule:** run `npm test` on a clean clone before pushing; Actions runs the same and a red test blocks the deploy. **Worker rule:** changes to `worker/tally/*.mjs`, `lib/gate.js` or `lib/puzzles.js` reach readers only after SJK redeploys the Worker (`lib/puzzles.js` is imported by it).

## Tomorrow (2026-12-22), in the order I'd take it

1. T-30 Quill images, which also finishes T-12.
2. T-02 Seams, now that the sidebar tabs have landed.
3. T-21 glossary merge and T-33 tests, both small and good for a cheap model.
4. SJK only: T-03 fetcher re-run on the Mac, T-22 first Friends' feed run, T-04 `cf` decision, T-32 flatten-folders answer, T-19 licence call.
5. Watch for: Worker redeploy after any `gate.mjs` edit; the owner is shown on the site as "SJ".

| Part | One line | Detail |
|---|---|---|
| Engine and launch | Build, import, hosting, push steps | [engine](state/engine.md) |
| Projects (`/o/`) | Portfolio pages, Members gate, locks, Web that was | [projects](state/projects.md) |
| Bongard Atlas | `/o/bongard/`, OEBP data, Forge, Frontiers | [bongard](state/bongard.md) |
| Gatehouse and Trowel | Comments, moderation, admin editing, Ledger | [gatehouse](state/gatehouse.md) |
| Sidebar and Barn | Dials, Site updates, folds, Barn folder, Glossary | [sidebar-barn](state/sidebar-barn.md) |
| Sensorium | `/exp/` workboard, Palettes, Sound, Cues | [sensorium](state/sensorium.md) |
| Curator, Tally, Feedback | Search, counter, feedback box (Cloudflare Worker) | [cloudflare](state/cloudflare.md) |
| Friends | Who's who, Friends of the site, Friends' feed | [friends](state/friends.md) |
| Code map | Architecture, function and test catalog, where to look first | [code-state](code-state.md) |
| Puzzles and Almanac | Word and visual puzzles, logo colours | [puzzles-almanac](state/puzzles-almanac.md) |

Rules that hold everywhere: in marks and manuals say manual and agentic (or automated), never "human" and "non-human", and leave the word alone in existing posts and writings (SJ, 2026-12-23; `AGENTS.md`, How to write here); name every feature and list it in `docs/glossary.md`; be Snug (sparing white space, no one-item lines); asides go in a hover, or in prose a margin note (Marginalia); raw archive and secrets never enter the public repo; `AGENTS.md` governs what agents may edit.

**Weekly cruft review** (SJK, 2026-12-21): once a week, a thread weighs every page type (bytes sent, requests, scripts that block the first paint, CSS and JS that most pages never use) and refactors toward the lightest site that still meets the main design rules: Snug, settings applied before first paint, features loaded only where used, reusable parts shared rather than copied. It lists what it cut and what it kept and why, and adds a line under **Done**. Good for a mid-sized model with this file and `code-state.md` as its brief, asking for patches against named files with tests.

## Open tasks (the one checklist)

Every thread reads this list before starting and edits it before finishing. Format: `- [ ] T-nn lane · what · size (S/M/L) · who`. Numbers are never reused. Tick with `x` and add the date; move ticked items to **Done** monthly. Lanes follow Part 4: A Ship, B Barn, C Projects, D Exchange, E Gatehouse, F Writing, G Reading, H Curator, I Agents.

### Open

- [ ] T-02 A · Seams refactor: head/sidebar/pages slots in `lib/render.js`, feature registry in `bin/tln.js`; the sidebar is now where collisions bite most · L · thread (Opus)
- [ ] T-03 A · Re-run fetcher for 3 wp- posts; recover 2 posts that 404 and 9 images · S · SJK (needs Mac)
- [ ] T-04 A · Decide on `cf migrate` for `worker/tally` (see [cloudflare](state/cloudflare.md)); the dry run found a `cloudflare.config.ts` that is not in the repo, so check where it lives first · S · SJK
- [ ] T-12 F · Admin editing with images: finish what Quill started (images by paste or drop), same as T-30 · M · thread
- [ ] T-14 F · Wiki simultaneous multi-cursor editing, future, not now · L · parked
- [ ] T-19 D · Exchange: Serafini art licence and print-on-demand content rules still open; Zazzle store zazzle.com/store/longestnow is wired into Curator errands · M · SJK + thread
- [ ] T-21 A · Merge the Bongard, friends and sensorium glossary entries into `docs/glossary.md` and the reader Glossary; `bin/merge-glossary.py` exists, check what is still missing (Atlas, Forge) · S · thread (Haiku)
- [ ] T-22 G · Friends' feed: first run on the Mac or Actions to discover feeds · S · SJK
- [ ] T-23 A · Build `bin/code-catalog.js` (regenerates the code-state catalog) and `bin/rewrite.js` (cheap prompt rewriter, sketched in code-state.md) · M · thread (Sonnet)
- [ ] T-28 F · Margin notes for the Bongard Atlas intro and other hand-made HTML pages (a small `theme/mnote` for pages outside the frame) · S · thread
- [ ] T-30 F · Quill next: images by paste/drop in the section editor; "copy stale edits as a task" for text a script builds · M · thread
- [ ] T-32 C · Proposal: flatten project folders (awaiting SJ's go in the OVPC thread; do not start before then) · M · SJK decides
- [ ] T-33 A · Tests for the untested: `lib/barn.js`, `lib/updates.js`, `lib/anchors.js`, `bin/tln.js` commands · S · thread (Sonnet)
- [ ] T-34 A · Weekly cruft review: page weight, load order, unused CSS/JS, shared parts (first one: compare page sizes before and after the 2026-12-21 Sensorium loading change) · S · thread, weekly
- [ ] T-37 G · Bug: in Markdown-first mode, a riddle's ¶2 link opens `index.md#p2` with no paragraph marker or riddle; with Markdown first off it finds the passage and keeps the riddle. Want: jumps within a page stay on that page, and each paragraph in the Markdown twins gets a linked ¶ beside it. Repro: https://longestnow.org/e/inviting-readers-to-mercilessly-edit-wikipedia/ · M · thread (Sonnet) · Day 1 (SJK 2026-12-22)
- [ ] T-38 G · Copy passage: a button giving another reader the link, a few exact words and the last change date · S · thread · Day 1 (SJK 2026-12-22)
- [ ] T-40 H · Search: page to the next 40 results after the first 40 · S · thread · Day 1 (SJK 2026-12-22)
- [ ] T-41 H · Search: cheap static support for quoted phrases ("how now" matches pages containing that exact substring, not both words anywhere); likely a phrase index or a second pass over `out/search-text.json` · M · thread (Opus to propose first) · Day 1 (SJK 2026-12-22)
- [ ] T-42 G · Sound: add an audio instance of the 19-beat concept to descriptions such as `/w/rolling-soughameter/#p2`, as `/exp/sound/score.md` describes sound in words; reverse direction, sound for the words · M · thread · Day 1 (SJK 2026-12-22)
- [ ] T-43 F · Markdown headers carry the LLM edit permission (`llm: open` or `closed`) the way the HTML pages say it, so readers of either format can respect it; check `AGENTS.md` and the twin writer · S · thread (Haiku or Sonnet) · Day 1 (SJK 2026-12-22)
- [ ] T-44 G · A tiny visible link from each HTML page to its `.md` twin, in one standard place · S · thread · Day 1 (SJK 2026-12-22)

### Done

- [x] T-51 E 2026-12-23 (Day 2) · Nyms: every visit is dealt a pattern-and-creature name that signs comments, suggestions and feedback, with a tally to ten that a chosen name carries on (`theme/nym.js`, `bin/nym-words.js`). Uncommitted; needs no Worker deploy.
- [x] T-50 I 2026-12-23 (Day 2) · The hand-kept mark is `{manual}` (was `{human}`): `lib/core.js`, `lib/ops.js` (`manualSections`), twins, Trowel hint, `AGENTS.md`, README and the wiki manuals. The old mark no longer closes a section, and a test in `test/core.test.js` fails if a heading still carries it. Uncommitted.
- [x] T-45 G 2026-12-22 (Day 1) · Sidebar links wrap on a phone (`#sidebar ul` in `theme/style.css`), so pages keep to the window. Uncommitted.
- [x] T-47 G 2026-12-22 (Day 1) · Wander together: a first pass was built and tried, then set aside by SJ the same evening as too complicated. Never committed or deployed; parked in `tln-original/_transfer/wander-together/` (`git apply wander-together.patch` in tln brings it back). T-48 (its Worker redeploy) and T-49 (a daily draw) went with it.
- [x] T-46 G 2026-12-22 (Day 1) · Puzzle table at `/puzzles/`: the Longest Meow embedded, its logo in the sidebar (Cat flap); on the big board since the same evening. Uncommitted.
- [x] T-39 G 2026-12-23 · Read on: posts fold at `<!--more-->`; 55 old WordPress cuts restored; Communication and Memory (`/w/c-and-m/`) gathered into `/e/communicating-through-a-sieve/`, ¶ links carried along by redirects. Uncommitted.
- [x] T-36 G 2026-12-22 (Day 1) · Sized images: `{size=medium}`, `40%` or `320` on any picture (`lib/images.js`), the column cap, and the page `/w/ln-markdown/` with the other dialects compared. Twins now leave code spans as written. Uncommitted. SJ chose: `size` stays, and Pandoc's `{width=50%}` works too.
- [x] T-00 2026-12-20 This file and the checklist exist.
- [x] T-01 2026-12-21 A · The 19 to 20 Dec batch is committed and pushed (HEAD ff649e4; deploy fixed by T-26).
- [x] T-05 G · Sensorium is in the sidebar (`lib/render.js`, line near 140); prune later, as SJK said.
- [x] T-06, T-07, T-08 C · Bongard: Tuor's two problems (`content/projects/bongard/extra/`), Solvers links, ARC problems (`atlas/arc.js`, `bin/arc-data.py`).
- [x] T-09, T-10 G · Word puzzle: no Check button, Enter drops the circle, two lines.
- [x] T-11 G · Logo hue is the Day wheel, one turn every 23 hours (`theme/almanac.js`).
- [x] T-13, T-24 F 2026-12-20 · Suggestions for everyone, held-comment edit (stage 1).
- [x] T-15 B · The Barn folder exists on the Mac (`~/Work/longestnow/barn/`, first files in `content/barn/`).
- [x] T-16 C · `~/Work/longestnow/projects/` exists; its source files arrive as projects are worked.
- [x] T-17 C 2026-12-21 · Last Chance to See sealed, uploaded to R2, committed fc5e323; re-locks incremental.
- [x] T-18 E · GATE_SECRET set, `/gate/*` answers; Suggestions and Quill need a Worker redeploy after each change to `gate.mjs`.
- [x] T-20 C · OVPC store links point at `/exchange/`.
- [x] T-25 G 2026-12-21 · Level 6 puzzles: *mirror* (Turnover) and *gusty* saddles; rubric 1 to 6.
- [x] T-26 A 2026-12-21 · Deploys unblocked (`/data/` ignore, service test makes its own folder).
- [x] T-27 F 2026-12-21 · Marginalia everywhere markdown is set.
- [x] T-31 G 2026-12-21 · Thumb-index sidebar: Find and Comments share one rail on the right edge, tabs alike and overlapping (SJK confirmed).
- [x] T-29 F 2026-12-21 · Quill: admin in-place edits on any page, queued, one Apply commits the batch.
- [x] T-35 G 2026-12-21 · Year lines under each archive year (`content/years.json`), Quiet years 2025 and 2024 with their GIFs, and three more patterns (roots, cracks, stars) with papers of their own (peat, clay, dusk). Uncommitted.
- [x] T-52 C 2026-12-23 · Projects: subtitle "Art, engineering, and concepts"; Longest Now dashboard merged into the Long Now dashboard (Memory of Mankind, Onkalo, Arctic World Archive, Internet Archive added; `longestnow` left as a draft); Bongard, Last Chance, bagel slicer, Long Now first; bagel page written with the Ou shell pictures; thumbnails for every project (`thumb.svg` drawn, `.pthumb` class so the thumb-index rail no longer squeezes them). Uncommitted.
- [x] T-53 C 2026-12-23 · Projects: `content/projects/longestnow` removed by SJK; the Long Now thumbnail is now a local `thumb.jpg` (the Clock face, from SJ).
- [x] T-54 C 2026-12-23 · Projects: SJ's taglines for Bongard, bagel, Long Now, Ideonomy, Web that was; *Exchange* listed 5th, its prototype served as its unfinished landing page at `/exchange/` (a folder with its own `index.html` keeps it: *Own page*); Wiki USA thumbnail is the 50-star flag with a W of angular U, S, A; Bongard Atlas header (LN square home, name to the landing page) and new thumb, from the Bongard thread; writing lessons in `docs/skills.md`. Uncommitted.

## How SJK works with many small threads

The idea: **threads are cheap and disposable; this page is the memory.** A thread does one small thing, then writes down what it did here.

1. **Start a thread by task number.** Say "T-09 and T-10" or paste the line. The thread reads `docs/state.md` plus at most the one subproject file named in its lane, and nothing else until it must.
2. **One thread, one lane, a few tasks.** Mixed asks split: unrelated items get their own thread (the coordinator will offer).
3. **Finish = three edits.** The thread ticks its items (with the date), adds new tasks it discovered as new `T-nn` lines, and updates the matching `docs/state/<name>.md` (what changed, which files, what is next). It then posts a two-line result with patch or PR.
4. **Where to look.** For "what is open": the checklist. For "what is X like now": its subproject file. For "why": the glossary entry and `docs/<feature>.md` spec. For history: git log and the Ledger.
5. **Interrupting.** Reply in a thread to redirect it; message the project chat to start a new one. If two threads touch the same file, the later one rebases on the earlier one's patch; say so in the task line (`after T-02`).
6. **Defaults for who does what.** Names, renames, content moves, copy edits and checklist upkeep go to a small model (Haiku 5.5). Patches against named files with tests go to Sonnet 5.5. Design choices, the Seams refactor and anything spanning three or more files in `lib/` get Opus 5.5, or a Sonnet thread that stops and asks. Anything irreversible (push, DNS, deploys, deleting) waits for SJK.
7. **Don't nag.** SJK answers late and goes back through old specs. A thread leaves a decision card or a note in its state file and moves on.

### Asking for a patch: a good request

> **T-10** Make the word puzzles fit two lines of characters. Patch `lib/puzzles.js` and `theme/puzzles.css` only. Add or extend `test/puzzles.test.js` so a generated puzzle is at most two lines of 40 characters (assert on the rendered string, no browser). Run `node --test test/puzzles.test.js` and show the result. Don't touch `lib/render.js`. Return `puzzles.patch` (git diff format) in `/mnt/project-files/puzzles/`, plus one line for `docs/state/puzzles-almanac.md`.

Why it works: it names the files, names the test and the command, says what is off limits, and fixes the output format and place. The thread reads four files and finishes.

### The same request gone wrong

> Puzzles are too long. Look through the whole site and tidy them up, and run everything to check nothing broke.

Why it fails: no file names, so the thread lists and reads the whole tree (1,300+ posts, `out/`, `node_modules/`); no test, so "tidy" has no finish line; "run everything" means a full build and every suite. Other tell-tales: "see the repo", "read the dump", attaching `longestnow-repo.tgz`, or "check all pages". The fix is always the same: name the files, name the test, name the output.

If the files are not known, ask first for a *locating* pass with a fixed output: "Find which files render the word puzzle; reply with paths and line numbers only, no edits." That costs a few greps, not a tree.

## Conventions for this file

- **Day numbering (SJK, 2026-12-22):** 2026-12-21 is **Day 0 of the relaunch**; 2026-12-22 is Day 1, and so on. Earlier days (2026-12-18 to 12-20) were testing. Use "Day N" in logs, notes and Site updates, with the date beside it the first time.

- Keep it under about 250 lines. If a section passes ~40 lines, move it to `docs/state/<name>.md`, leave a three-line summary, and add the link to the table above.
- New subproject files start with: what it is, where its files are, what is applied vs. uncommitted, what is next (task numbers), and links to its spec and glossary entries.
- Link freely between state files and to specs; the web of pages is the map.
