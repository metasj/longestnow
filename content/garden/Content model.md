---
id: 9006
title: Content model
date: '2026-11-02'
updated: '2026-11-24'
tags:
  - design
---
Every page is one markdown file with a short header. The title and nearly everything else in it may change, and only a number, which nobody need look at, stays fixed.

| Field | Meaning | 
| --- | --- |
| `title`, `slug` | The present name and address. Former ones collect in `aliases` |
| `date`, `updated` | Posts are filed by `date`, and notes show both |
| `type` | `post` is dated and mostly left alone, and `note` is a page of the garden |
| `status` | A `draft` is seen only by those who have signed in |
| `tags` | Each tag has a page listing what carries it |
| `paper`, `banner` | One of three papers, or a pattern of one's own making |
| `llm` | `open` or `closed` to edits by language models[^llm] |
| `comments` | `open` or `closed` |
| `id` | The permanent number on which links and comments hang[^id] |

What may be written beneath the header, from links and margin notes to the size of a picture, is told in [[LN markdown]].

[^llm]: Posts are closed unless someone says otherwise, and notes are open. A section whose heading ends in `{manual}` stays closed either way, as [[Editing together]] explains.

[^id]: It surfaces only in the permanent link at the side of each page, and is the one thing that a rename or a [[Glossary#Fold|fold]] never touches.
