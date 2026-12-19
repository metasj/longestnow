---
id: 9002
title: How this site works
date: 2026-11-08
tags: [meta, design]
description: A folder of plain files goes in at one end, and a folder of still pages comes out at the other.
paper: tide
author: mulch
---
A folder of plain files goes in at one end, and a folder of still pages comes out at the other. Nothing whatever is computed at the moment a reader arrives, which is the whole of the design and the reason the rest of it can afford to be small.[^static] What follows describes the parts in the order in which a build passes through them, for anyone who would rather understand a thing than trust it.

## The folder

Posts and notes are ordinary markdown files, each beginning with a short header. They may be written in Obsidian, or by a script, or by hand in whatever editor is nearest, and the folder opens as a vault without complaint. Links between pages are made with double brackets, as they are there. Every header follows the same shape, which is small enough to hold in the head:

![[Content model]]

## The core

The core reads the folder and writes down two things: an index of everything it has learned, and one fragment of finished text for each page. Because the index records which page points at which, the list of backlinks beside every page costs nothing further to produce. And because each fragment is kept until its source changes, a build disturbs only what has actually been touched.[^swap]

About appearances the core has no opinion at all. That is the business of a flavour, of which more in [[Flavours]].

## The pages

A single post, a month and a year are the same fragments set in different frames. The [November archive](/archive/2026/11/) is every post of that month laid end to end, and the year is every month, so that no page is ever written twice. Each tag has a page as well, listing whatever carries it.

## The one moving part

Comments, edits and names need something awake to receive them, and so there is one small service. It takes what it is given, writes it down as files, and asks for a rebuild. Were it switched off tomorrow, every page would go on reading exactly as before, and only the forms would fall silent. Its habits are described in [[Comments, held and baked]] and [[A name is enough]], and the reason a title may change without anything breaking is the subject of [[Rename is a first-order task]].

## What is missing

<details><summary>Not yet built</summary>

The import of the old blog, feeds, search, replies arriving from other sites, a history for each page, and a map of where readers have come from. All are on the plan, and none is in this model.

</details>

How several people, or a patient machine, might tend one page between them is taken up in [[Editing together]]. For the general idea, [Wikipedia on static site generators](https://en.wikipedia.org/wiki/Static_site_generator) is as fair a beginning as any.

[^static]: The forms are the exception, since they must speak to the service. Reading never does.
[^swap]: The new site is assembled beside the old one and exchanged for it whole, so that no reader ever meets a page half written.
