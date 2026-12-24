---
title: Bongard Atlas
tagline: "Patterns of similarity: an atlas of every known Bongard problem, and tools to cluster them and design new ones."
year: 2026
status: public draft
order: 1
public: true             # finished: indexed, named in llms.txt, marked PUBLIC
thumb: thumb.png
demo: atlas/index.html
links:
  - { label: Open the Atlas, href: atlas/ }
  - { label: The encyclopedia (OEBP), href: https://oebp.org }
  - { label: Its concepts, href: https://oebp.org/concepts.php }
  - { label: Its meta problems, href: "https://oebp.org/search.php?q=keyword%3Ameta" }
related:
  - ideonomy
  - /e/generalized-claim-meaning-worthiness/
  - /e/in-eternal-rhyme-as-cyberiad-draws-nigh-a-tiny-lem-shrine/
  - /find/
  - { href: "https://huggingface.co/datasets/LouisJalouzot/BongardProblems", label: The OEBP mirror, note: "the panels and concepts the Atlas reads, CC BY 4.0" }
tags: [puzzles, perception, taxonomy, ideonomy]
---

## Context

A Bongard problem is a quiet argument in twelve pictures. Six panels stand on the left and six on the right, and some single idea (a triangle against a quadrilateral, a spiral that winds one way against one that winds the other, a picture of the problem itself against an empty frame) is true of every panel on one side and of none on the other. The solver's task is to see it; the setter's harder task is to find an idea that can be seen, and to draw it so that nothing else gives it away.

The **Atlas** gathers the [On-Line Encyclopedia of Bongard Problems](https://oebp.org), 850 of its problems (762 with their panels) and the 352 pages it keeps for its concepts and keywords, from Mikhail Bongard's first hundred (1967) to the hundreds added since by Hofstadter, Foundalis, Fairbanks, Crabbe and others, and lays them out in rooms. **Explore** shows every problem on its own six-and-six template, its rule veiled if you like, with a **stranger trial** that lifts two panels out for you to put back. The **Sky** is the encyclopedia's concept graph: two hundred concepts as stars, coloured by their **families** (number, shape, place, touching, surface, sameness, symmetry, the imagined, motion, logic, self-reference), joined where they keep company more often than chance would. **Clusters** gathers problems by **kinship** with no hand on the scale, and names each cluster by what its members share. **Umbrellas** turns any handful of problems into a higher problem that would hold them all, the way the encyclopedia's own [meta problems](https://oebp.org/search.php?q=keyword%3Ameta) and concept pages do (each concept has a page whose left side is every problem that uses it), and lets you rewrite and keep it.

The **Forge** is for problems not yet posed. Say what is true on the left and on the right; the **tag well** finds the encyclopedia's words for it and their usual company; **placement** shows where the new problem would stand (close kin, a new branch on a known limb, or open ground) and lights its concepts in the Sky. Then draw its panels from one of the Forge's small **worlds** (line art, animation, notation, sound) or bring twelve pictures of your own, and test it. The **leak check** asks whether some plain measure (ink, pieces, holes, extent, where the weight sits) already sorts the sides, so that the problem has a side door its setter never meant; it finds, for instance, that "the two lines cross" leaks through a count of pieces, and it can be run on any problem of the encyclopedia too. A **friend's link** carries the world and the seed but not the rule, so someone else can try it cold.

## Beyond the encyclopedia

The Atlas also keeps problems the encyclopedia does not yet hold. The first two are [Aaron Tuor's](https://sw.cs.wwu.edu/~tuora/aarontuor/computerscience/bongardproblems.html), drawn by hand on a ring-bound sketchbook page: one of stripes, dots, stars and squares, one of small hand-written glyphs in rows of three beside noughts and crosses and faces. Their author gives no words for either rule; in the Atlas they stand as **Tuor 1** and **Tuor 2**, rule unstated, waiting to be solved and named.

## ARC problems

The [Abstraction and Reasoning Corpus](https://arcprize.org/arc-agi) is Bongard's younger cousin. Where a Bongard problem asks what sorts twelve pictures into two kinds, an ARC task shows a few worked steps, a grid and what it becomes, and asks for the next; a Bongard rule is a category, an ARC rule a function, as [Chris Rybicki puts it](https://rybicki.io/blog/2025/04/05/on-bongard-problems.html). The Atlas's **ARC room** reads each task as a sequence: today every sequence is a single step, a pair of images, and the room's **longer sequences** let a rule (gravity, growth, a quarter turn, Conway's Life, counting) run for up to seven steps before asking what comes next. It holds the 160 tasks of ConceptARC, whose sixteen concept groups are matched to the encyclopedia's own concepts (so "inside outside" leads to the Sky's *inside* and to its Bongard kin), and the 400 of the ARC-AGI-1 training set. **Before and after** turns any task back into a Bongard problem, inputs on the left and outputs on the right, and runs the leak check on it: often the change is plainer than it looks.

## Solvers

Fifty years of machines have tried to see what a person sees. The Atlas's **Solvers** room keeps the short list, after [the notes at notes.fringeling.com](https://notes.fringeling.com/BongardSolvers/): Maksimov's mentored recogniser (1975), RF4 (1996), Harry Foundalis's [Phaeaco](https://www.foundalis.com/res/diss_research.html) (2006), the [visual-language solver](http://arxiv.org/abs/1804.04452) of Depeweg, Rothkopf and Jäkel (2018) and Sergii Kharagorgiev's [deep classifier](https://k10v.github.io/2018/02/25/Solving-Bongard-problems-with-deep-learning/) (2018), with Hofstadter's Copycat and Metacat behind them, and the reading that frames them: *Gödel, Escher, Bach*, [Chalmers, French and Hofstadter on high-level perception](https://doi.org/10.1080/09528139208953747), [Linhares on the metaphysics of the problems](https://doi.org/10.1016/S0004-3702(00)00042-4), and [Foundalis's index](https://www.foundalis.com/res/bps/bpidx.htm).

## Background

The encyclopedia is a small lit room in a large dark house. Nearly all of it is simple line art: shapes, strokes, dots and counting. A few dozen problems use texture or colour, a few imagine a fall or a flow, a few are about numbers themselves; almost none use detailed art or photographs, none move, none are written in a score or any other notation, and none are heard. The **Frontiers** room counts these from the data each time it opens, and every empty row has a door into the Forge, which already has worlds for broken chords and rising glides, for melodies that come home and melodies that leap, and for shapes that turn one way or the other.

This is kin to [ideonomy](../ideonomy/), the old dream of a science of ideas, and to the [classification of claims](/e/generalized-claim-meaning-worthiness/) by what makes them worth holding: a Bongard problem is a concept caught in the act of dividing the world, and an atlas of them is a map of the divisions a mind can make. It sits beside the site's [Finder](/find/), which searches what is here, and the word puzzles that guard the comments, which ask a visitor to see a pattern before speaking.

Kept drafts and umbrellas live in the reader's own browser for now. When reader accounts and review arrive, a kept draft becomes the thing one submits, and the review queue that already holds comments will hold proposed problems too. The data comes from the encyclopedia itself, by way of its [CC BY mirror](https://huggingface.co/datasets/LouisJalouzot/BongardProblems) (July 2026) and a gentle fetch of what the mirror lacks (December 2026); `bin/bongard-fetch.py` and `bin/bongard-data.py` refresh it, and each problem links back to its own page at the encyclopedia, where its authors are named.
