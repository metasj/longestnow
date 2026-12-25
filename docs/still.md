# The Still

*A proposal of Day 2 (2026-12-23), with a first working version. Still, Survey script and Tidy script are in the [glossary](glossary.md) (SJ, 2026-12-25). What comes next: [The Tide Table](next-steps-2026-12-25-tide.md).*

A long thread is a river that must be drunk from the source each time you want a sip. This page is about keeping the sip: what [costs.md](costs.md) measured in dollars is taken apart here turn by turn, and answered with a cabinet of small, checked distillations that any thread can open without reading the river, whether the river is our own docs or a corpus we have never seen.

## Where the usage went

Read from the turn-by-turn records of seven threads (Projects, Quill, Sensorium, Bongard, nyms, folds, italics: $127.51 of the week's $315, 1,379 model steps). The shares weigh each token at its list price, since the [Claude Code docs](https://code.claude.com/docs/en/costs) say a plan's limits also draw on cached rereading at the cached rate. Anthropic does not publish the plan's exact formula, so take these as proportions.

| Share | What | Past context? |
|---|---|---|
| 22% | Rereading the thread's own history, at every step | yes |
| 17% | Rereading the standing preamble (instructions, tools, connectors), about 80,000 tokens at every step | yes, mostly the platform's |
| 25% | **Reheating**: the thread sat idle for over an hour, its cache expired, and the whole history was written again at forty times the price of a reread | yes |
| 17% | New material: files, tool results, patches | no |
| 12% | What the model wrote | no |
| 7% | Not itemised in the records (compactions, interrupted turns) | partly |

So about **65%** was past context, not 86%; the 86% counted new reading too. The surprise is the reheating. It happened 18 times, about 220,000 tokens and $1.75 each, and each time all we had done was come back after dinner.

### How near to ten

SJ set the target on Day 2: **aim for 20 first, then look again.**

- **By raw tokens, never.** Rereading is 97% of all tokens and will stay above 90% in any design, because every step resends what came before. It is also the cheapest thing we buy: one twentieth of the price of fresh reading.
- **As a share of what a thread uses, no.** The preamble alone keeps it near a third or more, and the share looks worse as everything else shrinks.
- **Against this week's total, yes.** For the same work, past context can fall from 65 parts in a hundred to about 20 on Opus with the rules below, about 14 if unused connectors are switched off, and about 7 to 10 if Sonnet does the building. These are estimates: they assume half the steps move to scripts and Haiku, and that threads stop near 130,000 tokens. T-59 will say whether they hold.

## What we can turn, and what we can't

| Ours | The platform's |
|---|---|
| How long a thread lives, and whether an old one is woken | When a project thread compacts itself (near 400,000 tokens; the setting for it [does not reach project threads](https://code.claude.com/docs/en/model-config)) |
| What is read, and whether a script or Haiku reads it first | The hour a cache lasts |
| Which model a thread or a helper runs on | The standing instructions and tools |
| Which connectors are switched on: each adds to every step | How a plan weighs one model against another, beyond list price |
| What is written down when a thread ends | |

By list price Haiku 5.5 costs a fortieth of Opus 5.6 to read or to write with, so long as a prompt stays under 100,000 tokens; past that it costs five times more, though still an eighth of Opus. All models share one weekly limit, and only Fable has a second of its own.

## The ladder

Every source is cut into sections. Haiku distils each section once; sections roll up into files, and files into folders, by the same step. Each distillation is stored under a hash of the text it came from, so an edit reawakens one section and the few summaries above it, and nothing else is ever read twice.

| Rung | What it holds | docs/ + lib/, today |
|---|---|---|
| Source | every word | 100,000 tokens |
| Dram | each section at a quarter of its length or less, with its exact quotations | 43,000 |
| File | one dram per file | 7,500 |
| Drop | one line per file: what it is, when you would need it | 1,000 |

Alongside each, Haiku names its **kind** (rule, decision, open, fact, code, data, log, prose). A brief leans toward rules, decisions and open questions, and away from logs.

### What resists compression

Some passages should travel whole. Three signs, and any one is enough:

1. **Haiku says so**: a poem, tight code, a table of values, an argument whose wording is the point. It can also mark single sentences to keep word for word.
2. **It will not shrink**: the dram comes out at more than 70% of the source.
3. **It fails the check twice.** A script compares every number, date, task, path, address and code name in the dram with the source, and refuses the dram if one is not there. Quotations must match exactly.

Of 218 sections here, 24 pass whole: 11 by the first sign, 7 by the second, 6 by the third. The check earned its keep on the first run, when it caught Haiku writing "41-80" where the source only said "the next 40".

### Does it hold?

- Haiku wrote 24 questions from six docs. A second Haiku answered them from briefs of about 1,500 tokens each, never seeing the docs, and got all 24 right.
- The harder test uses the table in [code-state.md](code-state.md), with that page hidden from the search: given only the kind of request, a 2,500-token brief named every file to open first for 16 of 17 kinds, and at least one for all 17.
- Not tested: a whole thread run this way from start to finish. The questions were also worded near the text, which flatters the first result.

## Using it

    node bin/still.js brief "T-02 Seams: split lib/render.js" --budget 2500
    node bin/still.js run          # distil what changed, with Haiku through Claude Code
    node bin/still.js stats

`brief` calls no model and takes a tenth of a second. It searches the sources, then gives each match the longest form worth its room, with line ranges for opening the original. `run` needs Claude Code signed in on the Mac. In a cloud thread, `plan` writes the waiting passages as batches for a Haiku helper, and `take` checks its answers. The cabinet is `~/Work/longestnow/still/`, outside the public repository; `docs/`, `AGENTS.md` and `lib/` are in it now.

### Rules for threads

SJ approved these on Day 2 and they stand in the project's instructions, with Sonnet 5.6 the default for new threads. In every one, take whatever tool is [cheapest and will do](#the-cheapest-hand-that-will-do).

1. **Open with a brief**, not with the docs: 2,500 tokens in place of 20,000 or more.
2. **Never wake a large sleeper.** If a thread has been quiet for an hour and holds more than about 120,000 tokens, its next ask goes to a fresh thread, which starts for about 40 cents instead of $1.75.
3. **Stop near 130,000 tokens**, at the next natural pause. Before ending, while the cache is still warm, write `still/threads/<date>-<name>.md`: what SJ asked, in SJ's words; what was decided; what is done, open and forbidden; which files. One page. The next brief will find it if given that folder.
4. **Scripts read first, Opus last.** Anything over about 5,000 tokens that a script cannot find, sort or copy may go to a Haiku helper that writes to a file and answers in a line. Give it only the files it needs and keep it under 100,000 tokens. Opus designs, and judges what comes back.
5. **Sonnet builds** against named files and tests; Opus takes what has no obvious shape.
6. **Send several small steps as one.** Each step rereads everything, so five commands in one call cost a fifth of the rereading.

## The cheapest hand that will do

A chore that comes back every day should not need a mind each time. Try, in this order: a script or command already in the repo; a new small script, once a chore has come round twice; a bare model call with no tools (as `still.js run` makes); a Haiku helper; Sonnet; Opus. Haiku is one rung among these, not the answer to everything.

Delegation has a floor. The Haiku helpers that built the first Still each reported 90,000 to 190,000 tokens, far more than their passages held, because every helper carries its own instructions and tools and rereads them at each step. Give a helper work big enough to repay that, and give small repeated chores to scripts.

Chores to watch, as likely candidates and not yet counted: moving files to and from the Mac, running tests and keeping only the failures, ticking tasks and taking the next T number, glossary upkeep (`bin/merge-glossary.py` already exists), and reading usage records into the cost ledger. Whoever does one twice writes it down under *Recurring task types* in [code-state.md](code-state.md).

## Large corpora

A library is known first by its catalogue. Nobody, manual or agentic, should read a corpus to find out what it is; [the Bongard import](bongard.md) and the blog import already worked this way, and this makes it the habit. The model writes the machine, and the machine reads the books.

1. **Ask the wrapper.** Before any download: the dataset card, an API's count and schema, the archive's listing, file sizes, licence, last change. Write down how many, how big, in what shape, and under what terms.
2. **Survey.** `node bin/survey.js <folder, csv, jsonl, json, tgz or zip>` prints one page: kinds and sizes, fields and how full they are, which could be a key, repeats, broken characters, a spread sample, and what reading it all would cost. On the 1,336 posts it took a quarter of a second, against 512,000 tokens to read them. Archives are listed, never unpacked.
3. **Open the sample**, about eight items across the range of sizes, plus whatever looked odd.
4. **Opus writes three things**: a schema, a transfer script that can stop and resume, and the checks (counts in and out, keys unique, ten records compared with their source).
5. **Pilot on a hundred, then run the rest unattended.** Small things first, large files in the background, media last and only if wanted. Work starts on the first slice while the rest arrives.
6. **Tidy by script.** `node bin/tidy.js text,entities,tags,dates,dedupe <in> <out>` handles the common chores. It never writes over its source, reports what changed, and sets aside what it is unsure of (is 03/04/2012 March or April?) in an exceptions file.
7. **Haiku for the remainder**: the exceptions, and labels no rule can give. Try fifty and check them before doing the rest.
8. **Distil what will be asked about**, not everything. The catalogue line for every item, drams for the parts in use, and the rest on first request.

| Size | Handling |
|---|---|
| under 30,000 tokens | read it, or distil it whole |
| to about 5 million | survey, script, Haiku on the parts that need judgement |
| beyond | survey, script, a sample; a database with an index, and a model only on exceptions |

A corpus gets a folder outside the public repository with its `SURVEY.md`, its script and its checks. Only the finished, licensed part comes through to the [Barn](state/sidebar-barn.md) or a [project page](projects.md).

## Not yet

- `bin/`, `theme/`, `worker/` and old thread histories are not distilled; the first `run` on the Mac will do the code (T-60).
- Nothing checks that a thread follows these rules; T-61 is the first look.
- `brief` matches words, not meanings. If it misses, name the file.
