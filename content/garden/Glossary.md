---
id: 9013
title: Glossary
date: 2026-12-20
tags: [meta, design]
description: The words this site uses for its own parts, old and newly coined, each with a line on where to find it.
aliases: [Terms, Terminology]
---
A place that is being built in the open needs words for its own parts before it has finished making them, and so names are coined here a little ahead of need, the way a path is named before it is paved. This page gathers them, alphabetically, each with a sentence or two on what it is and where it lives. How the parts fit together is told at length in [[How this new site works]]; the keeper's fuller notes, with files and status, are in `docs/glossary.md` in the [repository](https://github.com/metasj/longestnow). Any word missing here is a wanted entry, and the garden is open to whoever would add it.

## Account

A name, and a password only if one is wanted: see [[How this new site works#A name is enough|A name is enough]]. On the public site a name is asked only when commenting, and remembered for that visit; the fuller account, with roles and a small private tally of its own, lives with the service on the keeper's machine and will follow it out.

## Almanac

The three colours of the logo, read off the clock: a year wheel of hue that turns once round the seasons, a small sway within each day, and a breath of colour that swells with the full moon. Every visitor sees the same reading at the same moment, so the logo drifts slowly and together everywhere.

## Archive

The blog's twenty years and more, set out by [year and month](/archive/), each a single long page with its posts in full. Its side list is the *Calendar*, with a count beside each year and month and only the year being read left open, so that it fits on one screen.

## Barn

The open door for files. Whatever is dropped into the `barn` folder beside the site is published at [/barn/](/barn/) as it came: a page of HTML as written, markdown set in the site's own frame, an image or a PDF as itself, and a folder without an index as a plain listing. One script, `barn.js`, does the carrying. It was briefly to have been the Shed.

## Captcha puzzles

The small pictures a commenter answers with one click instead of proving their humanity to a stranger's satisfaction: a shape facing the wrong way, a single summit, a still point in a field of arrows, a cube of a named colour, a *Turnover* (one shape among five that has been flipped, not merely spun), and, on gusty days, arrows jostled off their course. Each says how hard it is, from one to six, and any of them can be swapped for a plain question in words.

## Curator

The site's host, a key away on every page (press `/`). For now it is the *Finder*, which searches every post, note and project by title, tag or phrase; in time it is meant to welcome, to point, and to answer.

## Dials

The three small buttons at the foot of the side column, *Theme*, *Columns* and *Text*, set on one line in three faintly different whites. Pointing at one shows what it is set to; pressing it moves to the next setting, with a sound so slight that most will never notice it, a brief shimmer or a far-off roll of thunder.

## Exchange

The swag shop, renamed an exchange because it also takes gifts, offers and things to borrow. Planned for `/x/`, and not yet open.

## Feedback

"Feedback welcome!" at the foot of the side column opens a small box over the page, so that a thought can be sent without leaving what prompted it. Nothing about the sender is kept but the page they were on and, if they gave one, their name.

## Fold

What happens when one page is gathered into another as a section: its old title and address go on working, and open at the section that now holds it. [[How this new site works]] is folded from four posts, and wears the seams in its header.

## Garden

The undated half of the site, where notes are never quite finished and anyone who has given a name may tend them. Its index is the *Wiki*. The other half, dated and left more or less alone once written, is the blog.

## Gatehouse

Where a stranger's comment waits. The public site is only files and cannot take a comment itself, so a small gate beside it holds each one, unread by anyone else, until the keeper approves it from the *Trowel*; then it becomes a file beside the post it answers, and the next build bakes it into the page. See [[How this new site works#Comments, held and baked|Comments, held and baked]].

## Ledger

The changelog of edits to pages, one line for each, committed with the pages themselves so that the record travels with the site. Every way of editing writes the same line.

## Marginalia

The notes that live in the left margin. A footnote written the ordinary way, `[^name]` in the sentence and `[^name]: …` beneath, rests beside its paragraph as a thin numbered mark, and opens when that paragraph comes up into the part of the window where one reads, or when a hand passes over it; a click pins it open. In a single column, or with scripts turned off, the notes gather at the foot of the page, as footnotes always have. They are where an aside goes when it is worth keeping but would break the stride of the sentence that prompted it.[^gutter] [[How this new site works]] keeps several; so do the [[Flavours]] and the [[Content model]], and any [project](/o/) or [Barn](/barn/) page may.

## Papers

The faint backgrounds behind each page, three of them, drawn at build time from a seed. A page may choose one; otherwise its number chooses, so that neighbours differ and nothing is left to chance. New ones can be drawn with the [pattern maker](/patterns/).

## Permanent link

An address of the form `/id/<number>/` that follows a page through every change of title, and through being folded into another. It is offered in the side column of every page, under *This page*.

## Projects

The showcase at `/o/`: one landing page for each project, with its context and background, a demo where there is one, and its papers, posters, images and poems. A project is a folder, and is updated by dropping files into it.

## Recent changes

What has lately been [written, renamed, imported or said](/changes/), the newest first. Among the entries is the *Site update*: one line a day, when something about the site itself changed in a way a reader would notice, with links to the parts that changed.

## Snug

The house rule for space: white space used sparingly and with thought, no lines that hold one lonely item, and as much as possible on one screen. Asides go into a hover, or, in prose, into the margin as *Marginalia*, not onto the page.

## Tally

The count of visits, and of the countries they come from, in the side column of the home page. Nothing that could tell one visitor from another is kept, and those who ask not to be counted are not. Not to be confused with the private tally behind an *Account*.

## Trowel

The keeper's editor on the live site, at `/trowel/`. Signed in once with a key to the repository, it saves each edit as a single commit, writes the *Ledger* line in the same breath, and holds the *Gatehouse* queue for moderation.

## Wiki

The *Garden*'s own [index](/wiki/): every note with its backlinks, the most linked, the wanted pages that exist so far only as names, and the former addresses that still lead somewhere.

[^gutter]: Like this one. The sidebar scrolls away with the top of the page, and that is what leaves the margin free; a note will not open by itself while the sidebar is still beside it.
