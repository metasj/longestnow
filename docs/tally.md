# The Tally

Visits to the site and the countries they come from, shown in The site box in the right-hand column
(home page and Recent changes); every page counts. Page views and the privacy note are in its hover:

> 6,812 visits from 74 countries
> 🇺🇸 2,301 🇬🇧 611 🇩🇪 402 …

## What is counted, and what is not

- **Page views** (`views`) and **views of each page** (`p:/e/slug/`): one for every page shown.
- **Visits** (`visits`): the first page of a browsing session in one tab. The page script remembers
  "already counted" in `sessionStorage`, which the browser forgets when the tab closes. No cookie.
- **Countries** (`c:US`, ...): one for every visit, from the country of the connecting address.
  Unknown countries and Tor exits are `XX`, shown as 🌐 and not counted in "from N countries".
- **Never kept**: the address itself, the browser's user agent, the referring page, any identifier.
  The country is looked up by Cloudflare (`request.cf.country`) before our code runs; the Worker
  never reads the address. Request logs are turned off in `wrangler.toml`.
- **Not counted**: readers with Global Privacy Control or Do Not Track on (they still see the Tally),
  anything whose user agent looks like a robot or a script, and requests from other sites (they may
  read the Tally, not add to it).

The counts are honest, not tamper-proof: someone determined could inflate them with a script that
pretends to be a browser on our site. Without keeping addresses there is no way to stop that, and
the trade is deliberate.

## Parts

- *Tally box*: any `<div class="tally">` (today, in The site box), filled by `theme/tally.js`;
  hidden until there is something to show. Moved out of the left sidebar 2026-12-20.
- *Tally rule*: `lib/tally.js`, the one rule for what a hit adds (`additions`) and what a reply says
  (`summary`). Shared by both counters below.
- *Tally Worker*: `worker/tally/`, a Cloudflare Worker with one D1 table, for the static site on
  GitHub Pages. Free tier: 100,000 requests and 100,000 row writes a day, which is room for roughly 30,000 page views a day.
- *Service tally*: `POST /api/tally` on the site's own service (`tln serve`), keeping the same
  counters in `data/tally.json`. Used when `site.json` names no Worker.

## Wiring

`site.json` gets `"tally": "https://tally.<your-subdomain>.workers.dev/"`. The build writes it into
each page as `data-tally`; without it, the page asks the site's own service at `api/tally`.

The reply to `POST` (body `{"path", "visit", "count"}`) and to `GET /?path=` is:

    {"views": 19040, "visits": 6812, "page": 37, "countries": [["US", 2301], ["GB", 611], ...]}

## Deploying the Worker (once, about ten minutes)

Deployed 2026-12-20 at `https://tally.wwsjd.workers.dev/`, which `site.json` names. The steps below
are for a fresh deploy or a second copy.

Cloudflare now prefers its newer `cf` command line (https://developers.cloudflare.com/cf/); the
`wrangler` commands below still work, and `npx wrangler` says how to move to `cf` when it starts.

1. Make a free Cloudflare account at dash.cloudflare.com. The domain can stay at Namecheap.
2. In `worker/tally/`: `npx wrangler login`, then `npx wrangler d1 create tally`, and paste the
   `database_id` it prints into `wrangler.toml`.
3. `npx wrangler d1 execute tally --remote --file schema.sql`
4. `npx wrangler deploy`. It prints the Worker's address, `https://tally.<subdomain>.workers.dev`.
5. Put that address in `site.json` as `"tally"`, commit and push. The next deploy turns it on.

To start the count again from zero: `npx wrangler d1 execute tally --remote --command "DELETE FROM tally"`.
