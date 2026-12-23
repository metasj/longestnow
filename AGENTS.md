# Notes for agents

You are welcome here. This file tells an LLM or other agent how to read, cite and contribute to
The Longest Now without breaking anything or anyone's trust. It is served at `/agents.md` and lives
at the root of the repository. If something here conflicts with a person's direct instruction
from the site's maintainer, the maintainer wins; otherwise treat these as rules.

## What this place is

A blog and a wiki in one folder of markdown.

- `content/blog/`: dated posts. Written by named authors. **Closed to you by default.**
- `content/garden/`: wiki notes. Undated, never finished. **Open to you by default.**
- `content/comments/`, `content/suggestions/`: what readers have said and proposed. Read-only for you.
- `content/media/`: images.
- `data/`: accounts, visit counts, the change log. Never read or write here.
- `out/`: the built site. Never edit it; it is replaced on every build.

Every page is one file: a YAML header, then markdown. Links are `[[Page title]]`; `![[Page title]]`
transcludes a page; `[^1]` footnotes become marginal notes (Marginalia, in `docs/glossary.md`): use them for asides on blog, wiki and project pages, in place of parentheses that break a sentence's stride. A link in ordinary markdown that begins
with `/` means the site root. A picture takes a width in braces that touch it, `![What it shows](/media/pic.png){size=medium}`
(`small`, `medium`, `large`, `full`, `40%`, or pixels). The whole dialect is described at `/w/ln-markdown/`.

## Reading

- Prefer the files to the HTML. `out/site-index.json` lists every page with its title, address,
  links, backlinks and comment counts; it is the fastest way to find your way around.
- Refer to a page by its title or its address (`/e/slug/` for posts, `/w/slug/` for notes).
  Each page also has a permanent number in its header (`id`); use it in tools, not in prose.
- Quote sparingly and link to what you quote.

## Writing: what you may and may not do

1. **Garden pages (`type: note`) with `llm: open`** — you may edit. This is the default for notes.
2. **Any page with `llm: closed`**, and every dated post unless its header says otherwise — you may
   not edit. Propose a change instead (see below).
3. **Sections whose heading ends in `{manual}`** — kept by hand. Leave them byte-for-byte as they are,
   heading included, down to the next heading of the same or a higher level. An edit that changes one
   is refused whole.
4. **Headers** — do not change `id`, `date`, `author`, `aliases` or `llm`. To retitle a page use the
   rename operation, which keeps old addresses working; never rename a file by hand.
5. **Never** approve, edit or delete comments or suggestions, change accounts or roles, or publish a
   draft. Those are people's decisions.

Make every edit through the guarded door, under your own name, so that it is logged as yours:

    node bin/tln.js write "<page>" new-body.md --agent <your-name>

`new-body.md` holds the full new text of the page without its header. The command refuses the edit
if the page is closed or a hand-kept section was touched. Then run `npm test`.

## Proposing instead of editing

Where you may not edit, leave a suggestion: a file in `content/suggestions/<id>/` with the proposed
full text, `status: pending`, your name as `author`, a one-line `summary`, and `butler: unparsed`.
A reviewer sees it as a diff and accepts or rejects it. Do not apply your own suggestions.

## How to write here

- In marks and in the manuals for using this site, visitors and edits are more **manual** or more **agentic** (or
  automated), by degrees, never "human" and "non-human". Existing posts, notes and comments keep their own words: do not
  change "human" in them.
- Add what is true and sourced; say what you are unsure of. Do not invent quotations, dates, people
  or links. A wanted page (`[[Like this]]`, with nothing behind it) is better than a made-up one.
- Keep the page's voice. Garden prose here runs to long, unhurried sentences; do not flatten it into
  bullet points, and do not leave commentary about your own edit in the text.
- Small, frequent, explicable changes. One purpose per edit; say what it was in the commit or summary.
- Link generously to other pages by title. Do not add outside links you have not opened.
- Leave people's names, private details and anything from `data/` out of pages.

## The butler (planned)

A resident agent, `tln-butler`, will answer questions about the site, turn readers' feedback into
proposed diffs, and tend garden pages on a schedule. It starts as retrieval over `site-index.json`
and the fragments, with a standing brief, and nothing more elaborate. It obeys this file like any other agent, and
its edits to anything but open garden pages go through the review queue.

## If in doubt

Do less, and leave a suggestion saying what you would have done.
