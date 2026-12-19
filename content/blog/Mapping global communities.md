---
id: 2988
title: "Mapping global communities"
slug: "mapping-global-communities"
date: "2011-01-27"
tags: ["fly-by-wire", "Glory, glory, glory", "international", "metrics", "wikipedia"]
author: "sj"
comments: "closed"
wp_path: "/2011/01/27/mapping-global-communities/"
source: "https://archive.blogs.harvard.edu/sj/2011/01/27/mapping-global-communities/"
---
We’ve been working on a few different visualizations of the OLPC community around the world.  The most enjoyable and colorful is [**olpcMAP**](http://olpcmap.net), a collaborative mashup designed by Nick Doiron that blossomed after last month’s [map sprint](/e/olpcmap-sprint/).  (Nick is an avid map hacker and long-time OLPC volunteer who has also written the popular [Map activity](http://wiki.sugarlabs.org/go/Activities/Map) for offline Map-creation and -marking using XOs.)

Before this map was launched, the sorts of global visualizations we had were limited to [large established groups](http://laptop.org/map) (mapping chapters and major [deployments](http://maps.google.com/maps/ms?f=q&hl=en&geocode=&time=&date=&ttype=&ie=UTF8&cd=1&om=1&msa=0&msid=107887635573341686661.00045a8f74844ef1681f8&ll=7.710992,11.25&spn=136.959067,316.40625&z=2)), [average statistics by region](http://wiki.laptop.org/go/Map), or thousands of scattered individuals without a coherent feel.  olpcMAP combines this with personal and class projects from hackers and teachers around the world, adds search and an API for reuse, and feels above all **approachable**.

At the moment you can import JSON data and can choose between Google Maps and OSM layers.  The search matches both on locations on the map and on keywords used in marker descriptions. It is designed around the Google App Engine, and the growing [olpcMAP API](<http://wiki.laptop.org/go | /OlpcMAP/data-api>) lets you request images, iframes, or KML to use this as  backend for further remixing (say, embedding a screenshot or overlay of part of the map elsewhere on the web).

You can browse the [olpcMAP code](http://code.google.com/p/olpc-map-net/) and try setting up your own instance.  The framework is quite general, and it is straightforward to brand it for other communities.

I would love to see this sort of map of Wikimedians around the world, for instance — I suspect that we would see a very different picture of ourselves as a community than our current self-image.  The distribution of 10th Anniversary events this month was a first step in this direction, and was a surprise to many people.

And it would be amazing to see comparative maps of different global communities — Firefox users, Ubuntu hackers, Red Cross volunteers — using this model.   If you’ve tried to set up your own olpcMAP instance (if this becomes a general community-mapping framework, perhaps we should pick a more universal name), or have features you would love to see implemented, please let us know.
