# Projects (/o/)

The showcase at `longestnow.org/o/` lists projects made outside the blog. Each has a landing page at
`/o/<short>/`, modelled on the "Selected Projects" of baulab.info: what it is, where it came from,
the paper or poster, a demo where there is one, images, and related work.

## How a project is kept

A project is a folder, `content/projects/<short>/`. The short name is lower case, digits and
hyphens; a folder named any other way (such as `_template`) is skipped. The folder holds `index.md`,
a YAML header and then markdown, plus anything else the project needs. Every file except `index.md`
is published as it is at `/o/<short>/<file>`, so a project is updated by dropping files in.

| Header field | What it does |
| --- | --- |
| `title`, `tagline`, `year`, `tags` | Shown on the showcase and the landing page |
| `status` | `draft` keeps it off the public site (the editors' preview still shows it); any other value is shown as a note, such as "in preparation" |
| `order` | Lower comes first on `/o/` |
| `thumb` | The showcase picture; without one, a pattern is drawn from the short name |
| `hero` | A picture across the top of the landing page |
| `paper`, `poster`, `demo` | A file in the folder or an outside address; each gets a button. A poster that is a picture is shown; a demo that is a page of the site is shown in a frame |
| `links` | More buttons, `{label, href}` |
| `images` | A gallery, `{src, caption}` or plain file names |
| `related` | Other projects by short name, pages of the site by address, or outside addresses |
| `background`, `banner`, `side` | The page's paper and faint images, as for other pages |
| `stage` | Planned, not read by the build yet: see below |

Code: `lib/projects.js`, `theme/projects.css`; tests in `test/projects.test.js`. The build writes
`out/o/projects.json` for search.

## Stages and who sees them (planned, not for v1)

From SJK, 2026-12-19. Each project has a **stage**, on Wikipedia's quality ladder, and the stage
decides who may see it. Every project starts as a stub.

| Stage | Who sees it | Listed on `/o/` for |
| --- | --- | --- |
| stub | the admin only | the admin |
| start | contributors, standing score s > 100 | contributors |
| C, B, A | members, s > 10 | members |
| good, featured | everyone | everyone |

What this needs before it can be built:

- A reader's standing score *s*, and the sign-in that carries it to a static page. Neither exists on
  the live site yet (the Trowel signs in the admin only).
- A rule for what a hidden page does at its address: a "not yet" page or a plain 404. A page at a
  known address on GitHub Pages can be fetched by anyone, so true hiding means leaving it out of the
  public build and serving it some other way (the preview, or the Gatehouse).
- Whether `status: draft` folds into `stage: stub`, so there is one switch, not two.

Until then `status` is the only switch: `draft` is hidden, anything else is public.
