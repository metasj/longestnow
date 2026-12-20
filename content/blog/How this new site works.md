---
id: 9002
title: How this new site works
slug: how-this-new-site-works
date: 2026-11-08
updated: 2026-12-20
tags: [meta, design, comments, collaboration]
description: A folder of plain files goes in at one end, and a folder of still pages comes out at the other.
aliases: [How this site works, how-this-site-works, "A name is enough#A name is enough", "Points and accounts#A name is enough", "Comments, held and baked#Comments, held and baked", "Renaming is cheap#Renaming is cheap", "Rename is a first-order task#Renaming is cheap", "9009#A name is enough", "9004#Comments, held and baked", "9003#Renaming is cheap"]
paper: tide
author: mulch
---
A folder of plain files goes in at one end, and a folder of still pages comes out at the other. Nothing whatever is computed at the moment a reader arrives, which is the whole of the design and the reason the rest of it can afford to be small.[^static] What follows describes the parts in the order in which a build passes through them, for anyone who would rather understand a thing than trust it, and then the three habits the place was built around: that a name is enough, that comments are held before they are baked, and that renaming is cheap. The words for its parts, old and newly coined, are gathered in the [[Glossary]].

## The folder

Posts and notes are ordinary markdown files, each beginning with a short header. They may be written in Obsidian, or by a script, or by hand in whatever editor is nearest, and the folder opens as a vault without complaint. Links between pages are made with double brackets, as they are there. Every header follows the same shape, which is small enough to hold in the head:

![[Content model]]

## The core

The core reads the folder and writes down two things: an index of everything it has learned, and one fragment of finished text for each page. Because the index records which page points at which, the list of backlinks beside every page costs nothing further to produce. And because each fragment is kept until its source changes, a build disturbs only what has actually been touched.[^swap]

About appearances the core has no opinion at all. That is the business of a flavour, of which more in [[Flavours]].

## The pages

A single post, a month and a year are the same fragments set in different frames. The [November archive](/archive/2026/11/) is every post of that month laid end to end, and the year is every month, so that no page is ever written twice. Each tag has a page as well, listing whatever carries it. Essays live under `/e/`, the garden's notes under `/w/`, the projects under `/o/`, and whatever is simply dropped into the [Barn](/barn/) is served from `/barn/` as it came.

## The moving parts

Comments, edits and names need something awake to receive them. On the Mac where the site is tended, one small service takes what it is given, writes it down as files, and asks for a rebuild. On the public site, which is only files, two small doors stand in for it: the Gatehouse, which holds a stranger's comment until it has been read, and the Trowel, with which the keeper edits a page and saves it as a single commit. Were either switched off tomorrow, every page would go on reading exactly as before, and only the forms would fall silent. Their habits are the subject of the three sections that follow, and what has lately changed in them is noted, a day at a time, in [Recent changes](/changes/).

## A name is enough

An account here is a name, and nothing else unless something else is wanted. The box at the side of any page makes one in a single step, and a password may be added afterwards by anyone who expects to return from another machine.[^names]

With a name one may comment without solving a picture, edit any page in the garden, start new pages there, and read the drafts of posts not yet published. Signed out, one sees the site as a stranger or a search engine does, with no drafts in it. It is a low wall, set low on purpose while the place is small, and it can be raised by a course or two when the need arises.

### Roles

A few people are given more by name. A reviewer tends the queue, and may correct or remove comments. An author may write and publish dated posts, and change existing ones. An admin may do all of this and see who has lately joined. Everyone else suggests, and is thanked for it.

### The tally of a name

<details><summary>For the curious</summary>

Behind each name a small tally is kept, though it is shown nowhere but on one's own account page. Its only present use is to decide who may edit the garden, and joining is enough for that. It is a different thing from the [[Glossary#Tally|Tally]] of visits in the side column, which counts arrivals and remembers no one.

</details>

## Comments, held and baked

A comment here asks for no account and no confirming of addresses, and in exchange it does not appear until someone has read it. The two facts are joined at the root: holding everything back removes the reward for spam, and removing the reward for spam removes most of the reason for asking a stranger who they are.[^reward]

### What happens to a comment

1. A short strip of picture is shown, and one click in the right place answers it.
2. The comment is written down and marked as waiting, and no page shows it.
3. A reviewer reads it, and approves it, or mends a slip in it, or does neither.
4. Approval turns it into a file beside the post it answers, and the next build sets the comment into the page.

From then on it is part of the still page, read from the same store as the post it answers. Those who have given a name skip the picture, and a reviewer's own remarks are published at once.

### Speaking to particular words

A comment may be addressed to the whole page or to a few words of it. Select the words, and a small button offers to comment on them. The comment then quotes what it answers, and the words themselves are faintly underlined in the text, each lighting the other when pointed at.

### The pictures

There are five kinds at present, dealt at random, and each wants the pointer moved to one place and pressed once. There is a row of shapes of which one faces the wrong way, a little contour map with a single summit, and a wandering line with one highest point. There is a scatter of small coloured cubes, one of which is asked for by name. The hardest is a field of arrows with one still point, where the flow arrives from two sides and departs by the other two. Anyone who cannot see the pictures, or would rather not, may answer a plain question in words instead.

None of this would detain a machine built expressly to defeat it, and none of it needs to. The pictures are there to make this form unlike every other form on the web, and the waiting does the rest.

### Who tends the queue

A few named reviewers see what is waiting, and may approve, correct or remove a comment, including one already published. Suggested changes to posts wait in the same queue, whose keepers are described under [[How this new site works#A name is enough|A name is enough]].

## Renaming is cheap

A title is a guess, made before the thing it names has been written, and it is usually improved upon twice. The first time is when the writing is done and its real subject has emerged, and the second is when some reader remarks, kindly or otherwise, on what it was actually about. On most systems the address is welded to the first guess, and so the first guess is what the world goes on linking to forever.

Here the title is simply a field at the top of the page one is editing. Change it and save, and the address changes with it, while the old address and the one before that go on leading to the same place.[^under] Nothing further is asked of the person doing the renaming, who need never learn how it is done. This page is its own example: it was once called *How this site works*, and three shorter posts were folded into it as the sections above, each of their old addresses now opening at its own section.

### What cannot break

A link written under the old title still finds its page, because links are resolved through every name a page has ever had. The comments stay attached, since they were never filed under the title in the first place. Other pages that mention this one are quietly rewritten, so that their own text reads naturally under the new name.

### Old addresses

A post brought over from the old blog keeps the last part of the address it had there, so that whatever once pointed at it will find it again under `/e/`. The longer path it used to live at is remembered too, against the day when someone arrives by it.

## What is missing

<details><summary>Not yet built</summary>

Feeds, replies arriving from other sites, a history for each page, and a map of where readers have come from. The import of the old blog and the [Finder](/find/) have since been built, and the rest are on the plan.

</details>

How several people, or a patient machine, might tend one page between them is taken up in [[Editing together]]. For the general idea, [Wikipedia on static site generators](https://en.wikipedia.org/wiki/Static_site_generator) is as fair a beginning as any.

[^static]: The forms are the exception, since they must speak to the service or the Gatehouse. Reading never does.
[^swap]: The new site is assembled beside the old one and exchanged for it whole, so that no reader ever meets a page half written.
[^names]: On the public site, for now, a name is asked only at the moment of commenting, and remembered for that visit alone; accounts with passwords live with the service, and will follow it out.
[^reward]: A spammer who knows that nothing is published unread has little reason to try. Some will try regardless, which is what the queue is for.
[^under]: Beneath all this each page carries a number that never changes, and it is on this that the links and comments truly hang. It is kept out of sight, and surfaces only in the permanent link offered at the side of each page.
