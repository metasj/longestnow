# The curator: design spec

*Draft, 19 December 2026. What ships now is the finder (part 1); the rest is the plan it is built to grow into.*

## What the curator is

Every visitor to longestnow.org meets the same host: part master of ceremonies, part proselyte, reference librarian, seneschal, context protocol officer, conversational partner and guide for the perplexed. Its work is to help each visitor:

1. **find their place**: where they are, what this site is, what is near what they came for;
2. **feel welcome**: greeted as a newcomer or recognised as a returning reader, never pestered;
3. **find a reason to come back**: something unfinished, something new since last time, someone to talk to;
4. **discover what they want**: through a few good questions rather than a form;
5. **track their progress**: what they have read, tried, made, bought, asked or promised, and what is left.

It lives in one place on every page (the right-hand edge), it is always one key away, and it stays quiet unless asked or unless it has something genuinely useful to say.

## Principles

- **One key, every page.** `/` or `Cmd-K` (`Ctrl-K` off the Mac) opens it from anywhere; `Esc` puts it away. The tab on the right edge is the same door for pointers and touch.
- **Progressive enhancement.** Every page reads fine without the curator. Without scripts, the Find link goes to `/find/`, which still works.
- **The reader's data stays with the reader.** The trail, progress and preferences live in the browser (`localStorage`) until the reader chooses to sign in. Nothing is sent to a server just because a page was read. An account, when there is one, is the reader's own copy of their progress, which they can export or delete.
- **Quiet by default.** It does not open by itself on a first visit. It may *slide a short note into view* at most once per visit, only for something specific (a reply to your comment, the next part of a series you are reading), and it remembers a dismissal.
- **Obeys `AGENTS.md`.** When it gains a voice, the curator is an agent like any other: it can read the whole site, may tend open garden pages, and proposes everything else through the review queue. It never approves comments, publishes drafts or touches `data/`.
- **Says where things come from.** Every answer it gives links to the pages it drew on.

## The panel and its modes

The curator's panel is a sheet on the right, up to 31rem wide (the whole screen on a phone), over a faint scrim. It has one input at the top and a body below. The modes share the panel:

| Mode | What it does | Status |
|---|---|---|
| **Find** | Spotlight-style search over posts, wiki notes, `/o/` projects, tags and sections. | **Shipped** |
| **Welcome** | What the panel shows with nothing typed: where you were, projects, newest, places. | **Shipped (first version)** |
| **Ask** | A conversation: questions about the site answered from its own pages, with links. | Planned |
| **Annotate** | Marginal notes on the page being read: related posts, later corrections, "you read the sequel". | Planned |
| **Progress** | Your trail, collections, series and quests: what is done and what is next. | Planned |
| **Errands** | Closing loops elsewhere on the site: the shop, a comment awaiting reply, a gift request. | Planned |

The input decides the mode: plain words search; a question (`?`, or starting with *who, what, why, how, where, when*) offers to ask; `>` opens commands (`> dark theme`, `> random post`, `> show my trail`).

## Part 1: the finder (shipped)

**Files.** `theme/curator.js`, `theme/curator.css`, `lib/search.js`; the build writes `out/search-index.json` and `out/search-text.json` after everything else, so it sees every page. Tests are in `test/search.test.js`.

**Catalogue.** Two files, so the first answers do not wait for the full text:

- `search-index.json` (about 410 KB, 145 KB compressed): for every entry its kind, title, address, date, tags, former names, comment count and a line of description.
- `search-text.json` (about 1.4 MB, 580 KB compressed): the plain text of each post, note and project, fetched in the background after the index.

The catalogue is fetched the first time the panel opens, or when the pointer moves over a Find control, never on a plain page view.

**What it finds.** Published posts and wiki notes (drafts are left out), sections (Home, Archive, Wiki, Tags, Recent changes, About, and Projects once `/o/` exists), tags, and projects. A project is any page at `out/o/<name>/index.html` (it is described by its own `<title>`, `<meta name="description">` and `<meta name="keywords">`), or any entry in `index.projects` if the build adds one.

**Ranking.** Every word typed must appear somewhere. Each word scores by where it is found (title 10, former name 6, tag 5, description 2, full text 1) and how (whole word, start of a word, inside a word). The last word may be a prefix, so results come while typing. Words of one or two letters count only as whole words. The whole phrase in a title scores more, and an exact title most of all. Places and projects get a small lift, and so, very slightly, does recent work. Case, accents and curly quotes are ignored.

**Keys.** `/` and `Cmd/Ctrl-K` open it (and `Cmd-K` closes it again). The arrow keys (or `Ctrl-N`/`Ctrl-P`) move, `Enter` opens, `Cmd/Ctrl-Enter` opens in a new tab, and `Esc` clears and then closes. Focus stays inside the panel while it is open and returns where it was afterward.

**Other ways in.** `/find/?q=words` opens the panel with a query, so search can be linked to. On the page for a missing address, the curator reads the address and offers a few likely pages ("Perhaps one of these").

**The trail.** Each page view adds `{address, title, time}` to `tln-trail` in `localStorage` (the last 40). The empty panel shows "Where you were". This is the seed of progress tracking, and it never leaves the browser.

**Handle for later.** `window.curator` exposes `open(query)`, `close()` and `find(query, n)`.

## Part 1b: the concierge (shipped 20 December 2026)

Before the plain results, the panel now answers three kinds of query itself. There is no model behind it yet.

- **Requests for things.** "stickers", "I want a shirt" or "where can I get an Internet in a Box?" list matching items from `content/curator/errands.json` under *You can get*, each with its way to get it: a store link, *Shop opening soon: ask for one*, *Ask for one as a gift*, or *Free to print*. Naming a kind of goods (sticker, shirt, button, poster, mug...) or a buying word counts as asking. When nothing fits, it offers *Ask SJ for it*. Asking opens the Feedback box with the request already written, so it reaches SJ through the same Tally route as feedback.
- **Questions.** A query ending in `?` or starting with who, what, why, how... gets an *Answer*: the sentence from the best few pages that holds most of the question's words, with its page, and *Ask SJ directly*.
- **Commands.** `>` lists commands: random post, dark, light or automatic theme, feedback, projects, forget my trail.

`errands.json` was made from the shop prototype's item list and should be replaced by the shop's own items once the shop is in tln. Real conversation (Part 3) still needs a model and a server-side endpoint.

## Part 1c: more results, and exact phrases (Day 1, 22 December 2026)

- **Paging.** After the first 40 results a last row offers *Show the next 40* (Enter or a click), and does so again until the list ends. Each page gets a heading (*Results 41–80*), the selection moves to the first new result, and Page Up and Page Down jump ten rows. A new query starts again at 40.
- **Exact phrases.** Words in quotes, straight or curly, must appear just so, as one run of text: `"how now"` finds only pages that hold *how now*, never *how* here and *now* there. The rest of the query is still searched word by word, so `"free culture" harvard` means that phrase plus that word. Case, accents and curly apostrophes are still ignored, but punctuation inside the phrase counts. A phrase in a title ranks highest, then in a former name, a tag, the description, and the text (a little more for each repeat, up to five).

### How phrase search stays cheap and static

What is built: the browser already holds the plain text of every page (`search-text.json`, 1.4 MB, 580 KB compressed, fetched after the panel first opens), so a phrase is a plain substring scan over it. That is about 1,400 `indexOf` calls a keystroke, a few milliseconds, and the build adds nothing.

When the text outgrows one file (say past 5 MB compressed, about four times today), the options in order of cost are:

1. **Shards by year.** Split `search-text.json` into one file per year; words search the small index as now, and a quoted phrase fetches the year shards (in parallel, newest first, results arriving as each lands). No new index, and only phrase searches pay.
2. **A positional word index.** The build writes, for each word, the pages and word positions where it occurs, sharded by the word's first two letters. A phrase fetches the shards for its words and keeps pages where the positions run in order. Downloads stay small (a few shards per query) at the price of a larger build output.
3. **Trigram filter, then check.** The build lists, for each three-letter run, the pages that contain it; a phrase intersects its trigrams' page lists to a few candidates and then fetches only those pages' text to confirm. Good for substrings inside words as well.

The recommendation is to keep the single file until it is too big, then move to shards by year, which needs no new index format.

## Part 2: welcome and place-finding

- **First visit**: no pop-up. The tab carries a small dot once; opening it shows a three-line introduction to the site and three doors: *the blog*, *the garden*, *the projects*.
- **Return visit**: "Welcome back. Since you were here on 3 March: 4 new posts, a reply to your comment, the bagel slicer page changed." Computed in the browser by comparing the trail's last visit with `changes/` and the catalogue's dates.
- **Place on the page**: a line at the top of the panel saying where this page sits ("Post 14 of 22 tagged *wikipedia*, 2011; 3 pages link here"), with next and previous within the series, tag or year.
- **Arrivals from elsewhere**: a referrer from an old blogs.harvard.edu address gets a one-line note that the blog has moved and old links keep working.

## Part 3: Ask (the conversational panel)

The butler already planned in `AGENTS.md` (`tln-butler`) becomes the curator's voice.

- **Retrieval first.** Questions are answered from `search-index.json`, `search-text.json`, `site-index.json` and the fragments, by the same ranking as the finder, then a model writes a short answer with the pages it used as links. If nothing on the site answers, it says so and offers the closest pages.
- **Where it runs.** The static site cannot hold a model key. The question goes to the site's service (`lib/service.js`) at `/api/ask`, which calls the model with the retrieved passages and a standing brief, and streams the answer back. Without the service the Ask mode is hidden, and Find still works.
- **Standing brief.** Who the site's author is and what the site is for, the voice of the house (long, unhurried sentences, no bullet points in prose), and the rules of `AGENTS.md`. It never invents quotations, dates or links.
- **Limits.** A per-visitor rate limit, no memory of a conversation on the server beyond the session unless the reader signs in, and a visible "this is an automated guide" line.
- **Turning talk into work.** "This page has a mistake" becomes a suggestion in the review queue; "I want one of those" becomes a shop errand (Part 6).

## Part 4: Annotate

The curator may add notes in the right margin of the page being read, the same visual language as the marginalia `site.js` already draws on the left.

- **Kinds**: *related* (a later post on the same subject), *since* (a correction or update written after), *context* (who or what a name is, from the wiki), *yours* (you commented here, or saved this).
- **Source**: computed at build time from links, backlinks, tags and dates into `fragments/<id>.notes.json`, so they cost nothing at reading time. Model-written annotations are proposed through the review queue like any other edit and appear only once accepted.
- **Restraint**: at most three on a page, off on a phone unless asked for, and a "hide notes" toggle that is remembered.

## Part 5: Progress

What "completion" means depends on the reader, so progress is made of small, explicit things:

- **Trails**: what you have read (already recorded), shown by year and tag, so you can see what you have not yet explored.
- **Series and collections**: a post can belong to a series (`series:` in its header); the curator shows "3 of 7 read" and offers the next.
- **Quests**: a project page in `/o/` can declare steps (read the paper, try the demo, print the poster, order the cutter); the curator ticks them off as you do them.
- **Saved**: a star in the panel keeps a page or project in your shelf.
- **Promises**: things you said you would do on the site (reply, review a suggestion, collect a gift).

All of this is in `localStorage` as `tln-progress` until the reader signs in. Signed in, it syncs to their account (`data/accounts`), and they can export it as JSON or delete it.

## Part 6: Errands, and the shop

The swag shop is a single front end that finds out what a visitor wants and closes the loop, often by sending them to another store. The curator is its front door: "I want a bagel cutter" or "how do I get a Public AI sticker?" opens an errand in the panel with the related items, where to get them, and the next step. Errands are part of the visitor's progress until they are done.

## Part 7: Context protocol

The curator should be as useful to a visiting agent as to a visiting person.

- `/agents.md` already states the rules. Add `/curator.json`: what the curator can do, its endpoints (`search-index.json`, `search-text.json`, `/api/ask`), and their terms.
- Serve the same catalogue over an MCP server (search, read page, list projects), so an assistant elsewhere can cite the site accurately.
- The curator can tell a reader when a page has been tended by an agent, using the change log.

## Visual language

- A right-edge tab, half out of sight until pointed at; on a phone, a round button at the bottom right.
- The sheet takes the page's own paper and ink, so it follows the theme and the page's paper.
- Movement only to say something happened: the sheet slides in, a note slides into the margin. Everything is still under *reduced motion*.
- Small capitals for labels, the site's serif for everything else, keys shown as `kbd`.

## Measures of success

- Searches that end in a click, and how far down the click was.
- Searches that found nothing (kept as a list of wanted pages, as the wiki already does).
- Returning visitors who open the panel, and what they do first.
- For Ask: answers whose links were followed, and "this did not help" reports.

All counted in aggregate, without identifying a reader.

## Open questions for SJ

1. Should the curator have a name and a face (a monogram, a figure), or stay an unnamed function of the site?
2. Is a gentle once-per-visit slide-in welcome, or should it only ever appear when called?
3. Which model and budget for Ask, and should it run on the existing service or a separate one?
4. Should progress be shareable ("my trail through the Il Gattopardo project")?
