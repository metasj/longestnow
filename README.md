# The Longest Now: prototype engine

A prototype, built to be argued with. A folder of markdown goes in; static pages come out.
One small service takes comments, edits and names; if it is off, the site still reads.

    ./run sj                                   # everything: installs on first use, builds, makes sj an admin, serves on :8080

The first run prints a password for the new admin account, once. After that `./run` alone is enough.
What it does, for running the steps by hand:

    npm install
    node bin/tln.js serve --admin sj           # builds content/ -> out/ and .preview/ (with drafts), then serves
    npm test                                   # optional; 49 tests against test/sample, not your content

On the web, once signed in: Write (a new post or wiki page), Drafts, Queue, People, and "Edit" on every page.
Renaming a page is the Title field on its edit page.

    node bin/tln.js new "A new post"                       # a draft; `publish` makes it live
    node bin/tln.js rename "Mulch" --title "Compost"       # title, address, file name, links, redirects
    node bin/tln.js adopt ~/notes --base 2000 --type post  # take in a folder of markdown, remembering its source
    node bin/tln.js sources ~/notes                        # what has changed upstream, here, or both
    node bin/tln.js write "Mulch" new.md --agent gardener  # an LLM edit; {manual} sections enforced
    node bin/fetch-archive.js --out archive --media        # copy the old blog from its archive; resumable
    node bin/import-archive.js ~/tln-original/archive      # archive -> content/ (posts, pages, comments, media); re-runnable, keeps numbers

## Where things are

    AGENTS.md                         how an LLM or agent should read and contribute (served at /agents.md)
    content/blog/, content/garden/    posts and notes; file name = title, so the folder opens as an Obsidian vault
    content/comments/<id>/            one file per comment: pending | approved | spam
    content/suggestions/<id>/         suggested edits, same queue; `butler:` marks whether an agent has processed one
    content/media/                    images, including page banners and side images
    content/projects/<short>/         one project each, shown at /o/<short>/: index.md plus its files, published as they are
    data/                             service state: accounts, visit counts, change log, adopted-source copies, signing secret

    lib/core.js       folder -> index + cached fragments. No templates, no service.
    lib/ops.js        every change as a file operation: create, publish, rename, edit, adopt, comments, suggestions
    lib/render.js     native flavour: index + fragments -> pages. Replace this file to change renderer.
    lib/puzzles.js    five one-click strip puzzles and one question in words; sealed answers, passes
    lib/projects.js   the showcase at /o/ and each project's landing page; see content/projects/_template/
    lib/anchors.js    ties a comment to the words it quotes, and marks them in the page
    lib/accounts.js   names, optional passwords, roles, the quiet points tally
    lib/service.js    routes: API calls, pages for members, static files
    lib/views.js      the pages the service draws itself (edit, drafts, queue, people, account)
    theme/            stylesheet, progressive-enhancement script, and patterns.js (page backdrops; also the /patterns/ tool)
    bin/fetch-archive.js   stand-alone, no dependencies: archive site -> archive/pages, archive/media, manifest.json

## Page header

    title, slug         slug is optional; former names collect in aliases
    date, updated, tags, description
    author              the primary author, shown on posts. Imported posts: sj. Posts about building the site: mulch
    type: post | note   or just put the file in blog/ or garden/
    status: draft       drafts are built only into the preview, which anyone signed in can read
    paper: tide | loam | moss   colour plus pattern; dealt by page number when unset
    banner, side        file names in content/media, shown faintly behind the page; banner replaces the paper's pattern
    layout: 1 | 3       stacked, or three columns with comments below
    llm: open | closed  notes default to open; a heading ending in {manual} is kept by hand
    comments: open | closed
    editors: [names]    restricts direct editing to these accounts
    id                  permanent number: 9000+ made here, 2000+ imported. Never shown on a page.

Addresses: /e/<slug>/ for posts (essays), /w/<slug>/ for notes, /t/<tag>/ for tags, /id/<number>/ as a permanent link.
`site.json` may set `"media": "https://..."` to serve images from another host once the repository outgrows Pages.
A markdown link that starts with / means the site root.

## Roles

    (anyone with a name)  comment without a puzzle; read drafts; at 10 points, which joining grants: edit the wiki
    author                write, publish and edit dated posts
    reviewer              work the queue; correct or delete comments
    admin                 all of the above, and see who has joined

## Known shortcuts

- No feeds, search, mentions, page history, image upload or visit map yet. Comments on selected words exist; replies to them do not.
- `sources` reports what needs merging; it does not merge.
- Account creation is not rate-limited. Puzzle state (spent passes, miss counts) lives in memory.
- Three posts whose slugs begin with `wp-` were skipped by the first fetch (fixed since); re-run the fetcher to pick them up, then the importer.
- Sample text and comments are placeholders.

## The import

`bin/import-archive.js` reads what the fetcher saved (`manifest.json`, `pages/`, `media/`) and writes:

    content/blog/*.md, content/garden/*.md   posts and the old standing pages; author sj, comments closed
    content/comments/<id>/*.md               the old comments and pingbacks, approved
    content/media/archive/                   images and files the old blog hosted
    content/import-map.json                  old path -> permanent number, so a re-import keeps every number
    content/old-redirects.json               old month, year, category and tag views -> their new pages

Posts are numbered from 2001 in date order, standing pages from 4001. Every old address answers twice,
as `/sj/<old path>` and `/<old path>`, each a redirect to `/e/<slug>/` or `/w/<slug>/`. A page saved under
two addresses (its canonical link says which is real) is imported once and keeps the other as an old path.

## Editing the live site: the Trowel and the Ledger

The live site is static, so the service's sign-in and Edit pages do not exist there. The **Trowel** takes their place
for the site's admin: open `/trowel/`, follow the link to make a GitHub fine-grained token (only this repository,
Contents: read and write, 90 days), paste it, and sign in. From then on every page shows "Edit this page". Saving
makes one commit to `main` that changes the page's markdown and appends a line to the **Ledger**, and the Pages build
republishes the site a minute or two later. The token stays in that browser (this tab only, unless "Remember" is
ticked) and is sent only to api.github.com. Titles and addresses are not changed there: use `tln rename`.
Before editing locally after a Trowel edit, `git pull`.

The Ledger, `content/ledger.jsonl`, is the changelog of page edits: one JSON line each, from every door (Trowel,
local service, command line, agents, accepted suggestions), with time, page, file, kind, who, which door, a note,
and lines added and removed. It is committed with the pages. It is not yet shown on Recent changes, which still
reads `data/changes.jsonl` (publications, comments, imports). Names of features are in `docs/glossary.md`.

## Publishing

`.github/workflows/pages.yml` tests, builds and deploys `out/` to GitHub Pages on every push to main.
`data/`, `out/`, `.preview/` and `content/suggestions/` are ignored and must never be committed.
