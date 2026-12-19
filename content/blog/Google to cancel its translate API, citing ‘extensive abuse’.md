---
id: 3007
title: "Google to cancel its translate API, citing ‘extensive abuse’"
slug: "google-to-cancel-translate-api"
date: "2011-05-28"
updated: "2011-08-25"
tags: ["chain-gang", "international", "Not so popular", "null", "wikipedia"]
author: "sj"
comments: "closed"
wp_path: "/2011/05/28/google-to-cancel-translate-api/"
source: "https://archive.blogs.harvard.edu/sj/2011/05/28/google-to-cancel-translate-api/"
---
Google’s APIs Product Manager **Adam Feldman** [announced on Thursday](http://googlecode.blogspot.com/2011/05/spring-cleaning-for-some-of-our-apis.html) they will **cancel the Google translate API** by December, without replacing it, and that all use of it will be throttled until then.  Any reusers or libraries relying on the translate API to programmatically provide a better multilingual experience will have to switch over to another translation service.  (Some simple services will still be available to users, such as [google.com/translate](http://google.com/translate), but APIs will not be available to developers of other sites, libraries, or services.)

**Update:** As of June 3, Google says that in response to the outcry, [they plan to make a paid version of the translate API available](/e/google-plans-a-paid-version-of-translate-api/). No details yet on what that will look like.

Ouch.  This is a sudden shift, both from their strong earlier support for this API (I was personally encouraged to use it for applications by colleagues at Google), and from their standing policy of supporting deprecated services for up to 3 years.   What could have spooked them?  Why the rush? As of today, the [Translate API](http://code.google.com/apis/language/translate/overview.html) page reads:

> *The Google Translate API has been officially deprecated as of May 26, 2011. Due to the substantial economic burden caused by extensive abuse, the number of requests you may make per day will be limited and the API will be shut off completely on December 1, 2011.*

Most disappointing to me is the way this announcement was released: buried in a blog post full of minor “Spring Cleaning” updates to a dozen other APIs.  Most of the other deprecated APIs were replaced by reasonable equivalents or alternatives, and were being maintained indefinitely with limits on the rate of requests per user.  None of them is being cancelled within six months, and none of them are half as widely used!

I hope that this obfuscation was an unintentional oversight.  There have been 170 irate replies to that post so far, almost all about the Translate API cancellation.  But it has been three days already without any significant update from Feldman or any mention of the change on the [Google Translate blog](http://googletranslate.blogspot.com/).  Google’s response to a ZDNet inquiry was that they have no further information to provide on why they made this decision.

I am honestly unsure why they are doing this.  Google used to have guaranteed relevance to many undiscovered future innovations in translation, thanks to their excellent API work and their monopoly on reuse today.  They had a few years’ lead time on Microsoft (for instance), they could see how almost everyone in the world was using their translation tools.  Now they are giving up that guarantee and goodwill, but for what?

What was the extensive abuse?  Spammers and copycats?  What constitutes a substantial economic burden?  I can think of no abuse that could not be effectively stopped by throttling or charging for the service.  Many of the current users asked to be able to pay for their API access, but have received no response.

The open question for groups like OLPC and Wikimedia, which had considered ways to use the Translate API to provide meaningful translation of interfaces and streams, is what toolchain to use instead.   And whether to invest in making one of the current (incomplete) free toolchains much, much better.
