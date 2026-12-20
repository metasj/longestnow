# The Gatehouse

Comments on the live site, which is static files on GitHub Pages. The Gatehouse is four routes on the
Tally Worker that take a comment and hold it; the admin approves it from the Trowel desk, which commits
it into the repository like any other edit. Glossary: "Gatehouse".

## How a comment travels

1. A reader opens a page whose header says `comments: open`. The page script (`theme/site.js`) finds no
   local service, sees `data-gate` on the page, and asks `POST /gate/challenge` for a puzzle.
2. A right answer to `POST /gate/puzzle` earns a *Gate pass*, good once and for two hours.
3. `POST /gate/comment` checks the pass, the caps and the text (`lib/gate.js`), and keeps the comment in
   the D1 table `gate_pending`. The reader is told it will appear once someone has read it.
4. On `/trowel/`, signed in, the admin sees *Comments waiting* (and the sidebar's admin line says how
   many). The Worker lets only a key that can push to the repository read the queue: it asks GitHub,
   remembers the answer for ten minutes, and keeps nothing.
5. Approving commits `content/comments/<page number>/<id>.md` and a Ledger line; a batch of approvals is
   one commit. Throwing away only tells the Worker to forget it. The Pages build bakes the
   approved comment into the page a minute or two later.

The comment file is the same one the local service writes (`status: approved`, `via: gate`, and the
anchor if the reader selected words), so the build treats both alike.

## What is kept, and what is not

- Kept until approved or thrown away: page number and address, the name given, the text, the selected
  words, the time. Nothing else.
- Never read or kept: the reader's address, browser, cookies. Request logs stay off (`wrangler.toml`).
- Used passes and missed puzzles (`gate_spent`) are kept three hours, then pruned.
- Without addresses there is no per-person limit. Instead the *Gate caps*: 200 waiting in all, 20 on
  any one page (`CAPS` in `lib/gate.js`). A flood fills the queue, it never reaches a page.

## Turning it on (once, about five minutes)

In `worker/tally/` on the Mac:

1. `npx wrangler d1 execute tally --remote --file schema.sql` adds the two new tables (the existing
   ones are untouched: every statement is `CREATE TABLE IF NOT EXISTS`).
2. `openssl rand -hex 24 | npx wrangler secret put GATE_SECRET` sets the key that seals puzzles.
3. `npx wrangler deploy`. The Worker now needs `nodejs_compat`, already set in `wrangler.toml`.
4. Push the site as usual. `site.json` already names `"gate"`; until step 2 is done the Worker answers
   "not set up yet" and the comment form stays a demonstration, so the order does not matter.

To check: open a page that takes comments, solve the puzzle, send a comment, then look at `/trowel/`.
To read the queue directly: `npx wrangler d1 execute tally --remote --command "SELECT * FROM gate_pending"`.

## Which pages take comments

Every essay and wiki page, old and new (SJK, 20 December 2026: wiki pages act as talk pages), unless its
header says `comments: closed`. The importer had marked all 1,332 old posts and 54 standing pages closed
because the frozen archive showed "Comments Off"; that line was taken out of each, and the importer no
longer writes it.

## Moderating down the list

The *Gate queue* on `/trowel/` is built to be worked through quickly, oldest first:

- One row per comment: name, page, time, the words it is on, the text, and small flags worth a glance
  (links, a web address as the name, the same text sent more than once, very long, all capitals).
- Keys: `j` / `k` (or arrows) move, `a` approve, `x` throw away, `u` undecided, `e` edit the text
  (Ctrl-Enter keeps it, Esc drops the edit), `Shift-A` approve every undecided one, `Enter` apply.
  The ✓ and ✗ on each row do the same with a pointer.
- Nothing is written while deciding; decisions wait in the tab. **Apply** puts every approval into one
  commit (the comment files and their Ledger lines), so a batch costs one build, then tells the
  Gatehouse to forget everything decided.

## Not yet

- Accounts, sign-in and members skipping the puzzle: these still need the local service.
- Suggested edits from readers: the same queue, next.
- Email to the admin when the queue grows.
