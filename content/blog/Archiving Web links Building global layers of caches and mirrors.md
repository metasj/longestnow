---
id: 3308
title: "Archiving Web links: Building global layers of caches and mirrors"
slug: "archiving-web-links-ideal-global-networks-of-caches-and-mirrors"
date: "2016-06-12"
updated: "2016-06-17"
tags: ["international", "knowledge", "meta", "metrics", "popular demand", "wikipedia"]
author: "sj"
comments: "closed"
wp_path: "/2016/06/12/archiving-web-links-ideal-global-networks-of-caches-and-mirrors/"
source: "https://archive.blogs.harvard.edu/sj/2016/06/12/archiving-web-links-ideal-global-networks-of-caches-and-mirrors/"
---
The Web is highly distributed and in flux; the people using it, even moreso.  Many projects exist to optimize its use, including:

1.  **Reducing storage and bandwidth**:  compressing parts of the web; deduplicating files that exist in many places, replacing many with pointers to a single copy of the file \[Many [browsers](http://mozilla.com) & servers, [\*](http://www.dropbox.com)[Box](http://www.box.com)\]
2.  **Reducing latency and long-distance bandwidth**:  caching popular parts of the web locally around the world \[[CDNs](http://akamai.com), [clouds](http://aws.amazon.com), &c\]
3.  **Increasing robustness & permanence of links**: caching linked pages (with timestamps or snapshots, for dynamic pages) **\[**[Memento](http://mementoweb.org/about/), [Wayback Machine](https://archive.org/web/), [perma](http://perma.cc), [amber](http://amberlink.org/)**\]**
4.  **Increasing interoperability** of naming schemes for describing or pointing to things on the Web, so that it’s easier to cluster similar things and find copies or versions of them **\[**HvdS’s [15-year overview](http://www.dlib.org/dlib/november15/vandesompel/11vandesompel.html) of advancing interop**\]**

This week I was thinking about the 3rd point. What would a comprehensively backed-up Web of links look like?  How resilient can we make references to all of the failure modes we’ve seen and imagined?  Some threads for a map:

1.  Links should include **[timestamps](http://timetravel.mementoweb.org/about/)**, important ones should request archival **[permalinks](http://perma.cc)**.
    -   When creating a reference, sites should notify each of the major cache-networks, asking them to store a copy.
    -   [Robust links](http://robustlinks.mementoweb.org/about/) can embed information about where to find a cache in the **a** tag that generates the link (and possibly a fuzzy content hash?).
    -   Permalinks can use an identifier system that allows searching for the page across any of the nodes of the local network, and across the different cache-networks. (Browsers can know how to attempt to find a copy.)
2.  Sites should have a coat of **[amber](http://amberlink.org/)**: a local cached snapshot of anything linked from that site, stored on their host or a nearby *supernode*.  So as long as that site is available, snapshots of what it links to are, too.
    -   We can comprehensively track whether sites have signalled they have an amber layer.  If a site isn’t yet caching what they link to, readers can encourage them to do so or connect them to a supernode.
    -   **Libraries** should host **amber supernodes**: caches for sites that can’t host those snapshots on their host machine.
3.  **Snapshots** of entire websites should be [archived](http://archive.org/web) regularly
    -   Both public snapshots for search engines and private ones for long-term archives.
4.  A global network of **mirrors** (a la \[[C](https://www.clockss.org/clockss/Home)\][LOCKSS](https://www.lockss.org/)) should maintain copies of permalink and snapshot databases
    -   Consortia of libraries, archives, and publishers should commit to a broad geographic distribution of mirrors.
        -   mirrors should be available within any country that has expensive interconnects with the rest of the world;
        -   prioritization should lead to a **kernel** of the cached web that is stored in ‘[seed bank](https://commons.wikimedia.org/wiki/File:Svalbard_Global_Seed_Vault_\(23273281972\).jpg)‘ style archives, in the most secure vaults and other venues
5.  There should be a clear way to scan for **fuzzy matches** for a broken link. Especially handy for anyone updating a large archive of broken links.
    -   Is the base directory there? Is the base URL known to have moved?
    -   Are distant-timestamped versions of the file available?  \[*some robustlink implementations do this already*\]
    -   Are there exact matches elsewhere in the web for a \[rare\] filename?  Can you find other documents with the same content hash? \[i*f a hash was included in the link*\]
    -   Are there known ways to contact the original owner of the file/directory/site?

<span style="text-decoration: underline">Related questions</span>: What other aspects of robustness need consideration? How are people making progress at each layer?  What more is needed to have a mesh of archived links at every scale? For instance, WordPress supports a chunk of the Web; top CDNs cache more than that. What other players can make this happen?  What is needed for them to support this?
