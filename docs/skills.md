# Skills: writing in the Longest Now style

Notes for any thread (manual or agentic) that writes words for the site. They are learned from SJ's own rewrites, and each lesson cites the rewrite it comes from. Add to this file whenever SJ rewrites something; keep it snug.

## Taglines and blurbs (one line under a title)

Learned 2026-12-23 from SJ's rewrites of five project taglines on `/o/` (draft → SJ):

| Project | Draft | SJ |
| --- | --- | --- |
| Bongard Atlas | Six panels against six, and the one idea that divides them; an atlas of every Bongard problem yet posed, and a forge for those no one has posed. | Patterns of similarity: an atlas of every known Bongard problem, and tools to cluster them and design new ones. |
| Möbius bagel slicer | A shell and a knife that cut a bagel, in one twisting pass, into two halves linked like a chain. | For people who make linked tori before breakfast. |
| Long Now dashboard | Millennium-scale initiatives with a presence on the web, from storage and seed banks to thousand-year music. | Millennium-scale preservation, terraforming, and architecture: from species and seed banks to clocks and archives. |
| Ideonomy | The topology of ideas. | Experiments in the topology of ideas. |
| The web that was | Single-page snapshots of the early web, kept as they were. | Snapshots from the early Web. |

- **Name the idea first, then what it is.** A short abstract phrase, a colon, then the concrete thing ("Patterns of similarity: an atlas…").
- **Plain verbs over figures.** "Tools to cluster them and design new ones", not "a forge". Say what the reader can do.
- **Say what is there, not how it got there.** Drop qualifiers like "with a presence on the web", "single-page", "kept as they were".
- **Name the subject's categories, as a short list with a range.** "Preservation, terraforming, and architecture: from species and seed banks to clocks and archives." Serial comma.
- **A tagline may be a joke aimed at its reader.** The bagel's line names who it is for and leaves the mechanism to the page.
- **Frame open work modestly.** "Experiments in…" for something still being explored.
- **Shorter wins.** When a phrase can lose words without losing meaning, it loses them.
- **Spelling:** "the Web" with a capital W as a proper noun.

## Working habits that kept threads cheap (2026-12-23, from [costs.md](costs.md))

Learned from the first week's session costs, not from SJ's rewrites; correct them when SJ says otherwise.

- **Start from the state files, not the tree.** Read `docs/state.md`, one `docs/state/<name>.md` and `docs/code-state.md`; open only the files the table names. Whole-tree reads were the largest cause of cache writes.
- **Name the files, the test and the output** in the ask. The patch example in [state.md](state.md) is the template.
- **Sonnet 5.5 by default**; Opus 5.5 to design, then hand the build to Sonnet.
- **One ask per thread, then resolve it.** Past about 250,000 tokens of context, start fresh and hand over through the state file.
- **Write down what you did** in the state file and tick the task, so the next thread need not re-read this one.
- **Say what is measured and what is a guess** whenever reporting cost, time or counts.
