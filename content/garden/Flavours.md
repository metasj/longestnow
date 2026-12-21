---
id: 9008
title: Flavours
date: 2026-11-08
updated: 2026-11-22
tags: [design]
---
A flavour takes the index and the fragments that the core has prepared and turns them into pages. It decides how the site looks, and has no say whatever in what the site contains.

- **Native.** The templates and stylesheet that set this page. There is a sidebar, a column of text with a thin gutter for marginal notes,[^gutter] a column of context, and the comments running off to the right.
- **Astro.** The understudy. An Astro project can read the same index and render it with components of its own, should pages ever want moving parts or individual art direction.
- **Quartz.** Pointed at the bare folder for a quick look at the web of links. It knows nothing of comments or of renaming, and so is a way of seeing and not of publishing.

Any flavour may be held to the same test, which is whether it yields a page for every entry in the index and a redirect for every name a page used to have. See [[How this new site works]].

[^gutter]: This is one of them. It waits as a numbered mark beside its paragraph and opens as the paragraph comes up to be read; in a single column it drops to the foot of the page with the rest, as notes did in books. See [[Glossary#Marginalia|Marginalia]].
