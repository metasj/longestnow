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

## Who sees projects now

Since 20 December 2026 projects are kept for those signed in (today, the admin, through the Trowel).
For everyone else the Projects link is hidden, `/o/` sends them to the front page, and nothing on the
site speaks of the list. Each project's page opens by its address; unfinished ones are left out of search
and marked `noindex`. This hides; it does not protect: the repository is
public and the files are at their addresses. `"projects": "public"` in `site.json` opens them to all.

## Locked projects

A project can sit behind a password, which works on GitHub Pages where `.htaccess` does not. Its
source stays outside the public repository, in a folder of the admin's own (such as
`~/Work/longestnow/projects/<short>/`, holding `index.md` and its pictures). Then, on the Mac:

    node bin/tln.js lock ~/Work/longestnow/projects/<short> --password '...'

That renders the folder to one page, folds the pictures in, and seals it with AES-256-GCM under a key
drawn from the password (PBKDF2-SHA256, 600,000 rounds). Only `content/projects/<short>/index.md`
(the title and `locked: true`) and `locked.json` (the sealed page) enter the repository. Readers type
the password on the page and it opens in their browser; it is never sent anywhere. A locked page is
open to anyone with the password, signed in or not, and is never indexed.

- **To edit:** change the private folder, run the same command again (the password is remembered in
  `data/locks.json`, which never leaves the Mac), then commit and push.
- **To change the password:** run it with a new `--password`. Anyone with the old one is locked out.
- **To hide the title too:** put `public_title: A locked project` in the private `index.md`.

### A whole web folder

A folder with an `index.html` and no `index.md` is locked as a site of its own: every file is sealed
by itself under a name that says nothing, with a sealed manifest of paths. When a reader's password
opens the manifest, a service worker (`theme/lock-sw.js`, installed at `/o/<short>/lock-sw.js`) serves
`/o/<short>/site/...` by fetching each sealed file and opening it in the browser, sound ranges
included. The password box sits under the title and tagline; Open with the field empty goes in with the key this device kept, and the small "Relock" under the field forgets it.

Large sites keep their sealed files out of the repository, on a public Cloudflare R2 bucket (they are
unreadable without the password). For Last Chance to See (`~/Work/last-chance/web`, 712 MB):

    npx wrangler r2 bucket create longestnow-locked
    npx wrangler r2 bucket dev-url enable longestnow-locked      # prints https://pub-….r2.dev
    npx wrangler r2 bucket cors set longestnow-locked --file docs/r2-cors.json
    node bin/tln.js lock ~/Work/last-chance/web --short last-chance --password '…' \
      --out ~/Work/longestnow/sealed/last-chance --base https://pub-….r2.dev/last-chance/
    bin/r2-upload.sh ~/Work/longestnow/sealed/last-chance longestnow-locked/last-chance

The upload is quick with rclone (one process, 32 files at once; about a minute for 712 MB). Once:
make an R2 API token in the Cloudflare dashboard (R2, Manage API tokens, Object Read & Write, this
bucket only), then `brew install rclone` and

    rclone config create r2 s3 provider Cloudflare access_key_id <id> secret_access_key <secret> \
      endpoint https://<account-id>.r2.cloudflarestorage.com acl private no_check_bucket true

Without that remote the script falls back to wrangler, about a file a second. Either way a stopped
run can be started again and skips what is already up.

Then commit and push as usual: only `content/projects/last-chance/` (the public page and the sealed
manifest) enters the repository.

A locked site can keep a public page of its own. Write `content/projects/<short>/index.md` by hand,
with `locked: site` and the usual context, background, tags and related links; `tln lock` leaves it
as written and only adds `locked.json` beside it. The page then reads like any project page, with
the password box under its tagline (and "Not yet sealed" until the lock is run).
It is open to all and never indexed, and nothing from inside the sealed site is shown on it. A page
without a body, or one `tln lock` wrote itself, is still the bare password page. To edit, change the folder, lock again (the password and `--base` are remembered,
so `node bin/tln.js lock ~/Work/last-chance/web --short last-chance --out ~/Work/longestnow/sealed/last-chance`
is enough), and upload again. Locking again is incremental: files whose bytes have not changed keep
their sealed copies and names, and only new or changed ones are sealed, under new names, so a one-line
fix uploads one file to the bucket (the new manifest is in `locked.json`, which goes with the commit). Old seals
are cleared from the sealed folder, and rclone's sync clears them from the bucket. A new password
reseals everything.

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
