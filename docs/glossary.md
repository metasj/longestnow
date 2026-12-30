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
visitor (it runs on UTC), so the logo drifts together everywhere: a full, smooth turn of hue every
23 hours (about 16° an hour, so the change shows over a few hours), and a little more or less colour
with the moon.
Colour 1 is the **LN**, colour 2 the box around it, colour 3 **The Longest Now**.

- **Where:** `theme/almanac.js` (the function, shared by the build and the browser), the
  `<style id="almanac">` the build writes into each page head, the `--ln-*` properties in
  `theme/style.css`; tests in `test/almanac.test.js`.
- **Colour space:** OKLCH, where equal steps look equal, so a change of hue never changes how
  light or heavy the logo looks. One lightness for light pages (0.52) and one for dark (0.78); every
  colour keeps at least 4.5:1 contrast against its page.
- **Parts:**
  - *Day wheel*: the first hue. One full turn every 23 hours, back to where it started; since 23
    hours is not a day, a given clock time's colour slips an hour earlier each day. Repainted every minute.
  - *Year wheel*: a hue that turns once a year (blue at the December solstice, green in March, gold
    in June, rose in September), with the *Day sway* (±12°, peaking at noon UTC). The logo's hue until
    2026-12-20; kept for the season papers.
  - *Moon breath*: chroma, the amount of colour: 0.085 ± 0.025, fullest at the full moon.
  - *Fork*: the split complement. Colours 2 and 3 sit 150° either side of colour 1, flanking its
    true complement.
  - *Gamut guard*: a colour a screen cannot show gives up chroma, never hue or lightness, until it fits.
- **Tweaking:** every knob is in `SETTINGS` at the top of `theme/almanac.js` (starting hue, Day wheel
  period `dayWheelHours`, chroma, moon swing, fork angle, lightness). Preview any moment with `?almanac=2027-06-21` on a
  page's address, or `Almanac.paint('2027-06-21T12:00Z')` in the console. Hovering the logo shows
  the current reading.
- **Status:** built 2026-12-19, committed in d496e83; the 23-hour change is not committed yet.
- **History:** 2026-12-20, the logo's hue moved from the Year wheel to the 23-hour Day wheel (SJK: change noticeable over a few hours).

## Barn

The open door for files (SJK, 2026-12-20; it was proposed as the Shed, at /web/). Whatever the keeper
keeps in `~/Work/longestnow/barn/` is carried into `content/barn/` and published at `/barn/` as it
came: HTML, images, PDFs and the rest as they are; markdown also set in the site's frame at
`/barn/<path without .md>/`; a folder without `index.html` as a listing (name, size, date).
`_private/`, dotfiles and files over 50 MB are left behind and named in the report.

- **Where:** one script, `lib/barn.js` (carry in, load, publish), run as `node bin/tln.js barn [folder]`
  or `node lib/barn.js [folder]`; the build calls it from `bin/tln.js` and `lib/render.js`; tests in
  `test/fold.test.js`.
- **Status:** built 2026-12-20, not yet pushed. Not yet in the Finder's index.

## Bongard Atlas

An explorer and workshop for Bongard problems at `/o/bongard/atlas/`, built on the On-Line Encyclopedia of
Bongard Problems (spec: docs/bongard.md). Eight rooms: **Explore** (every problem on the 6 + 6 template,
**Puzzle mode** blurs the rules, the **Stranger trial** lifts two panels out to be put back), **Sky** (the
concept graph), **Clusters**, **Umbrellas** (a higher problem covering several; **Hold** gathers them),
**Forge** (describe, **Tag well**, **Placement**, **Worlds**, **Leak check**, **Friend's link**, keep),
**Frontiers** (media the encyclopedia has scarcely touched), the **ARC room** (ARC tasks as sequences of
**Steps**; **Before and after** reads a task as a Bongard problem; **Longer sequences** run a rule for more
steps) and **Solvers**. Concepts are shelved in thirteen **Families**; **Kinship** is the likeness between
two problems.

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
  saddle in a flow field, now and then a *gusty* one whose arrows are jostled off true), *mirror* (five
  turned F shapes, one also turned over: a *Turnover*), *cube* (a named colour), *spark* (the peak of a noisy sparkline), and
  *word*, a typed answer for readers who cannot see the pictures (patterns *byPosition*,
  *byLetter*, alphabetical). The word puzzle is two lines tall: a short question with its words
  (the whole sentence is read aloud and shown on hover), then the answer box. Enter drops the same
  circle a click leaves on a picture; it turns to a tick when right and shakes when wrong.
- **Difficulty rubric:** every puzzle reports a level from 1 (a glance) to 6 (a hard look), shown
  after a picture's question as "(3)", and on hover for the word puzzle. 1: named outright or different at a glance; 2: one comparison;
  3: the picture must be read; 4: a pattern must be inferred; 5: inference plus a small target or
  low contrast, or turning a shape in the mind; 6: two of those at once (a small Turnover, a gusty
  saddle with a small target). Per-kind rules are in `RUBRIC` in `lib/puzzles.js`.
- **Status:** live.

## Clip

How a snippet of text is shortened: cut at about the length wanted, always on a word break. A word
the cut falls inside is finished, unless it is longer than 15 characters, in which case it is
dropped. An ellipsis marks the cut. Used for backlink excerpts (about 220 characters) and link
popups (about 280).

- **Where:** `clip()` in `lib/core.js`, used by `excerptOf` there and the Backlinks box in
  `lib/render.js`. Fragment cache bumped (`FRAGMENT_VERSION`) so old cuts are rebuilt.
- **Status:** built 2026-12-20, not yet pushed.

## Colophon riddles

In the source of each post, never on its face (SJ, Day 2: for agents and other readers of source): an HTML comment at the foot of the
article, and of its markdown twin. The answer is a word the post uses once (ordinary words before names); the riddle asks for it slantwise,
as its bones (vowels gone), its letters shelved in order, its letters walked forward by the post's month, or its mirror, and names the
paragraph in a numeral of its own (Roman, base two, or a sum). Each is written once from the post's words and kept in `content/riddles.json`
with a hash of those words, so it changes only when the post does; an entry marked `"kept": true` (by hand, or by a model asked to do better)
is never rewritten. Only `sha256(id:word)`, first 16 hex, is kept, so anyone can check a guess. No reader setting any more.

- **Where:** `lib/riddles.js` (called from `lib/render.js`; opened and saved by the build in `bin/tln.js`), `lib/doors.js` for twins.
- **Status:** built 2026-12-21; moved into the source 2026-12-23, not yet pushed.

## Context line

At the top of every page, centred and small: `.md · Settings`, the page's markdown twin (its title
gives the last change) and a Hovertext of how the page is set for this reader now (palette, light, type, sound). Before it, the
**Trail** (Home › Archive › 2011 › May) and any **Tools note**: always in the source for screen readers and every reader of it,
shown on the page to those who ask (`context:show`). Dates stay below the title, not here (SJ, Day 2).

- **Where:** `context()` in `lib/sensorium.js`, the live part in `theme/sensorium.js`; pref `context:show`.
- **Status:** built 2026-12-21, not yet pushed.

## Copy passage

Beside the ¶ of any paragraph, a small **copy**: it puts on the clipboard a few exact words (or what the
reader has selected in that paragraph), the page's title, the paragraph's own address and the date the
page last changed, ready to hand to another reader. Twins carry the same paragraph numbers, each
paragraph ending in a linked ¶ to its place in the HTML, and their header says whether the page is open
or closed to LLM edits; the Colophon riddle comes at the foot, as a comment.

- **Where:** `copyPassage()` in `theme/sensorium.js`; twins in `lib/doors.js`.
- **Status:** built 2026-12-23 (day 1), not yet pushed.

## Cues

A faint sound for a changed setting: a sparkle, a chime, or a distant roll of thunder, quiet enough
that a reader may never notice it. Played past the Sound's volume, so it works with the Sound off.

- **Where:** `Sensorium.cue(kind)` in `theme/sensorium.js`, made in `theme/sound.js`; off switch on `/exp/`.
- **Status:** built 2026-12-20, not yet pushed.

## Curator

The site's host, one key away on every page (`/` or Cmd-K): part reference librarian, part guide.
Its first part, the **Finder**, searches every post, note, project and page; later parts (welcome,
Ask, Annotate, Progress, Errands, Context protocol) are planned in its spec.

- **Where:** `theme/curator.js`, `theme/curator.css`, `lib/search.js` (writes
  `out/search-index.json` and `out/search-text.json`), the page `/find/`; tests in
  `test/search.test.js`. Spec: `docs/curator.md`.
- **Parts:** *Finder* (search panel, shipped), with *Next forty* (paging past the first 40 results) and *Exact phrase* (words in quotes must appear as one run); *Concierge* (requests for things routed to stores or a note to SJ, best-sentence answers to questions, `>` commands); the rest as in the spec.
- **Status:** Finder built 2026-12-19, Concierge 2026-12-20, Next forty and Exact phrase on day 1 (2026-12-22).

## Dials

Theme | Columns | Text at the foot of the sidebar: one line of three small buttons, in three faint
whites (`#ffffff`, `#fffcf0`, `#fff9f3`; darker equivalents in the dark theme). Each press moves to
the next setting. Pointing at one shades it and opens a panel fixed to the window at that spot: the
button again, and every choice below it with the current one filled in. A new text size or column count
moves the page behind while the panel stays under the pointer. It closes when the pointer moves away, on
a press elsewhere, a scroll or Escape.

- **Where:** markup in `lib/render.js` (`.dials`), `cycler()` in `theme/site.js`, the Dials block at
  the end of `theme/style.css` (`--dial-1..3`).
- **Parts:**
  - *Frisson*: the mark of a change: a glint on the button and a sound so faint most will miss it,
    a few high sine bells (Theme, Text) or a far roll of thunder from low-passed brown noise
    (Columns, and now and then the others). Web Audio, made on the spot, only after a press.
    `localStorage['tln-quiet'] = '1'` silences it; reduced motion drops the glint.
- **Status:** built 2026-12-20, not yet pushed.

## Doors

The ways in for readers who do not need the frame. **Text twins**: every post and note also as
markdown, at its address plus `index.md`, with a short header. **llms.txt**: a map of the site in the
llmstxt.org form. **robots.txt**. **Markdown first**: a pref that makes links open twins. **Prefs**: the Sensorium written for
agents, at `/exp/prefs/`, settable by address (`?sense=key:value,...`). **Controls**: WebMCP tools
(`read_page_context`, `list_preferences`, `set_preference`, `wander`, `play_sound`, `stop_sound`).

- **Where:** `lib/doors.js`, `theme/sensorium.js`; spec `docs/sensorium.md`.
- **Status:** built 2026-12-21, not yet pushed.

## DSKDRV

The art car's webtoy: a 1998 Honda Civic tiled in floppy disks, keys and chips. Four rooms: the car in three dimensions, its flat panels, the spray booth and the deck-out box.

- **Where:** `content/projects/dskdrv/` (page at `/o/dskdrv/`, toy at `car/`); the layout of every disk is in `car/layout.js`; `test/dskdrv.test.js`.

## Elements

`/elements/`, one page for the site's raw materials (SJK, 2026-12-23): Patterns first (a swatch of each
paper, its kind and seed, and a link to the maker at `/patterns/`), then Tags (the cloud, and a link to
`/t/`). It replaced the separate Patterns and Tags lines in the sidebar; both pages keep their addresses.

- **Where:** the Elements block in `lib/render.js`; `.element-*` styles in `theme/style.css`.
- **Status:** built 2026-12-23. Same day: sidebar order Find, Archive, Wiki, Glossary, Projects, Recent
  Changes, Puzzles, Random, Sensorium, Elements, About; no Home link (the logo goes home) and no tagline;
  the logo is the LN square with THE / LONGEST / NOW stacked to its right in Source Code Pro.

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
- **History:** 2026-12-20, SJ chose `/exchange/`. 2026-12-23, the prototype is its unfinished landing page,
  served as is at `/exchange/` (`content/projects/exchange/index.html`, noindex) and listed on `/o/` as *Exchange*.

## Feed

The newest thirty essays, in full, and the latest Site updates, as one Atom file at `/feed.xml`, for readers and agents who would rather be told than remember to return.

- **Where:** `lib/feed.js`, `lib/features/feed.js`; needs `url` in `site.json`. Tests in `test/front-door.test.js`.
- **Status:** built 2026-12-30, not yet pushed.

## Feedback

"Feedback welcome!" at the foot of the sidebar opens a small box over the page, without leaving it.
A reader writes a note and sends it. Each note keeps the page's address, the time, and the reader's
name or temporary nym (see Nyms).
No address, cookie or browser string is kept.

- **Where:** `theme/feedback.js` (the box), `lib/feedback.js` (checks a note). On the live site notes go
  to the Tally Worker, `POST /feedback` (`worker/tally/feedback.mjs`), into the D1 table `feedback`;
  read them with `npx wrangler d1 execute tally --remote --command "SELECT * FROM feedback ORDER BY t DESC"`.
  With the local service they go to `data/feedback.jsonl`. Tests in `test/feedback.test.js`.
- **Status:** built 2026-12-20, not yet pushed. Needs the new table and a Worker deploy.

## Floppy

A tangerine 3.5-inch disk, the site's mark in a browser tab.

- **Where:** `theme/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`; `lib/features/favicon.js` sets them at the root.
- **Status:** built 2026-12-30, not yet pushed.

## Fold

A page gathered into another as a section. The host page lists the old title in `aliases` as
`"Old title#Section heading"`, and the old permanent number as `"9009#Section heading"`. Links by
the old name, the old address (`/e/<old-slug>/`) and the old number (`/id/<n>/`) all open at that
section, and the host's header says "Gathers in ..." with a link to each. First used for *How this
new site works* (9002), which gathers *A name is enough*, *Comments, held and baked* and *Renaming
is cheap*; their comments moved to `content/comments/9002/`.

- **Where:** `splitAlias()`, the resolver and the redirects in `lib/core.js`; the header line in
  `headOf()` in `lib/render.js`; tests in `test/fold.test.js`.
- **Status:** built 2026-12-20, not yet pushed.

## Friends

The friends of the site: people and projects the old blog talked with, named or kept returning
to, kept as a reading (and listening, watching, trying) list with each one's feed or changelog.

- **Where:** `/w/friends-of-the-site/` (garden page, table rewritten between its markers),
  `content/friends.json` (the list; one line per friend, `kind` read/listen/watch/test, optional
  `feed` and `code`), `lib/friends.js` (feed reading and discovery, no dependencies),
  `bin/friends.js`; tests in `test/friends.test.js`.
- **Parts:**
  - *Friends' feed*: `/w/friends-feed/`, the newest posts, releases and commits from the friends,
    by day, three per friend, the last 120 days.
  - *Weekly gathering*: `.github/workflows/friends.yml`, Mondays 14:17 UTC; commits only if
    something changed, then runs the pages workflow.
- **Status:** built 2026-12-20, not yet pushed; feeds are found on the first run with open web.

## Front page

The words at the top of the homepage, kept as an ordinary note so the admin edits them like any other
page: signed in, double-click it on the homepage to edit a section in place (Suggestions, queued in
the Gate like any page's edit), or use "Edit this page" for the Trowel's whole-page editor.
The site's title and tagline above them still come from `site.json`.

- **Where:** `content/garden/Front page.md` (number 9900, closed to LLM edits and comments), named by
  `"home": 9900` in `site.json`; drawn by the home section of `lib/render.js`, which leaves it out of
  the homepage's Garden list. Without `home` the homepage falls back to its built-in paragraph.
  Tests in `test/front-page.test.js`.
- **Parts:**
  - *Garden pick*: the homepage's Garden column, 25 wiki pages at random. The build deals them with
    the day's date as the seed, for readers without scripts; a few lines of script deal a fresh 25 on
    every visit. The Blog column beside it lists the 17 latest posts, each with its year. `GARDEN_PICK` in `lib/render.js`.
- **Status:** built 2026-12-23, not yet pushed. Editing it in place needs the note pushed first.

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
  - *Gate caps*: at most 200 items waiting (comments and Suggestions together), 20 on any one page;
    past that the form says to try later.
  - *Held edit*: the edit button on one's own comment while it waits (`POST /gate/amend`, key kept in the browser).
  - *Suggestion*: see its own entry.
- **Status:** built 2026-12-20, not yet deployed (needs `GATE_SECRET` and the new tables).

## Glossary (the wiki page)

The reader's glossary, `content/garden/Glossary.md` at `/w/glossary/`, linked from the sidebar: the
same names as this file, in the site's own voice and without file paths. Keep the two in step when a
name is added.

## Hovertext

"Here be hovertext": a word that holds more than it shows, dotted and marked with a small ellipsis; the
rest opens just below it on hover or keyboard focus, and is read in full by screen readers. First use:
**Settings** in the Context line. Reusable anywhere as
`<span class="hovertext" tabindex="0" data-hover="..." aria-label="Word: ...">Word</span>`.

- **Where:** `.hovertext` in `theme/sensorium.css`.
- **Status:** built 2026-12-21, not yet pushed.

## Kind line

"Essay" or "Wiki page", said first in the line under a page's title and linked to `/archive/` or `/wiki/`.
Read from the kind a page already has (`post` under `/e/`, `note` under `/w/`), so no page file or address
changes, and a full merge of the two stays open (SJ, 2026-12-27: "name the kind, move nothing").

- **Where:** `headOf` in `lib/pages/posts.js`; test in `test/core.test.js`.
- **Status:** built 2026-12-27, not pushed.

## LN Serif Mono

The logo's face (SJK, 2026-12-23): Source Serif 4's own outlines made monospaced, so THE and NOW come out
the same width with no tracking. Capitals on A-Z in a 600-unit cell (wide ones condensed, and drawn from a
heavier interpolated weight so their stems keep their weight); small caps on a-z at 0.75 size in a 470 cell;
figures and some punctuation. SIL OFL 1.1, renamed as the licence requires.

- **Where:** `theme/lnserifmono.woff2`, the `@font-face` and `.site-title` rules in `theme/style.css`
  (text-transform: lowercase, so the logo is all small caps); the builder, licence and notes in
  `fonts/ln-serif-mono/`.
- **Status:** built 2026-12-23; kept on hand. SJK, same night: its M and W are hard, so not for words with them.
  The logo now uses SJK's own lettering instead: `theme/ln-words.svg`, traced from SJK's image and used as a
  CSS mask filled with the Almanac's `--ln-3`, so it drifts with the logo's colours.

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

## LN markdown

The site's own dialect of markdown: ordinary markdown plus wikilinks, embeds, footnotes as Marginalia,
`{manual}` headings, the Read on cut and Sized images. Described for readers at `/w/ln-markdown/`
(`content/garden/LN markdown.md`), which also compares how other dialects size a picture.

- **Where:** `makeMarkdown()` and `preprocess()` in `lib/core.js`; `lib/images.js`; the twins in `lib/doors.js`.
- **Parts:**
  - *Sized images*: `{size=...}` touching an image, `![alt](src){size=medium}` or `![[pic.png|alt]]{size=40%}`.
    `small` 33%, `medium` 50%, `large` 75%, `full` 100%, a percentage of the column, or a number of
    pixels. Height follows; a percentage never falls below 9rem; an unreadable size stays visible as typed.
    Works in posts, notes, projects, the Barn and locked pages, not in comments. Tests in `test/images.test.js`.
  - *Column cap*: no picture in a post, note or comment is wider than its column (`.post img` in `theme/style.css`).
- **Status:** built 2026-12-22 (Day 1), not yet pushed. SJ, 2026-12-22: `size` stays the house form, and Pandoc's `{width=50%}` is accepted too.

## Marginalia

Footnotes in the left margin. A markdown footnote (`[^name]`, via markdown-it-footnote) is copied by
the browser into the gutter beside the block that cites it: a thin numbered mark at rest, opening
leftward when its paragraph reaches the reading band of the window (28% to 48% from the top), on
hover, or pinned by a click. It never opens on its own while the sidebar is still beside it. In one
column (Columns dial = 1) or without scripts the usual list at the foot of the page shows instead.
House style (SJK, 2026-12-21): blog and wiki pages use them, and an aside in prose belongs in one.

- **Where:** `theme/site.js` (`marginalia`, `settle`; `window.tlnMarginalia` for text added later,
  called by `theme/lock.js` when a lock opens), `theme/style.css` (`.mnote`). Markdown with the
  plugin: `lib/core.js` (posts and notes), `lib/projects.js` (`/o/`), `lib/barn.js` (`/barn/`),
  `lib/lock.js` (sealed pages). Stream pages (year, month) keep notes at the foot of each post.
  Hand-made HTML pages (the Bongard Atlas) do not have them. Test in `test/projects.test.js`.
- **Status:** posts and notes since 2026-11; projects, Barn and locks added 2026-12-21, not yet pushed.

## Nyms

A name for everyone, dealt before it is asked for (SJ, 2026-12-22). Each visit gets a temporary nym, a
pattern and a creature ("dappled peony"), shown at the foot of the sidebar and kept for that tab only.
Comments, Suggestions and Feedback are signed with it unless the reader writes a name. After each, an
invitation offers a name of one's own, which may be passed over.

- **Where:** `theme/nym.js` (loaded before `theme/site.js`, which calls it with `suggest.js` and
  `feedback.js`); words in `theme/nyms.json` (21 patterns, 321 animals, 4,816 plants; about 23 KB
  compressed, fetched once a visit), built from SJ's two lists by `bin/nym-words.js`, which also holds
  the few words left out. Tests in `test/nym.test.js`. No Worker change: a nym travels as the `author` or `name`.
- **Parts:**
  - *Nym line*: the name in the sidebar's account box; press it to choose another, or to let a chosen one go.
  - *Nym tally*: things done under a name. A temporary nym counts to ten and stops; a chosen name takes
    the count over, retires the nym, and goes on. Kept only in the browser, and no kin to the Tally.
  - *Invitation*: the offer to keep a name, after something signed is sent. A name typed into the form is a choice too.
- **Kept:** `sessionStorage` `tln-nym` for the temporary nym, `localStorage` `tln-nym` for a chosen one,
  until *Let it go*. Members signed in to the local service, and the admin's own edits, are left alone.
- **Signed in:** with a Trowel key in the browser there is no nym: the account's name signs everything
  (theme/nym.js, `signedIn`).
- **Status:** built 2026-12-23, not yet committed.

## Pagekit

The few rules every door that makes a page must agree on (file name, address, next free number, the
new file's header, putting a section's new text where its old text stands exactly once), in one file
that runs both in the browser and in Node, so the Trowel and the engine cannot drift apart.

- **Where:** `theme/pagekit.js` (served as `assets/pagekit.js`); checked against `lib/ops.js` and
  `lib/core.js` in `test/pagekit.test.js`.
- **Status:** built 2026-12-23, not yet pushed.

## Palettes

Named trios of colour, after the logo's Fork, carried into the small places where colour is cheap to
set: link underlines, selection, focus, Calendar counts, quotation rules, footnote numbers, tags, the
scrollbar and the logo itself. Each such place is a **Role**. **Static** palettes: Inkwell, Rubric,
Lichen, Tidepool, Ember, Plum. **Dynamic** ones: Almanac (the logo's clock), **Sundial** (the reader's
hour), **Tide** (a 12 h 25 min swell), **Leaf** (each page its own tint, from its number).

- **Where:** `/exp/color/`; `theme/palettes.js`, roles in `theme/sensorium.css`; spec `docs/sensorium.md`.
- **Status:** built 2026-12-20, not yet pushed.

## Patterns

The faint line drawings behind pages, and the maker at `/patterns/` where they are drawn. Six kinds:
*waves*, *strata*, *rings*, *roots* (let down from the top edge, forking), *cracks* (uneven cells sharing
walls; sway 0 is a honeycomb) and *stars* (with a few unnamed constellations). Each kind has a default, a
**Paper**: a colour and one set of settings. Tide (waves 7), loam (strata 11) and moss (rings 5) are the
*Site defaults*, dealt to pages by number; peat (roots 3), clay (cracks 13) and dusk (stars 17) are used
only where a page's header names them (`paper: dusk`). Choosing a kind in the maker loads its default.

- **Where:** `theme/patterns.js` (`KINDS`, `PAPERS`, `DEFAULTS`), `theme/pattern-tool.js`, colours in
  `theme/style.css`, the page in `lib/render.js`; tests in `test/core.test.js`.
- **Status:** the last three kinds built 2026-12-21, not yet committed.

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
  - *Members gate*: projects are shown only to those signed in; others are sent to the front page, and the
    pages are kept out of search and search engines. Hides, does not protect. `"projects": "public"`
    in `site.json` lifts it. Since 2026-12-20. Since 2026-12-23 (SJ) only the list is gated, for the admin
    signed in to the Trowel: `/o/`, the Projects link, each page's Other projects box and its "Projects /" crumb.
    Each project page is *unlisted*: open to anyone with its address, kept out of search, search engines and
    what agents are handed (llms.txt, search-index.json; Curator items drop their project link).
    *Public*: `public: true` in a project's header marks it finished: indexed, in search and llms.txt, and
    marked with a small green PUBLIC beside Settings. Since 2026-12-23.
  - *Lock*: a project sealed behind a password by `tln lock` from a private folder, opened in the
    reader's browser. `lib/lock.js`, `theme/lock.js`. A web folder is sealed file by file and served
    by a service worker (`theme/lock-sw.js`); its sealed files may live on Cloudflare R2. Since 2026-12-20.
  - *Own page*: a project folder holding its own `index.html` is listed on `/o/` but keeps that page,
    unframed, as its landing page; with `address:` it can sit outside `/o/` (the Exchange). Since 2026-12-23.
- **Status:** built 2026-12-19, not yet pushed. Eight stubs: *bagel*, *leopard*, *publicai*, *wcp*,
  *waikiki*, *wikiusa*, *ideonomy*, *silk*. *Stage* and *Stage gate* are planned, not for v1: today
  `status: draft` hides a project and anything else shows it.
- **History:** 2026-12-19, SJK set out the stages and who sees each (future theory, not v1).

## Puzzle table

The page at `/puzzles/` where the day's puzzles are laid out, ours and our friends' (SJ, 2026-12-22). On it is
**The Longest Meow**, by Sidecat, in the frame its keeper gave us, set to the big 8×8 board
(`board=big`). Not to be confused with the Captcha puzzles, which stand before the comment form.

- **Where:** `lib/puzzle-table.js` (the PUZZLES list and the page), `theme/puzzle-table.css`,
  `theme/meow.svg`; tests in `test/puzzle-table.test.js`.
- **Parts:** *Cat flap*, the Longest Meow's logo beside **Puzzles** in the sidebar, a small door to the
  table. It is redrawn from the styles on Sidecat's site (MIT License, credited in the file).
- **To add a puzzle:** one entry in PUZZLES: `short`, `title`, `text` and `embed` (a friend's
  frame). A list of what is on the table appears once there are two. To feature one day of the Meow, add
  `&d=2026-12-22` to the frame's address.
- **Note:** the frame loads from meow.sidecat.site, so that site sees the visit; its page says it keeps no cookies
  and does no tracking. It sits on a pale card because it is dark ink on a clear ground.
- **Status:** built 2026-12-22 (Day 1), not yet pushed.

## Quill

The admin's in-place editing, queued (SJK, 2026-12-21). Signed in to the Trowel, the admin double-clicks
text on a project page, a standalone page such as the Bongard Atlas, or a restored old site, edits it where
it stands, and queues it; essays and wiki pages open in section-edit mode by themselves, with no puzzle.
Nothing is committed until the Gate queue's Apply, which finds the old text in the project's files and
commits the whole batch at once.

- **Where:** `theme/quill.js`, admin mode in `theme/suggest.js`, `placeOf` in `theme/trowel.js`, the reviewer
  path of `POST /gate/suggest` in `worker/tally/gate.mjs`, `copyFiles` in `lib/projects.js` (adds the script).
  Tests in `test/gate.test.js` and `test/projects.test.js`. Spec: `docs/gate.md`, "The Quill".
- **Parts:** *Quill pill* (the count in the corner, linking to the queue).
- **Status:** built 2026-12-21.

## Random

The sidebar's die. It throws a ten-sided die: on a 1 or a 2, any wiki page, all alike; otherwise an essay from the **essay selector**,
a list of post numbers in which each post appears W times. W grows with C, the post's approved comments plus backlinks: W = 1 for C = 0,
C + 2 for C from 1 to 4, and ⌈5 + ln C⌉ above (SJ, Day 2). The selector is a one-time pass kept in `content/essay-selector.json`,
remade every few months; a post newer than the pass counts once. The browser fetches `random.json` only when the die is thrown.

- **Where:** `lib/random.js`, `bin/essay-selector.js` (remake), the click handler in `theme/sensorium.js`; `data-random` on the link.
- **Status:** built 2026-12-22; weighted 2026-12-23, not yet pushed.

## Read on

A post folded at its cut. WordPress let a writer stop a post short for the front page and leave a
"(read on…)" behind; here the cut is the same line of markdown, `<!--more-->`, alone between two blocks.
What follows it waits behind *Read on…* and opens with a click, on the post's own page and in the archive.
Addresses reach inside: a link to a ¶, a section or marked words in the folded part opens it, and so does
the old blog's `#more-123`. The whole text is always in the page, so search, twins and readers without
scripts lose nothing. Not to be confused with a *Fold*, which is one page gathered into another.

- **Where:** `readOn()` in `lib/core.js`; `reveal()` in `theme/site.js`; `.read-on` in `theme/style.css`;
  `theme/suggest.js` looks inside the fold; tests in `test/read-on.test.js`.
- **Parts:** *Cut*: the `<!--more-->` line. Only the first counts, and only if something follows it.
- **Status:** built 2026-12-23, not yet pushed. 55 cuts restored from the old archive, where WordPress had
  them; one that fell inside a paragraph now stands at its end, so that ¶ numbers do not move.

## Seams

The site's build is split so each feature is one file in `lib/features/` that brings its own links, styles, scripts and pages, and threads stop colliding.

- **Where:** `lib/features/`, core pages in `lib/pages/`; map in [code-state.md](code-state.md).

## Sensorium

The workboard for how it feels to be on the site, at `/exp/`: eleven lanes (colour, sound, light and
shadow, font, line and flow, serendipity, sociality, doors, wayfinding, context, source), each experiment live, trying or idea. A reader's
choices stay in their browser. Parts: **Light** (Sunlight, Lamplight), **Faces**, **Measure**,
**Leading**, **Pretty**, **Wander**, **On this day**.

- **Where:** `/exp/`; `lib/sensorium.js` (the lanes), `theme/sensorium.js`, `theme/exp.js`; spec `docs/sensorium.md`.
- **Status:** built 2026-12-20, not yet pushed.

## Site update

An entry type on Recent changes (and the home page's Recent changes box): one line a day, when
something about the site itself changed in a way a reader would notice, with links to the parts that
changed and a "more ›" list. One file a day, `content/updates/<YYYY-MM-DD>.md`: header `date`,
`summary` (markdown), `status` (draft hides it); body a short list.

- **Where:** `loadUpdates()` in `lib/core.js` (index.updates), `changeStream()` in `lib/render.js`,
  `lib/updates.js` (drafts from git), `node bin/tln.js updates [--since ...]`. Tests in `test/fold.test.js`.
- **Drafting:** `tln updates` writes a `status: draft` file for each day with commits that touch what
  readers see (theme, pages, garden, projects, Barn, comments; not tests, docs or posts), naming the
  places each commit touched. A person or a small model then rewrites the summary and sets
  `status: published`. It never overwrites an existing day.
- **Status:** built 2026-12-20, with hand-written entries for 18-20 December; not yet pushed.

## Sitemap

Every page a visitor may find, at `/sitemap.xml`, each dated by its last change where it has one. Redirects, unlisted pages and the site's tools are left out; under `/o/`, only finished projects are listed.

- **Where:** `lib/sitemap.js`, `lib/features/sitemap.js`; `robots.txt` points to it. Tests in `test/front-door.test.js`.
- **Status:** built 2026-12-30, not yet pushed.

## Snug

The site-wide spacing rule (SJK, 2026-12-20): use white space thoughtfully and sparingly, avoid
lines that hold a single short item, and fit things on one screen where possible. Applied to
headings, paragraphs, lists, side boxes, the archive stream, the sidebar and comments; short facts
share a line (the home page's site counts, "Edit · Permanent link" in This page). Explanations and
asides go in a hover (a title), or in prose a margin note (Marginalia), not on the page.

- **Where:** `theme/style.css` throughout; small markup changes in `lib/render.js`.
- **Status:** built 2026-12-20, not yet pushed. New features should follow it.

## Sound

A background-sound generator, every sound synthesised in the browser (after myNoise and Moodist).
Parts: **Layer** (Rain, Wind, Surf, Brook, Hearth, Crickets, Birds, Thunder, Bowl, Clock, Bed,
Binaural), **Bed** (pink noise in ten **Bands**), **Scene**, **Drift**, **Sleep**, **Carry**, **Pop out**.

- **Where:** `/exp/sound/`; `theme/sound.js`.
- **Status:** built 2026-12-20, not yet pushed.

## Still

A cabinet of short, checked summaries of the project's own pages, so a new thread opens with a brief instead of reading everything. Each summary is stored under a hash of its source, so only what changed is distilled again.

- **Where:** `bin/still.js`, `lib/still.js`; store in `~/Work/longestnow/still/`; spec [still.md](still.md).

## Suggestion

A reader's new text for one section of an essay or wiki page, sent from the live site and held at the
Gatehouse like a comment (stage 1 of editing for everyone, SJK 2026-12-20). "Edit, or suggest an edit"
turns on *suggest mode*: the page's markdown is read from the repository, split at its headings, and
each section gets a pencil; the pencil or a double-click opens the section's markdown in place, with a
note of what changed, a name and a puzzle. In the Gate queue a Suggestion shows as an *edit* row with
its change line by line; `e` edits the proposed text. Apply puts the new text in the page only if the
old text is still there exactly once (else the row is marked *stale* and left waiting), sets
`updated:`, and writes a Ledger line (kind `edit`, via `suggestion`, by the reader), all in the same
one commit as the comments.

- **Where:** `theme/suggest.js` (suggest mode), `cleanSuggestion` in `lib/gate.js`, `POST /gate/suggest`
  in `worker/tally/gate.mjs`, table `gate_suggest`, the queue and `diffOf` in `theme/trowel.js`;
  `data-source`/`data-src` on the article from `lib/render.js`. Tests in `test/gate.test.js`.
- **Parts:** *suggest mode* (the page with pencils), *stale* (a Suggestion whose old text has moved on).
- **Status:** built 2026-12-20, not yet deployed (run `schema.sql` again, then `wrangler deploy`).
  Next: admins edit a section in place, with images (the same editor, committing straight away).

## Survey script

One page about a body of files or records before anyone reads it: how many, how big, what fields, what repeats or looks broken, and what reading it all would cost. No model.

- **Where:** `bin/survey.js`; [still.md](still.md), Large corpora.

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

## Tidy script

The common cleaning chores (text, entities, tags, dates, repeats) run in one batch. It never writes over its source, and sets aside what it is unsure of for a closer look.

- **Where:** `bin/tidy.js`; [still.md](still.md), Large corpora.

## Trowel

The admin's in-browser editor on the live site. GitHub Pages serves only files, so instead of a
sign-in service the admin signs in once at `/trowel/` with a GitHub fine-grained token that can write
to the repository. Saving a page makes one commit (the page's markdown plus its Ledger line), and the
Pages build republishes the site a minute or two later. No outside service beyond GitHub.

- **Where:** `/trowel/` on the site; `theme/trowel.js`, `theme/trowel.css`; the desk page is written
  by `lib/render.js`; the repository is named in `site.json` (`repo`, `branch`).
- **Parts:**
  - *Trowel key*: the stored sign-in (token, GitHub login, repository, and the account's name), kept for
    the tab only unless "Remember on this device" is ticked. It is the site's one account: its name signs
    the admin's comments (committed at once, no puzzle), edits and new pages; no nym is dealt beside it,
    and the local preview's service offers no sign-in of its own when `site.json` names a repository.
    The name is given at sign-in and changed on the desk.
  - *Trowel desk*: the `/trowel/` page: sign in, open a page by address or number, edit, save, and
    the latest Ledger entries.
  - *Trowel mark*: points the page's one "edit this page" link (under the title) at the desk, and adds
    the two-line sidebar box "<name> · log out" / "write · drafts", shown only when signed in.
  - *Write*: `/trowel/?new`, the one way to make a page. Title, kind (essay at /e/ or wiki page at /w/),
    text, then Publish or Save as draft; one commit with the file and its Ledger line. Refuses a title
    that is taken (with a link to that page) and ignores a second click while it saves. Every copy of the
    site, the local preview included, writes this way: the service's own Write, Edit and Drafts pages
    redirect here when `site.json` names a repository, so no page exists only on one computer.
  - *Drafts*: `/trowel/?drafts`, pages with `status: draft`, from the build's `drafts.json` and from
    Ledger lines newer than the build; each opens in the editor, which has a Publish button for drafts.
  - *Section save*: the admin's in-place edit of one section (✎ or double-click, `theme/suggest.js`),
    read fresh through GitHub's API and committed at once. Readers' suggestions still wait in the Gate.
  - *Page guard*: refuses to save if the page changed on GitHub since it was opened, and refuses
    changes to `id`, `title` or `slug` (renames go through `tln rename`, which keeps old addresses).
- **Tweaking:** token template (name, expiry, permission) is in `signIn()` in `theme/trowel.js`.
- **Tests:** `test/pagekit.test.js`, and the whole path in a browser, `npm run e2e`
  (`test/e2e/writing.e2e.js`: write, refuse a duplicate, draft, publish, section edits, whole-page edit,
  a reader's suggestion with a puzzle, Gate apply, for an essay and a wiki page).
- **Status:** built 2026-12-19; Write, Drafts and Section save 2026-12-23, not yet pushed. After a
  Trowel edit, `git pull` before editing on the Mac.

---

## Wayfinding

Choosing what to read before reading it. **Contents** under the title of any page with three or more
sections; **Pilcrows**, an address for every paragraph (`#p1`, `#p2`, ...) with a ¶ to copy it;
`<meta name="last-modified">` on every page; the Trail in the Context line. Ideas: Summaries, First
screen, Compass, The long way.

- **Where:** `lib/render.js` (pilcrows, contents), `theme/sensorium.js`, `theme/sensorium.css`.
- **Status:** built 2026-12-21, not yet pushed.

## Who's who

The regulars of the old blog, read out of the archive: commenters who came back (merged across the
names they used when one site joins them), single visitors with full names, people the posts named
by link, and the smaller sites linked from three or more posts. Only what was public on the old
pages; the archive never held commenters' email addresses.

- **Where:** `/w/whos-who/` (garden page, lists rewritten between its markers), `bin/whos-who.js`
  (`--json` prints the table). Spam is swept out by rule; hand notes go below the markers.
- **Status:** built 2026-12-20, not yet pushed.

## Year lines

The few words under each year of the archive, always under 50 characters: "the year of laptops for lovers".
They are kept in `content/years.json`, to be bettered by hand. A year with posts and no line yet is given
one drawn from its most talked-about post, and `node bin/tln.js years` writes it down so it stays put.

- **Parts:** *Quiet years*, an easter egg: a year with no posts but a line and a picture (2025, the year of
  Gas Town, a tumbleweed; 2024, the year of Hermes-2, a dolphin). The little nav at the top of 2026 steps back
  through them to 2023, and forward again; the Calendar leaves them out. If a post is ever dated in one, it
  becomes an ordinary year. Readers who ask for less motion get a still.
- **Where:** `lib/years.js`, the archive section of `lib/render.js`, pictures in `content/media/years/`;
  tests in `test/years.test.js`.
- **Status:** built 2026-12-21, not yet committed.

## Index of names

| Name | Kind | Entry |
|---|---|---|
| Almanac | logo colours over time | Almanac |
| ARC room | ARC tasks read as sequences | Bongard Atlas |
| Bands | the Bed's ten octave sliders | Sound |
| Barn | files served at /barn/ as they came | Barn |
| Bed | pink-noise layer | Sound |
| Before and after | an ARC task as a Bongard problem | Bongard Atlas |
| Bongard Atlas | Bongard problems explorer at /o/bongard/ | Bongard Atlas |
| byLetter, byPosition | word-puzzle patterns | Captcha puzzles |
| Calendar | archive years and months with counts | Calendar |
| Calendar band | faint wash on every third row | Calendar |
| Carry | sound that follows from page to page | Sound |
| Cat flap | the Meow's logo in the sidebar | Puzzle table |
| Clip | word-break snippets | Clip |
| Colophon riddles | a riddle in each post's source, for readers of source | Colophon riddles |
| Column cap | no picture wider than its column | LN markdown |
| Concierge | the curator's routing and answers | Curator |
| Contents | sections listed under the title | Wayfinding |
| Context line | page state in words, at the top | Context line |
| Controls | WebMCP tools on every page | Doors |
| Copy passage | link, words and date of a paragraph | Copy passage |
| cube, mirror, odd, peak, saddle, spark, word | puzzle kinds | Captcha puzzles |
| Cues | faint sounds for changed settings | Cues |
| Curator | site host and search | Curator |
| Cut | the `<!--more-->` line where a post folds | Read on |
| Day sway | part of the Year wheel | Almanac |
| Day wheel | logo hue, one turn in 23 hours | Almanac |
| Dials | Theme, Columns, Text buttons | Dials |
| Difficulty rubric | puzzle levels 1 to 6 | Captcha puzzles |
| Doors | ways in without the frame | Doors |
| Drafts | draft pages list | Trowel |
| Deck-out box | DSKDRV: design panels for the car | DSKDRV |
| Drift | levels that wander | Sound |
| DSKDRV | art car webtoy | DSKDRV |
| Elements | patterns and tags on one page | Elements |
| Exact phrase | quoted words found as one run | Curator |
| Exchange | swag shop at /x/ | Exchange (/x/) |
| Faces | the text's typeface choice | Sensorium |
| Families | the Atlas's concept groups | Bongard Atlas |
| Feed | essays and site updates as Atom | Feed |
| Feedback | reader notes from the sidebar | Feedback |
| Finder | the curator's search | Curator |
| Floppy | the tab icon | Floppy |
| Fold | a page gathered into another as a section | Fold |
| Forge | making and testing new Bongard problems | Bongard Atlas |
| Fork | split-complement colours | Almanac |
| Friend's link | a Forge problem shared without its rule | Bongard Atlas |
| Friends | reading list of friends, with feeds | Friends |
| Friends' feed | weekly news from the friends | Friends |
| Frisson | faint sound and glint on a Dial | Dials |
| Front page | homepage's opening words | Front page |
| Frontiers | media with few or no Bongard problems | Bongard Atlas |
| Gamut guard | keeps colours displayable | Almanac |
| Garden pick | homepage's 25 random wiki pages | Front page |
| Gate caps | limits on the waiting queue | Gatehouse |
| Gate pass | one-use pass from a solved puzzle | Gatehouse |
| Gate queue | comments waiting, on the Trowel desk | Gatehouse |
| Gatehouse | comments on the static site | Gatehouse |
| Glossary | the wiki page of names | Glossary (the wiki page) |
| Gusty | a saddle puzzle with jostled arrows | Captcha puzzles |
| Held edit | editing one's own waiting comment | Gatehouse |
| Hold | gathering problems for an umbrella | Bongard Atlas |
| Hovertext | a word whose rest opens on hover | Hovertext |
| Kinship | likeness between two problems | Bongard Atlas |
| Leading, Measure, Pretty | line and flow settings | Sensorium |
| Leaf | each page its own tint | Palettes |
| Leak check | does a plain measure already sort the sides | Bongard Atlas |
| Kind line | a page saying essay or wiki page | Kind line |
| Ledger | changelog of page edits | Ledger |
| Ledger line | one edit's record | Ledger |
| Light | Sunlight and Lamplight | Sensorium |
| Line count | added/removed lines | Ledger |
| llms.txt | the site map for language models | Doors |
| LN markdown | the site's dialect of markdown | LN markdown |
| LN Serif Mono | the logo's monospaced serif | LN Serif Mono |
| Lock | password-sealed project | Projects (/o/) |
| Long descriptions | full picture descriptions on request | Sensorium |
| Longer sequences | a rule run for several steps | Bongard Atlas |
| Marginalia | footnotes in the left margin | Marginalia |
| Markdown first | links open text twins | Doors |
| Members gate | projects only for the signed in | Projects (/o/) |
| Moon breath | logo chroma | Almanac |
| Next forty | the Finder's paging | Curator |
| Nym line | the visitor's name in the sidebar | Nyms |
| Nym tally | things done under a name, to ten for a temporary one | Nyms |
| Nyms | a pattern-and-creature name for every visitor | Nyms |
| On this day | posts from this date in other years | Sensorium |
| Own page | a project folder that is its own landing page | Projects (/o/) |
| Page guard | conflict and rename check | Trowel |
| Pagekit | shared rules for making a page | Pagekit |
| Palettes | named colour trios | Palettes |
| Paper | a colour and a pattern behind a page | Patterns |
| Patterns | backdrop drawings and their maker | Patterns |
| Pilcrows | an address for every paragraph | Wayfinding |
| Placement | where a new problem would stand | Bongard Atlas |
| Prefs | /exp/prefs/, the board for agents | Doors |
| Projects | showcase at /o/ | Projects (/o/) |
| Puzzle mode | rules blurred until hovered | Bongard Atlas |
| Puzzle table | the day's puzzles at /puzzles/ | Puzzle table |
| Quiet years | postless years, each a line and a picture | Year lines |
| Quill | admin's in-place edits, queued | Quill |
| Quill pill | queued-edit count in the corner | Quill |
| Random | the sidebar die: a wiki page one throw in five, else an essay weighted by its talk | Random |
| Read on | the rest of a post, folded until clicked | Read on |
| Reading the board | how the /exp/ cards are laid out | Sensorium |
| Role | a place a palette tints | Palettes |
| Scene | a named sound mix | Sound |
| Score | the Sound's rules, in words | Sound |
| Seams | one file per feature | Seams |
| Section save | admin's in-place section edit | Trowel |
| Sensorium | the /exp/ workboard | Sensorium |
| Service tally | the service's own counter | Tally |
| Site defaults | the three papers dealt to pages | Patterns |
| Site update | daily note on Recent changes | Site update |
| Sitemap | every findable page, for crawlers and agents | Sitemap |
| Sized images | `{size=...}` on a picture | LN markdown |
| Sky | the concept graph | Bongard Atlas |
| Snug | site-wide spacing rule | Snug |
| Solvers | programs that solve Bongard problems | Bongard Atlas |
| Sound | background-sound generator | Sound |
| Spray booth | DSKDRV: spray paint your own disks | DSKDRV |
| Stage | a project's development stage | Projects (/o/) |
| Stage gate | who sees a project at each stage | Projects (/o/) |
| Stale | a Suggestion whose old text has moved on | Suggestion |
| Step | one input and what it becomes | Bongard Atlas |
| Still | checked summaries and briefs | Still |
| Stranger trial | put two lifted panels back | Bongard Atlas |
| Suggest mode | a page with a pencil on each section | Suggestion |
| Suggestion | a reader's new text for one section | Suggestion |
| Sundial, Tide | dynamic palettes | Palettes |
| Survey script | first look at a corpus | Survey script |
| Tag well | suggested concepts for a new problem | Bongard Atlas |
| Tally | visits and countries in the sidebar | Tally |
| Tally box | the count in The site box | Tally |
| Tally rule | what a page view adds | Tally |
| Tally Worker | counter for the static site | Tally |
| Text twins | each page as markdown | Doors |
| Tidy script | batch cleaning | Tidy script |
| Tools note | what a page draws on | Context line |
| Trail | where a page sits | Context line |
| Trowel | admin's in-browser editor | Trowel |
| Trowel desk | the /trowel/ page | Trowel |
| Trowel key | stored admin sign-in | Trowel |
| Trowel mark | edit link and admin line | Trowel |
| Turnover | the mirror puzzle's flipped shape | Captcha puzzles |
| Umbrella | a problem over problems | Bongard Atlas |
| Wander | a random door | Sensorium |
| Wayfinding | choosing before reading | Wayfinding |
| Weekly gathering | the friends workflow | Friends |
| Who's who | regulars of the old blog | Who's who |
| Worlds | the Forge's panel generators | Bongard Atlas |
| Write | new essay or wiki page | Trowel |
| Year lines | a few words under each archive year | Year lines |
| Year wheel | yearly hue (season papers; formerly the logo) | Almanac |
