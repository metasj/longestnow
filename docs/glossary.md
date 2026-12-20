# Glossary of named features

Every feature and function we design for The Longest Now gets a short name, so we can refer to it
in conversation, in commits and in code. One entry per name, alphabetical. Parts of a feature are
listed under it and get their own line in the index at the bottom.

Each entry: **what it is** in a sentence or two, **where** it lives (address on the site, files in
this repository), its **parts** if it has named ones, and its **status** (live, built but not yet
pushed, planned). Add a dated line under **History** when the entry changes in a way worth noting.

---

## Almanac

The logo's three colours, read off the clock. Every moment has one reading, the same for every
visitor (it runs on UTC), so the logo drifts slowly and together everywhere: about a degree of hue a
day round the year, a small sway within each day, and a little more or less colour with the moon.
Colour 1 is the **LN**, colour 2 the box around it, colour 3 **The Longest Now**.

- **Where:** `theme/almanac.js` (the function, shared by the build and the browser), the
  `<style id="almanac">` the build writes into each page head, the `--ln-*` properties in
  `theme/style.css`; tests in `test/almanac.test.js`.
- **Colour space:** OKLCH, where equal steps look equal, so a change of hue never changes how
  light or heavy the logo looks. One lightness for light pages (0.52) and one for dark (0.78); every
  colour keeps at least 4.5:1 contrast against its page.
- **Parts:**
  - *Year wheel*: the first hue. One full turn a year, blue at the December solstice, green at the
    March equinox, gold in June, rose in September. Includes the *Day sway* (±12°, peaking at noon UTC).
  - *Moon breath*: chroma, the amount of colour: 0.085 ± 0.025, fullest at the full moon.
  - *Fork*: the split complement. Colours 2 and 3 sit 150° either side of colour 1, flanking its
    true complement.
  - *Gamut guard*: a colour a screen cannot show gives up chroma, never hue or lightness, until it fits.
- **Tweaking:** every knob is in `SETTINGS` at the top of `theme/almanac.js` (winter hue, sway,
  chroma, moon swing, fork angle, lightness). Preview any moment with `?almanac=2027-06-21` on a
  page's address, or `Almanac.paint('2027-06-21T12:00Z')` in the console. Hovering the logo shows
  the current reading.
- **Status:** built 2026-12-19, not yet pushed.

## Calendar

The archive's list of years and months, each with its count of posts, one line apiece, with no rules
or extra space between months. In the side column of a year or month page only that year is open,
so the list fits without scrolling; a click opens any other year. On `/archive/` every year is open,
set in columns. Every third year, and every third month under a year, has the faintest wash behind
it (*Calendar band*), to break up the long list.

- **Where:** `calendar()` in `lib/render.js`; styles under `.calendar` in `theme/style.css`.
- **Status:** built 2026-12-20, not yet pushed.

## Captcha puzzles

The small pictures a commenter answers with one click instead of a captcha: sparkline-shaped strips
with one right place to click. The answer travels sealed inside the puzzle, so the service stores
nothing; a correct click earns a short-lived pass that buys one comment, and three wrong clicks void
a puzzle.

- **Where:** `lib/puzzles.js` (kinds, sealing, judging), dealt by `lib/service.js`; tests in
  `test/puzzles.test.js`.
- **Kinds:** *odd* (one shape faces the other way), *peak* (a summit among contours), *saddle* (a
  saddle in a flow field), *cube* (a named colour), *spark* (the peak of a noisy sparkline), and
  *word*, a typed answer for readers who cannot see the pictures (patterns *byPosition*,
  *byLetter*, alphabetical).
- **Difficulty rubric:** every puzzle reports a level from 1 (a glance) to 5 (a real look), shown
  after its question as "(3)". 1: named outright or different at a glance; 2: one comparison;
  3: the picture must be read; 4: a pattern must be inferred; 5: inference plus a small target or
  low contrast. Per-kind rules are in `RUBRIC` in `lib/puzzles.js`.
- **Status:** live.

## Clip

How a snippet of text is shortened: cut at about the length wanted, always on a word break. A word
the cut falls inside is finished, unless it is longer than 15 characters, in which case it is
dropped. An ellipsis marks the cut. Used for backlink excerpts (about 220 characters) and link
popups (about 280).

- **Where:** `clip()` in `lib/core.js`, used by `excerptOf` there and the Backlinks box in
  `lib/render.js`. Fragment cache bumped (`FRAGMENT_VERSION`) so old cuts are rebuilt.
- **Status:** built 2026-12-20, not yet pushed.

## Curator

The site's host, one key away on every page (`/` or Cmd-K): part reference librarian, part guide.
Its first part, the **Finder**, searches every post, note, project and page; later parts (welcome,
Ask, Annotate, Progress, Errands, Context protocol) are planned in its spec.

- **Where:** `theme/curator.js`, `theme/curator.css`, `lib/search.js` (writes
  `out/search-index.json` and `out/search-text.json`), the page `/find/`; tests in
  `test/search.test.js`. Spec: `docs/curator.md`.
- **Parts:** *Finder* (search panel, shipped); the rest as in the spec.
- **Status:** Finder built 2026-12-19, not yet pushed.

## Exchange (/x/)

The swag shop, renamed an exchange because it also takes gift, offer and borrow requests. Proposed
at `/x/`, with `/shop/` as an alias. Items are `content/shop/*.md`; requests go through the comment
moderation queue. No checkout of its own in the first version: items link out to existing stores
or are requested as gifts.

- **Where (planned):** `lib/shop.js`, `theme/shop.js`. Spec:
  https://claude.ai/artifact/XKT5NqpLXtzWfhJfY3ZaNA ; prototype:
  https://claude.ai/artifact/4hiJkViMfRHvsvm1zLacxZ
- **Status:** designed and prototyped; not wired in. Waiting on the item list, stores, gift rules
  and the choice of address.

## Feedback

"Feedback welcome!" at the foot of the sidebar opens a small box over the page, without leaving it.
A reader writes a note and sends it. Each note keeps the page's address, the time, and the name the
reader gave when commenting in the same browsing session, if any (sessionStorage, this tab only).
No address, cookie or browser string is kept.

- **Where:** `theme/feedback.js` (the box), `lib/feedback.js` (checks a note). On the live site notes go
  to the Tally Worker, `POST /feedback` (`worker/tally/feedback.mjs`), into the D1 table `feedback`;
  read them with `npx wrangler d1 execute tally --remote --command "SELECT * FROM feedback ORDER BY t DESC"`.
  With the local service they go to `data/feedback.jsonl`. Tests in `test/feedback.test.js`.
- **Status:** built 2026-12-20, not yet pushed. Needs the new table and a Worker deploy.

## Gatehouse

Readers' comments on the live, static site. GitHub Pages cannot take a comment, so the Gatehouse
routes on the Tally Worker do: the reader solves a puzzle, sends the comment, and it waits in D1. The
admin reads the queue on the Trowel desk, edits if need be, and approves; the Trowel commits the
comment as a file under `content/comments/`, with a Ledger line, and the next build bakes it into the
page. Nothing a stranger sends is public before that, and no reader's address is read or kept.

- **Where:** `lib/gate.js` (rules shared with the local service), `worker/tally/gate.mjs` (the
  routes), the `gate_pending` and `gate_spent` tables in `worker/tally/schema.sql`, the comment form
  in `theme/site.js`, the queue in `theme/trowel.js`; `"gate"` in `site.json`. Tests in
  `test/gate.test.js`. Spec and deploy steps: `docs/gate.md`.
- **Parts:**
  - *Gate pass*: the one-use pass a solved puzzle earns; a comment must carry one.
  - *Gate queue*: comments waiting, and Feedback notes, on `/trowel/` for anyone whose GitHub key can
    push to the repository. Moderated down the list with one key each (`a`, `x`, `e`), then one Apply
    makes one commit for the whole batch.
  - *Gate caps*: at most 200 comments waiting, 20 on any one page; past that the form says to try later.
- **Status:** built 2026-12-20, not yet deployed (needs `GATE_SECRET` and the two new tables).

## Ledger

The changelog of page edits: one JSON line per edit, kept in `content/ledger.jsonl` and committed
with the pages, so it travels with the site. Every door that edits a page writes the same line: the
Trowel, the local service, the command line, agents, and accepted suggestions. Kept out of the
site's Recent changes for now, until those are designed (that page still reads `data/changes.jsonl`).

- **Where:** `lib/ledger.js` (write and read), called from `saveBody` and `rename` in `lib/ops.js`;
  the Trowel appends its own line in the same commit as the edit (`theme/trowel.js`). The latest
  entries are listed on `/trowel/` when signed in. Tests in `test/ledger.test.js`.
- **Parts:**
  - *Ledger line*: `t` (time), `id`, `title`, `file`, `kind` (edit, llm-edit, rename), `by`, `via`
    (trowel, local, cli, agent, suggestion), `note`, and `added` / `removed`.
  - *Line count*: lines added and removed, counted as a bag of lines; cheap, and honest enough for
    a log. Full diffs are in git.
- **Status:** built 2026-12-19, not yet pushed.

## Projects (/o/)

The showcase of single projects at `/o/`, with one landing page per project at `/o/<short>/`:
context, background, demo, paper, poster, images, related work. A project is a folder,
`content/projects/<short>/`, with `index.md` (header, then markdown); every other file in the folder
is published as it is, so a project is updated by dropping files in.

- **Where:** `lib/projects.js`, `theme/projects.css`, `content/projects/_template/`; listed for
  search in `out/o/projects.json`; tests in `test/projects.test.js`.
- **Parts:**
  - *Stage*: how far along a project is, on Wikipedia's quality ladder: stub, start, C, B, A, good,
    featured. Set in the project's header (`stage:`). Every project starts as a stub.
  - *Stage gate*: who may see a project, from its stage and the reader's standing score *s*. Stubs:
    the admin only. Start: contributors (s > 100). C, B and A: members (s > 10). Good and featured:
    everyone, and only these are listed on `/o/` for the public. Spec in `docs/projects.md`.
  - *Members gate*: projects are shown only to those signed in; others see a short note, and the
    pages are kept out of search and search engines. Hides, does not protect. `"projects": "public"`
    in `site.json` lifts it. Since 2026-12-20.
  - *Lock*: a project sealed behind a password by `tln lock` from a private folder, opened in the
    reader's browser. `lib/lock.js`, `theme/lock.js`. A web folder is sealed file by file and served
    by a service worker (`theme/lock-sw.js`); its sealed files may live on Cloudflare R2. Since 2026-12-20.
- **Status:** built 2026-12-19, not yet pushed. Eight stubs: *bagel*, *leopard*, *publicai*, *wcp*,
  *waikiki*, *wikiusa*, *ideonomy*, *silk*. *Stage* and *Stage gate* are planned, not for v1: today
  `status: draft` hides a project and anything else shows it.
- **History:** 2026-12-19, SJK set out the stages and who sees each (future theory, not v1).

## Snug

The site-wide spacing rule (SJK, 2026-12-20): use white space thoughtfully and sparingly, avoid
lines that hold a single short item, and fit things on one screen where possible. Applied to
headings, paragraphs, lists, side boxes, the archive stream, the sidebar and comments; short facts
share a line (the home page's site counts, "Edit · Permanent link" in This page). Explanations and
asides go in a hover (a title), not on the page.

- **Where:** `theme/style.css` throughout; small markup changes in `lib/render.js`.
- **Status:** built 2026-12-20, not yet pushed. New features should follow it.

## Tally

Visits to the site and the countries they come from, in The site box in the right-hand column
("6,812 visits from 74 countries", then the top flags; page views are in the hover). Counted
without cookies; the reader's address is never read or kept, only the country Cloudflare looks up
for it. Readers with Global Privacy Control or Do Not Track on are not counted, nor are robots.

- **Where:** the `.tally` part of The site box; `theme/tally.js`, `lib/tally.js`, `worker/tally/`
  (`tally.mjs`, `schema.sql`, `wrangler.toml`), `POST /api/tally` on the service; `"tally"` in
  `site.json` names the Worker. Tests in `test/tally.test.js`. Spec and deploy steps: `docs/tally.md`.
- **Parts:**
  - *Tally box*: the line and flags in The site box, filled by the page script; hidden until there is a count.
  - *Tally rule*: the one rule for what a page view adds (views, visits, country, page) and what a
    reply says, shared by both counters.
  - *Tally Worker*: a Cloudflare Worker with one D1 table, counting for the static site on GitHub Pages.
  - *Service tally*: the same counters kept by the site's own service in `data/tally.json`.
- **Status:** built 2026-12-19, not yet pushed. Tally Worker deployed 2026-12-20 at
  `https://tally.wwsjd.workers.dev/` (named in `site.json`); counting starts once the site is pushed.

## Trowel

The admin's in-browser editor on the live site. GitHub Pages serves only files, so instead of a
sign-in service the admin signs in once at `/trowel/` with a GitHub fine-grained token that can write
to the repository. Saving a page makes one commit (the page's markdown plus its Ledger line), and the
Pages build republishes the site a minute or two later. No outside service beyond GitHub.

- **Where:** `/trowel/` on the site; `theme/trowel.js`, `theme/trowel.css`; the desk page is written
  by `lib/render.js`; the repository is named in `site.json` (`repo`, `branch`).
- **Parts:**
  - *Trowel key*: the stored sign-in (token, GitHub login, repository), kept for the tab only unless
    "Remember on this device" is ticked, and sent only to api.github.com.
  - *Trowel desk*: the `/trowel/` page: sign in, open a page by address or number, edit, save, and
    the latest Ledger entries.
  - *Trowel mark*: "Edit this page" at the top of every post and note, and an "Admin" line in the
    sidebar, shown only when signed in; it also points the page's own "Edit" link at the desk.
  - *Page guard*: refuses to save if the page changed on GitHub since it was opened, and refuses
    changes to `id`, `title` or `slug` (renames go through `tln rename`, which keeps old addresses).
- **Tweaking:** token template (name, expiry, permission) is in `signIn()` in `theme/trowel.js`.
- **Status:** built 2026-12-19, not yet pushed. After a Trowel edit, `git pull` before editing on the Mac.

---

## Index of names

| Name | Kind | Entry |
|---|---|---|
| Almanac | logo colours over time | Almanac |
| byLetter, byPosition | word-puzzle patterns | Captcha puzzles |
| Calendar | archive years and months with counts | Calendar |
| Calendar band | faint wash on every third row | Calendar |
| Clip | word-break snippets | Clip |
| cube, odd, peak, saddle, spark, word | puzzle kinds | Captcha puzzles |
| Curator | site host and search | Curator |
| Day sway | part of the Year wheel | Almanac |
| Difficulty rubric | puzzle levels 1 to 5 | Captcha puzzles |
| Exchange | swag shop at /x/ | Exchange (/x/) |
| Feedback | reader notes from the sidebar | Feedback |
| Finder | the curator's search | Curator |
| Fork | split-complement colours | Almanac |
| Gamut guard | keeps colours displayable | Almanac |
| Gate caps | limits on the waiting queue | Gatehouse |
| Gate pass | one-use pass from a solved puzzle | Gatehouse |
| Gate queue | comments waiting, on the Trowel desk | Gatehouse |
| Gatehouse | comments on the static site | Gatehouse |
| Ledger | changelog of page edits | Ledger |
| Ledger line | one edit's record | Ledger |
| Line count | added/removed lines | Ledger |
| Lock | password-sealed project | Projects (/o/) |
| Members gate | projects only for the signed in | Projects (/o/) |
| Moon breath | logo chroma | Almanac |
| Page guard | conflict and rename check | Trowel |
| Projects | showcase at /o/ | Projects (/o/) |
| Service tally | the service's own counter | Tally |
| Snug | site-wide spacing rule | Snug |
| Stage | a project's development stage | Projects (/o/) |
| Stage gate | who sees a project at each stage | Projects (/o/) |
| Tally | visits and countries in the sidebar | Tally |
| Tally box | the count in The site box | Tally |
| Tally rule | what a page view adds | Tally |
| Tally Worker | counter for the static site | Tally |
| Trowel | admin's in-browser editor | Trowel |
| Trowel desk | the /trowel/ page | Trowel |
| Trowel key | stored admin sign-in | Trowel |
| Trowel mark | edit link and admin line | Trowel |
| Year wheel | logo hue over the year | Almanac |
