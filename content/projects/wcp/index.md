---
title: Wiki Context Protocol
tagline: "WCP: one protocol for agents to reach the wikis, and one for editors to reach their communities."
status: in preparation
order: 40
thumb: thumb.svg
related:
  - waikiki
  - wikiusa
  - { href: "https://www.wikidata.org/wiki/Wikidata:MCP", label: "Wikidata:MCP", note: "Wikimedia Deutschland's tools for Wikidata, which the gateway would wrap" }
  - { href: "https://modelcontextprotocol.io/", label: Model Context Protocol, note: "the open standard Wiki MCP builds on" }
tags: [wiki, ai, protocols]
---

## Context

Two halves:

- **Wiki MCP** helps agents reach the APIs of the Wikimedia projects through the Model Context Protocol.
- **Wiki ECP**, the editor context protocol, helps editors work with community APIs: the tools and services that wiki communities build and run for themselves.

## Wiki MCP, as first drafted

An early design, open to rethinking: one read-only gateway across Wikipedia, Wikidata and Commons, with a module for each project rather than a server per wiki. Its tools work at the level of intent, a dozen or so, and every result carries its revision, address and licence and is marked as untrusted, since wiki text can carry vandalism and prompt injection. It reuses what exists, such as [Wikidata's own MCP tools](https://www.wikidata.org/wiki/Wikidata:MCP), and would run on Wikimedia Cloud as an identified, polite client. Writing back to the wikis is left out until the communities agree how agents may edit.

## Where it stands

In design. It is the plumbing for [Waikiki](/o/waikiki/), and for the tools [Wiki USA](/o/wikiusa/) shares with other wikis.
