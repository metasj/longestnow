---
# Copy this folder to content/projects/<short>/ (lower case, digits, hyphens) and it appears at /o/<short>/.
# Every other file in the folder is published beside the page, at /o/<short>/<file>.
title: Project title
tagline: One sentence on what it is.
title_sup: ""            # optional tiny superscript after the title on its page (e.g. D)
year: 2026
status: draft            # draft keeps it off the public site; anything else is shown as a note (e.g. in preparation)
stage: stub              # planned, not yet read by the build: stub, start, C, B, A, good, featured (docs/projects.md)
order: 100               # lower comes first on /o/
thumb: thumb.jpg         # the showcase picture; leave out to have one drawn
hero: hero.jpg           # a picture across the top of the page
paper: paper.pdf         # each of these gets a button; files here or outside addresses
poster: poster.png       # a picture is also shown on the page
demo: demo/index.html    # a page here is shown in a frame
links:
  - { label: Code, href: https://github.com/... }
images:
  - { src: images/one.jpg, caption: What this shows }
related:
  - leopard                                  # another project, by short name
  - /e/some-post/                            # a page of this site
  - { href: https://example.org, label: Elsewhere, note: why it is related }
tags: [design]
---

## Context

What it is and why it exists.

## Background

Where it came from.[^aside]

[^aside]: Asides go in footnotes like this one. On the page each waits in the left margin, beside the paragraph that cites it.
