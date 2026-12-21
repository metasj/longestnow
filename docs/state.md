# State of the site

The one page to open first. It says where things stand, holds the **one open-tasks checklist** that every thread shares, and tells SJK how to work with many small threads without losing the thread. For the code itself (where to look, function and test catalog) see [code-state.md](code-state.md). Sections that grow past a screen or two move out to `docs/state/<name>.md` and leave a three-line summary and a link behind.

Last touched: 2026-12-21. Keep this line honest; change it with every edit.

## Where we are

longestnow.org is live over HTTPS from `metasj/longestnow` (GitHub Pages via Actions). The engine and content live together in `~/Work/longestnow/tln`; the old blog is imported (1,333 posts at `/e/`, 54 notes at `/w/`, 851 comments). Most of the 19 to 20 Dec work is applied but **uncommitted** in that folder; pushing it in sensible commits is lane A.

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

Rules that hold everywhere: name every feature and list it in `docs/glossary.md`; be Snug (sparing white space, no one-item lines); asides go in a hover, or in prose a margin note (Marginalia); raw archive and secrets never enter the public repo; `AGENTS.md` governs what agents may edit.

## Open tasks (the one checklist)

Every thread reads this list before starting and edits it before finishing. Format: `- [ ] T-nn lane · what · size (S/M/L) · who`. Numbers are never reused. Tick with `x` and add the date; move ticked items to **Done** monthly. Lanes follow Part 4: A Ship, B Barn, C Projects, D Exchange, E Gatehouse, F Writing, G Reading, H Curator, I Agents.

- [ ] T-01 A · Commit the 19 to 20 Dec batch as separate commits (engine, projects, curator, tally, gatehouse, sidebar, sensorium, bongard, friends) · M · SJK
- [ ] T-02 A · Seams refactor: head/sidebar/pages slots in `lib/render.js`, feature registry in `bin/tln.js` · L · thread
- [ ] T-03 A · Re-run fetcher for 3 wp- posts; recover 2 posts that 404 and 9 images · S · SJK (needs Mac)
- [ ] T-04 A · Decide on `cf migrate` for `worker/tally` (see [cloudflare](state/cloudflare.md)) · S · SJK
- [ ] T-05 G · Add sensorium and other sitewide curiosities to the sidebar for now; prune once unwieldy · S · thread
- [ ] T-06 C · Bongard: add two problems by Aaron Tuor (images at the foot of his page) · S · thread
- [ ] T-07 C · Bongard: section "Bongard Solvers" linking notes.fringeling.com/BongardSolvers/ · S · thread
- [ ] T-08 C · Bongard: section "ARC problems" (ARC-AGI sequences, now two-step pairs, open to more steps); cf rybicki.io/blog/2025/04/05/on-bongard-problems.html · M · thread
- [ ] T-09 G · Word-puzzle captcha: drop the dead "Check" button; cursor becomes the "you selected a point" circle used in the visual puzzles on Enter · S · thread
- [ ] T-10 G · Tune puzzles to fit two lines of characters · S · thread
- [ ] T-11 G · Logo palette (Almanac): drift faster and continuously, noticeable over a few hours, back to start over 23 hours · S · thread
- [ ] T-12 F · Admin / original-author in-place section editing with images (Trowel) — approved, keep growing · M · thread
- [x] T-13 F · Suggested edits for everyone: yes, start there (Suggestions flow) · M · thread · 2026-12-20
- [ ] T-14 F · Wiki simultaneous multi-cursor editing — future, not now · L · parked
- [ ] T-15 B · Create `~/Work/longestnow/barn/` and publish first files · S · SJK
- [ ] T-16 C · Put project sources in `~/Work/longestnow/projects/` · S · SJK
- [x] T-17 C · SJK: run lock + R2 upload for Last Chance to See with own password (docs/projects.md); sealed, uploaded and committed 2026-12-21 (fc5e323); re-locks are incremental · M · SJK
- [ ] T-18 E · Gatehouse: set GATE_SECRET, deploy Worker, go live · S · SJK
- [ ] T-19 D · Exchange: Zazzle listing pack, resolve Serafini art licence and print-on-demand rules · M · SJK + thread
- [ ] T-20 C · Replace `/x/` store placeholder in restored OVPC pages once a shop URL exists · S · thread
- [ ] T-21 A · Merge new glossary entries from bongard, friends, sensorium into `docs/glossary.md` · S · thread
- [ ] T-22 G · Friends' feed: first run on the Mac or Actions to discover feeds · S · SJK
- [ ] T-23 A · Build `bin/code-catalog.js` (regenerates the code-state catalog) and `bin/rewrite.js` (cheap prompt rewriter, sketched in code-state.md) · M · thread (Sonnet)
- [x] T-24 F · Edit suggestions stage 1 (SJK approved 2026-12-20): Suggestions, held-comment edit, word-puzzle fixes · M · thread · 2026-12-20
- [ ] T-28 F · Margin notes for the Bongard Atlas intro and other hand-made HTML pages (a small `theme/mnote` for pages outside the frame) · S · thread
- [x] T-29 F · Quill: admin edits text in place on any project page (Atlas too) and essays/wiki by section, no puzzle; queued in the Gate queue, one Apply commits the batch (docs/gate.md) · M · thread · 2026-12-21
- [ ] T-30 F · Quill next: images by paste/drop in the section editor (rest of T-12); "copy stale edits as a task" for text a script builds · M · thread
- [x] T-25 G · Level 6 puzzles: *mirror* kind (Turnover) and *gusty* saddles; rubric 1 to 6 · S · thread · 2026-12-21
- [x] T-26 A · Unblock deploys: `.gitignore` `/data/` (Bongard data was hidden), service test makes its own folder · S · thread · 2026-12-21

### Done

- [x] T-00 2026-12-20 · This file and the checklist exist.
- [x] T-27 2026-12-21 F · Marginalia everywhere markdown is set: projects, Barn, locks; asides moved into margin notes on Glossary, Flavours, Content model, Friends' feed, two project pages, the template (glossary: Marginalia).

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

- Keep it under about 250 lines. If a section passes ~40 lines, move it to `docs/state/<name>.md`, leave a three-line summary, and add the link to the table above.
- New subproject files start with: what it is, where its files are, what is applied vs. uncommitted, what is next (task numbers), and links to its spec and glossary entries.
- Link freely between state files and to specs; the web of pages is the map.
