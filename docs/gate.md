# The Gatehouse

Comments on the live site, which is static files on GitHub Pages. The Gatehouse is four routes on the
Tally Worker that take a comment and hold it; the admin approves it from the Gatehouse desk, which commits
it into the repository like any other edit. Glossary: "Gatehouse".

## How a comment travels

1. A reader opens a page whose header says `comments: open`. The page script (`theme/site.js`) finds no
   local service, sees `data-gate` on the page, and asks `POST /gate/challenge` for a puzzle.
2. A right answer to `POST /gate/puzzle` earns a *Gate pass*, good once and for two hours.
3. `POST /gate/comment` checks the pass, the caps and the text (`lib/gate.js`), and keeps the comment in
   the D1 table `gate_pending`. The reader is told it will appear once someone has read it.
4. On `/gatehouse/`, signed in, the admin sees *Comments waiting* (and the sidebar's admin line says how
   many). The Worker lets only a key that can push to the repository read the queue: it asks GitHub,
   remembers the answer for ten minutes, and keeps nothing.
5. Approving commits `content/comments/<page number>/<id>.md` and a Ledger line; a batch of approvals is
   one commit. Throwing away only tells the Worker to forget it. The Pages build bakes the
   approved comment into the page a minute or two later.

The comment file is the same one the local service writes (`status: approved`, `via: gate`, and the
anchor if the reader selected words), so the build treats both alike.

## Editing a comment while it waits

`POST /gate/comment` answers with the comment's id and a key (an HMAC of the id, never stored). The
browser keeps both in localStorage (`tln-held`), so the comment shows on its page, "held for review,
visible only to you", with an **edit** button, even after a reload. `POST /gate/amend {id, key, body}`
changes the text while it is still in `gate_pending`; once approved or thrown away the Worker answers
404 and the button goes. The kept copy is dropped once the built page carries the comment, or after 30 days.

## What is kept, and what is not

- Kept until approved or thrown away: page number and address, the name given, the text, the selected
  words, the time. Nothing else.
- Never read or kept: the reader's address, browser, cookies. Request logs stay off (`wrangler.toml`).
- Used passes and missed puzzles (`gate_spent`) are kept three hours, then pruned.
- Without addresses there is no per-person limit. Instead the *Gate caps*: 200 waiting in all, 20 on
  any one page (`CAPS` in `lib/gate.js`). A flood fills the queue, it never reaches a page.

## Turning it on (once, about five minutes)

In `worker/tally/` on the Mac:

1. `npx wrangler d1 execute tally --remote --file schema.sql` adds the new tables (the existing
   ones are untouched: every statement is `CREATE TABLE IF NOT EXISTS`).
2. `openssl rand -hex 24 | npx wrangler secret put GATE_SECRET` sets the key that seals puzzles.
3. `npx wrangler deploy`. The Worker now needs `nodejs_compat`, already set in `wrangler.toml`.
4. Push the site as usual. `site.json` already names `"gate"`; until step 2 is done the Worker answers
   "not set up yet" and the comment form stays a demonstration, so the order does not matter.

To check: open a page that takes comments, solve the puzzle, send a comment, then look at `/gatehouse/`.
To read the queue directly: `npx wrangler d1 execute tally --remote --command "SELECT * FROM gate_pending"`.

## Signing in (passkeys)

Moderators sign in at `/gatehouse/` with a passkey (Face ID, Touch ID or a device PIN). The Worker holds the
one key to the repository, as a GitHub App installed on it alone, and makes each save a commit under
`content/`, never anywhere else. A session lasts 60 days (`SESSION_DAYS` in `worker/tally/keys.mjs`, or a
Worker var of that name). Code: `worker/tally/keys.mjs`; tables `gate_keepers`, `gate_invites`,
`gate_sessions`. Tests: `test/keys.test.js`, and the browser walk `npm run e2e`.

- **Joining:** an owner makes an invitation on the desk (good once, seven days) and sends the link.
- **Leaving:** an owner presses Remove; that person's sessions end at once.
- **Undo:** *Recent saves* on the desk puts a commit's files back as they were, unless they changed since.
- **Spare key:** a GitHub token that can push still signs in, and can invite and remove.
- **What to watch:** a moderator can edit project pages, which may carry their own HTML and scripts. Invite
  only people you would trust with that.

### Turning passkeys on (once)

1. Make the GitHub App from this [filled-in form](https://github.com/settings/apps/new?name=longestnow-gatehouse&url=https://longestnow.org&public=false&webhook_active=false&contents=write).
   Press *Create GitHub App*. Note the **App ID**, press *Generate a private key* (a `.pem` downloads),
   then under *Install App* install it on `longestnow` only.
2. In `worker/tally/` on the Mac:

       npx wrangler d1 execute tally --remote --file schema.sql
       npx wrangler secret put GH_APP_ID          # type the App ID
       npx wrangler secret put GH_APP_KEY < ~/Downloads/longestnow-gatehouse.*.private-key.pem
       npx wrangler deploy

   Then delete the `.pem`.
3. Commit and push the site.
4. At `/gatehouse/`, signed in with your token, find *Site moderators*, invite yourself with *an owner* ticked,
   open the link and save your passkey.

## Which pages take comments

Every essay and wiki page, old and new (SJK, 20 December 2026: wiki pages act as talk pages), unless its
header says `comments: closed`. The importer had marked all 1,332 old posts and 54 standing pages closed
because the frozen archive showed "Comments Off"; that line was taken out of each, and the importer no
longer writes it.

## Moderating down the list

The *Gate queue* on `/gatehouse/` is built to be worked through quickly, oldest first:

- One row per comment: name, page, time, the words it is on, the text, and small flags worth a glance
  (links, a web address as the name, the same text sent more than once, very long, all capitals).
- Keys: `j` / `k` (or arrows) move, `a` approve, `x` throw away, `u` undecided, `e` edit the text
  (Ctrl-Enter keeps it, Esc drops the edit), `Shift-A` approve every undecided one, `Enter` apply.
  The ✓ and ✗ on each row do the same with a pointer.
- Nothing is written while deciding; decisions wait in the tab. **Apply** puts every approval into one
  commit (the comment files and their Ledger lines), so a batch costs one build, then tells the
  Gatehouse to forget everything decided.

## Suggestions

Stage 1 of editing for everyone (SJK, 20 December 2026). On the live site, "Edit, or suggest an edit"
(or "Edit this page" on a wiki page) turns on suggest mode, unless the reader is signed in to the
Gatehouse, whose admin is sent to the desk as before.

- The page's markdown is fetched from raw.githubusercontent.com (the article's `data-src`), split at
  its `#` headings outside code fences, and paired with the rendered headings by order and words. If
  they do not pair, the whole page is one section.
- A pencil by each section, or a double-click on it, opens its markdown in place: the text, a line for
  what changed and why, a name, the usual puzzle, Send and Cancel (Esc).
- `POST /gate/suggest` takes `{post, page, source, section, heading, base, body, summary, author, pass}`.
  `source` must be a `.md` under `content/blog/` or `content/garden/`; `base` is the section as the
  reader saw it, and must differ from `body`. Held in `gate_suggest`; the caps count it with comments.
- In the Gate queue it is an *edit* row with the change line by line; the same keys work, and `e` edits
  the proposed text. Apply reads each page at the branch head and swaps `base` for `body` only where
  `base` occurs exactly once; otherwise the row is marked *stale* and stays, undecided. Approved
  Suggestions go into the same single commit as approved comments, each with `updated:` set and a
  Ledger line (`kind: edit`, `via: suggestion`, `by` the reader, `note` naming the approver).

After deploying this version: run step 1 above again (it adds `gate_suggest`), then `npx wrangler deploy`.

## The Quill: the admin's edits

SJ, 30 December 2026: each save is a commit, and there is always a way back into editing. This replaces the
queued edits of 21 December; the Gate queue now holds readers' comments, suggestions and notes.

- Signed in to the Gatehouse (a key in this browser), essays and wiki pages open in edit mode by themselves:
  the pencils stand by the headings at once, and double-click or a pencil opens that section's markdown in
  place, with no puzzle. **Save** commits it. **Hide pencils** leaves a quiet "edit" link, and double-click
  still works.
- Everywhere else on a project (its `/o/<short>/` page, standalone pages such as `/o/bongard/atlas/`,
  restored old sites), double-click any run of words other than a link or control: it becomes editable in
  place. Ctrl-Enter (or **Save**) commits it, Esc drops it. A small note in the corner says the page can be
  edited. `lib/projects.js` adds the script to a project's own HTML pages when `site.json` names `"gate"`;
  it does nothing without a Gatehouse key, and fetches the Gatehouse only when something is saved.
- A Quill edit searches the project's folder (`content/projects/<short>/`): its `.md`, `.html` and `.js`
  files (not `data/`) at the branch head, and swaps the old text for the new where it is found exactly once,
  first as the browser gave it, then with HTML's escapes undone. Text a script builds from data or numbers
  (the Explore count, say) is not in any file as shown: that save is refused, and says so.
- Each save writes a Ledger line (`via: quill`). Edits queued before this change are applied as before.

## Not yet

- Accounts, sign-in and members skipping the puzzle: these still need the local service.
- Admin and original-author editing of a section in place, with images: the same editor, committing
  straight away (next, SJK 2026-12-20). Live multi-cursor editing of wiki pages: later.
- Email to the admin when the queue grows.
