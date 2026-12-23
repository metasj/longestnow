---
id: 9014
title: LN markdown
date: '2026-12-22'
updated: '2026-12-22'
tags: [meta, design]
description: The small dialect this site is written in, with its few additions to ordinary markdown and how a picture is given its size.
aliases: [LN md, Longest Now markdown]
---
Every page here begins as a plain text file, in the markdown that half the web now writes without thinking about it, and nearly everything one already knows of that habit holds: a blank line parts two paragraphs, asterisks lean on a word, a row of hashes raises a heading. Over that common ground lies a thin local soil, a handful of marks which ordinary markdown lacks and this place wanted, and it is only those that need describing. The header that sits above the text is another matter, and is set out in the [[Content model]]; what happens to the file afterwards is told in [[How this new site works]].

## The size of a picture

A picture is written as it is everywhere, and its size, if it needs one, goes in braces that touch its closing bracket:

```
![A dolphin](/media/years/2024-dolphin-still.png){size=medium}
![[years/2024-dolphin-still.png|A dolphin]]{size=40%}
```

| Size | How wide it stands |
| --- | --- |
| `small` | A third of the column |
| `medium` | Half |
| `large` | Three quarters |
| `full` | The whole column, stretched if need be |
| `40%` | Any share of the column, from 1 to 100 |
| `320` | That many pixels |

Where the field is called `width`, as in `{width=50%}`, it means the same thing. Only the width is ever asked for, and the height follows. A picture given no size keeps its own, and none, sized or not, may stand wider than the words around it.[^wide] A size that cannot be understood is left lying on the page in its braces, where whoever wrote it will trip over it first. Here is the dolphin that keeps the [quiet of 2024](/archive/2024/), small and then medium:

![[years/2024-dolphin-still.png|A dolphin blowing a ring, a third of the column wide]]{size=small} ![[years/2024-dolphin-still.png|The same dolphin, half the column wide]]{size=medium}

## Links between pages

| Written | Read as |
| --- | --- |
| `[[Mulch]]` | A link to the page of that name, or of any name it once had |
| `[[Mulch\|the heap]]` | The same link, under other words |
| `[[Glossary#Fold]]` | A link to one section of a page |
| `![[Content model]]` | The whole of that page, carried in and set as a quotation |
| `![[picture.png\|What it shows]]` | A picture from the media folder |
| `[changes](/changes/)` | An ordinary link, in which the first `/` is the root of this site |

A name with no page behind it is not an error but a [[Glossary#Wiki|wanted page]], shown faintly until somebody writes it.

## Notes in the margin

A footnote is written `[^name]` where it is wanted and `[^name]: …` further down, and goes to live in the left margin as one of the [[Glossary#Marginalia|marginalia]]. It is the right home for anything that would otherwise be a parenthesis.

## Hand-kept sections

A heading that ends in `{manual}` marks its section as kept by hand, and language models pass it by. [[Mulch]] has one, and [[Editing together]] explains the courtesy.

## Read on

A line holding only `<!--more-->`, with a blank line either side of it, is the place where a long piece may be cut. What comes after waits behind the words *Read on…* until someone clicks them, as the [[Glossary#Read on|Glossary]] tells. Only the first such line counts.

## Smaller things

Straight quotation marks are curled, and two hyphens become a dash. A bare web address becomes a link. Asterisks still lean on a word inside a `code span`, which lets a poem keep its spacing and its emphasis together. HTML may be written wherever markdown runs out, and is passed through as it stands.

## Other ways of saying how wide

The braces are a local answer to a question that markdown itself never settled, and several dialects have answered it differently. The first and the last are understood here as well; the rest are set down for whoever arrives from elsewhere with the habit of them.

| Written | Spoken by | In its favour, and against |
| --- | --- | --- |
| `![A](a.png){width=50%}` | [Pandoc](https://pandoc.org/chunkedhtml-demo/8.17-images.html), [GitLab](https://docs.gitlab.com/user/markdown/) | Takes shares as well as pixels, and has room for other fields, though here only `width` is heard |
| `![A](a.png){: width="50%"}` | kramdown, and so Jekyll | The same idea with a colon and more punctuation |
| `![A\|300](a.png)`, `![[a.png\|300]]` | [Obsidian](https://obsidian.md/help/embeds) | Shown as one writes, in that editor. Pixels only, and it borrows the place of the description |
| `![A](a.png =300x)` | [markdown-it-imsize](https://npmjs.com/package/markdown-it-imsize) and its kin | Brief, but elsewhere the picture fails to appear at all |
| `<img src="a.png" width="300">` | Everything | Understood wherever HTML is allowed, GitHub included. Long, and no longer quite markdown |

Ours takes its shape from the first and answers to either name: `size` is the house word, with sizes one can say aloud, and `width` is for a page that may one day travel. The braces show as plain text on GitHub, which knows none of these but the last.

[^wide]: Until the twenty-second of December 2026 a photograph three thousand pixels across was shown at three thousand pixels, and ran out under the side columns and off the edge of the page.
