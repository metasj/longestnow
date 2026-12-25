# The Tide Table

*A proposal of Day 4 (2026-12-25), following [The Still](still.md). Nothing here is built yet, apart from three new [glossary](glossary.md) names: the Still, the Survey script and the Tidy script.*

The Still keeps what the river said, so no one need drink it twice. A tide table looks the other way: what comes in, when, and whose hands are ready for it. The site now has [essays](https://longestnow.org/e/), a [wiki](https://longestnow.org/w/), [comments](gate.md) and [projects](projects.md). Next it needs a rhythm, so that news, posts and projects arrive on their own schedule and leave SJ only the judging.

## One shape underneath: arrive, sort, judge, keep

Every new thing, whether a comment, an offered essay, a news item or a project folder, can walk the same four steps.

| Step | Who | What we have |
|---|---|---|
| **Arrive** | a form, a feed, a folder | [Gatehouse](gate.md), friends' feed, `projects/` |
| **Sort** | scripts, with Haiku for the doubtful | `survey.js`, `tidy.js` |
| **Judge** | SJ, in one place | the [Trowel](https://longestnow.org/trowel/) desk |
| **Keep** | a markdown page, linked and logged | Ledger, search, [the Still](still.md) |

So the architecture grows by adding doors to one hall, not halls:

1. **Cut the Seams first** (T-02). `lib/render.js` is where features collide, and both ideas below would add to it. One Opus design, then Sonnet builds.
2. **Then feeds out.** I find no RSS or Atom for the site itself. Essays, updates and the Daybook below should all be followable.
3. **Refresh the [state page](state.md).** It still speaks from Day 2, and every brief reads it.

## The Daybook: the Now, once a day

*A working name, yours to change.* A short page each morning at `/daybook/`, on what moved in the Now: Wiki × AI, the collaborative keeping of public knowledge, the long view.

- **Gather** with a script and no model, on a timer like the friends' feed. A short `sources.json` names each source, its feed and its terms.
- **First shelf to check:** Wikimedia Diff, the Signpost, Wiki Education, the Internet Archive blog, our [friends](https://longestnow.org/w/friends-feed/), and our own [recent changes](https://longestnow.org/changes/). I have not yet checked their feeds or licences.
- **Sift** with the Tidy script: repeats out, dates straight, oddities set aside.
- **Write** five to seven items, two lines each: what happened, and why it matters a long while from now. Each links to its source and to a wiki page where we have one.
- **Publish** only when you press. An unpressed day folds into the next, so silence costs nothing.
- **Keep** each cited link in the Internet Archive as it is published, so the Daybook archives while it reports.

[EigenTimes](https://eigentimes.com/) and [EigenHacks](https://eigenhacks.com/) stay as links until we find their terms. Email can wait: it brings a subscriber list to guard, where a page and a feed bring none. On our flat plan, gathering can run in GitHub Actions, but the writing should be a scheduled Claude task, since a model call from Actions would need a paid API key.

**First trial:** three issues written by hand from the gathered list, before any page is built. If you wouldn't read them, we change the sources, not the code.

## An open door for new posts

The Gatehouse already takes comments and section edits. Give it a third thing to take: **an offered post**.

- A page, *Write with us*, says what is welcome: a thing that should last, a correction to the record, a note from a project.
- The same puzzle and [nym](https://longestnow.org/w/glossary/#9013-nyms), a title, and room for a long markdown text.
- It waits in the same queue. *Accept* makes a draft essay or wiki page for a last polish.
- Then invite by name. I can draft a short note to a few friends and old [regulars](https://longestnow.org/w/whos-who/); you send it.
- Each Daybook issue ends *What did we miss?*, pointing at the same door.

This needs a larger size limit and a redeploy of the Worker, which is yours to press.

## Lighter judging

The desk already counts what waits and takes keys. Three small additions:

- **Sort before you see:** script marks for many links, repeated text and very long text, so the plain ones can pass as a batch.
- **One morning slip:** comments, offers, suggestions and Daybook draft, counted on one line at the top of the desk.
- **Stale edits become errands:** finish T-30, so a suggestion that no longer fits is handed to a thread, not lost.

No model decides what is published.

## Projects, handed out one at a time

Three projects are marked public (Bongard Atlas, Last Chance to See, Long Now dashboard). Most others are *in preparation*.

Each gets a **project card** in `projects/<name>/card.md`, a page you can fill in five minutes or dictate: one sentence of what it is, where the sources live, pictures and their rights, what is still private, and what *finished* means. Then one Sonnet thread per card, touching only that project's folder, returning a page and at most three questions.

I would start with **Wiki Context Protocol**, **Public AI Network** and **Wiki USA**, which already have pages written from your sources and sit closest to the Daybook's themes.

| Hand | Takes |
|---|---|
| Script | gathering, sorting, checking links, building |
| Haiku | the doubtful remainder, first-pass blurbs |
| Sonnet | pages, patches, the Daybook draft |
| Opus | the Seams, the shape of the Daybook and the door |
| SJ | what is true, what is public, push and deploy |

## The tides, in order

| When | Comes in | Needs from you |
|---|---|---|
| **This week** | commit what waits; refresh state; Seams; site feed | push |
| **Alongside** | three hand-made Daybook issues; three project cards | read, correct |
| **Next** | Daybook script and page; offered posts | name it; redeploy |
| **After** | morning slip; more projects; email if the Daybook earns it | taste |

## Three questions, when you like

1. **Daybook:** daily drafts that you publish when you wish (my choice), or weekly?
2. **Offered posts:** open to anyone past the puzzle (my choice), or by invitation first?
3. **Projects:** are WCP, Public AI and Wiki USA the right first three?

A yes to any one is enough to start it.
