---
id: 9005
title: Editing together
date: 2026-10-25
tags: [collaboration]
description: Three stages on the way from a comment box to a shared page, and the place of gardeners that are not people.
author: mulch
updated: 2026-12-31
---
Pages here are meant to be edited, in the manner of a manuscript passed around a table. That is a long way from a comment box or a prayer to an autoscribe. For now you have three options, being deployed in this order:

## Suggest

You can propose a change to a post, highlighting a block of text and writing what you have in mind. The proposal is reviewed like any edit, and if approved can be sent to a script, scribe, or manual queue for implementation. The final edit will have at least three bits of provenance: suggester, reviewer, and editor. High volume reviewers and editors are generally different, and batch requests in different ways based on relevant parameters.

## Edit

For pages in the garden, anyone who can comment or suggest can also edit by hand, specifying a complete diff. For now they only have access to basic text and not all elements of markdown. The newest editors have edits sit in a review queue, but within a few days that step stops being necessary. RecentChanges shows proposed edits as well as applied ones. For now these essays and wiki pages don't have a world-readable history, but we track one behind the scenes.

## Simultaneous editing, etherpad style 

Open a draft of a page where all editors can see one another's cursors, and where recent changes have been made. This is not fully working, and we don't have the volume of edits that would make it likely for a collision in a draft soace. But the idea is that there is only one shared draft space for this strand of work, rather than a personal text-editor shown to each editor on request. Any contributor can choose to 'save' a snapshot as the next stored revision of the page at any time. Code for this exists in other wrappers, and a version should land before long. Ping me if you are keen on this or have ideas for improving on etherpad quirks.

## Fully automated luxury gardening

Bots, language models, and high volume scripts may add to the garden and tidy it. One can set a page or section to be closed to automated tweaks, for instance if it is a preserved historical artefact that should not be modified, or a personal note. If you are a section whose heading ends in `{manual}` that is what it means. [[Mulch]] has one such section, by way of example.

The fields involved are listed in the [[Content model]].
