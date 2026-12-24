# What the work cost (Day -4 to Day 2)

A review for SJK on 2026-12-23 (Day 2), covering the sessions that ran from 2026-12-19 to this afternoon. Written so the next round can spend less for the same result. Companion to [state.md](state.md) (what is open) and [skills.md](skills.md) (how we write and work).

## The short answer

- **Measured: about $315** of reported session cost across 36 sessions: $282 in 27 working threads and $32 in 9 coordinator sessions. Two sessions were still running when I read them (the showcase thread and one coordinator), so the real total is a little higher.
- **Almost half the thread spend sits in five long threads** ($139 of $282): the Projects showcase ($41), Quill and the roadmap ($33), Sensorium with Random and riddles ($27), the site-guide merge and sidebar ($19), and the Bongard Atlas ($19).
- **What drives cost is length, not difficulty.** A thread bills for re-reading everything said so far on every turn, and for each new file, patch and tool result it takes in. Nine small single-purpose threads cost $1 to $3.50 each, $21 together. The five long ones cost $139.
- **Model choice matters more than anything else we control.** Opus 5.5 threads were 89% of thread spend ($251 of $282). From the two Sonnet 5.5 threads I could see, Sonnet cost about half as much for the same tokens.

## What is measured, estimated and unseen

| Kind | What | Source |
|---|---|---|
| **Measured** | Cost, input, output, cache-read and cache-write tokens, model and reply count for each of 36 sessions | The session records the platform keeps (`cost_usd` and `usage`), read on 2026-12-23 ~19:20 UTC |
| **Estimated** | Per-token rates and the split of cost into cache writes, cache reads and output | My own fit across 25 sessions; it matches each session's reported cost within $0.12, but it is a fit, not a price list. About $8 per million cache-written tokens, $0.19 per million cache-read, $21 per million output, same for Opus 5.5 and 5.6. Uncached input is ignored (small). |
| **Estimated** | "Sonnet costs about half of Opus" | Only two Sonnet threads exist (this one and the italics patch); both land near 0.5 of what the Opus rates would give for their tokens |
| **Estimated** | The topic groups below | My own sorting of threads by what they did |
| **Not seen** | Whether `cost_usd` is what you are billed. It looks like list price. Your plan (subscription or metered) and the five-hour limit are the platform's; one session showed the limit as "allowed", not over | Not visible to me |
| **Not seen** | The "Keep localhost site running" thread (its record is gone); sessions before 2026-12-19 03:54 UTC (the 18 Dec prototype, runbook and early planning); claude.ai chats outside this project; the Docs and artifact tools; your own Mac time | |
| **Not seen** | Cost by day. Sessions span days and only a total is kept | |

## By thread (reported cost, USD)

| Thread | Model | Cost | Replies |
|---|---|---|---|
| Build /o/ project showcase pages (running) | Opus 5.5 | 40.71 | 21 |
| Plan site roadmap, then Quill | Opus 5.5 | 32.71 | 11 |
| Sensorium, Random, riddles | Opus 5.5 | 27.18 | 10 |
| Site-guide merge, sidebar, logo | Opus 5.5 | 19.35 | 11 |
| Bongard Atlas | Opus 5.5 | 18.98 | 11 |
| Admin login and page editing | Opus 5.5 | 17.61 | 6 |
| Blog migration, launch, puzzles | Opus 5.5 | 17.01 | 13 |
| Swag shop | Opus 5.5 | 15.77 | 15 |
| Curator | Opus 5.5 | 14.97 | 9 |
| Velociraptorz restore | Opus 5.5 | 8.31 | 11 |
| Tally, who's who, layout, Last Chance, Wander, live-site check, year archives, puzzle table | Opus 5.5 or 5.6 | 5.0 to 7.2 each (8 threads, $48) | 1 to 21 |
| Nym, fold, sized images, logo colours, margin notes, thumb tabs, human to manual | Opus 5.5 or 5.6 | 1.4 to 3.4 each (7 threads, $15) | 1 to 4 |
| This thread (state docs) | Sonnet 5.5 | 2.95 | 5 |
| Italics, Recent Changes patch | Sonnet 5.5 | 1.01 | 3 |
| Coordinators (9, effort low) | Opus 5.5 / 5.6 | 32.36 | |

By topic (threads only, $282): writing, editing, comments and puzzles $90; look and feel $65; projects, restorations and Bongard $74; Exchange and Curator $31; counter, who's who and deploy checks $19; state docs $3.

## The drivers, in order

1. **Cache writes, about half of spend** (17.6 million tokens in threads). Every file read, tool result, screenshot and patch is written into the thread's memory once, and again after each compaction. Threads that read big files, whole state docs or tarballs, or looked at pages repeatedly, wrote the most. The Quill and showcase threads also compacted, which rewrites the memory.
2. **Cache reads, about 40%** (537 million tokens). Each turn re-reads the whole thread. A thread of 300,000 tokens re-reads 300,000 tokens per turn; long threads with many replies compound.
3. **Output, about 14%** (1.9 million tokens). Patches typed through the model: Sensorium 219k, showcase 239k, Quill 217k, Bongard 188k tokens.
4. **Model.** 89% of thread spend was Opus 5.5; the new Opus 5.6 threads cost about the same per token.
5. **Continuing a thread past its job.** The costliest threads kept taking new asks (showcase, Quill, Sensorium). Resolved short threads cost a tenth as much.
6. **Coordination, 10%.** Coordinators ran at low effort and were cheap per session; there were nine of them because each new day started a fresh one.

## What to do with this tonight

These are proposals; the first three are already the rules in [state.md](state.md).

1. **Sonnet 5.5 is the default** for edits, renames, wording, docs and patches against named files with tests. Opus 5.5 only for design (Seams, search phrase index, anything touching more than three files in `lib/`). If the other $251 had run on Sonnet at half the rate, the saving would be near $100; a realistic share, since some threads were design work, is $30 to $60.
2. **Name files and tests in the ask** (see the patch example in [state.md](state.md)); this stops whole-tree reads, the biggest cache-write source.
3. **One ask per thread, then resolve it.** Start tonight's round as new threads by task number. Keep a thread alive only while its own task is open; past about 250,000 tokens of context start a fresh thread with the state file as the handoff.
4. **Ask a thread to read `docs/code-state.md` first** (T-23 builds the cheap prompt rewriter that does this).
5. **Keep a running ledger.** After each round, add a line to the table above (thread, model, cost). The platform reports it; a thread can read it with the session record, as this review did.

Open question for SJK: whether the reported cost is what you pay. If you are on a flat plan, the useful number is the five-hour limit rather than dollars, and long Opus threads are what hit it.

## Later the same day

SJ is on a flat plan with limits. [still.md](still.md) reads seven of these threads turn by turn and corrects one thing above: more than half of the cache writes there were not new reading but old history written again after an idle hour. It also lowers the thread-length advice from 250,000 tokens to about 130,000.
