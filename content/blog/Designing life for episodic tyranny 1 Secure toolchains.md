---
id: 3310
title: "Designing life for episodic tyranny | 1: Secure toolchains"
slug: "designing-life-for-episodic-tyranny-1-secure-toolchains"
date: "2016-11-11"
updated: "2016-12-13"
tags: ["Aasw", "Blogroll", "chain-gang"]
author: "sj"
comments: "closed"
wp_path: "/2016/11/11/designing-life-for-episodic-tyranny-1-secure-toolchains/"
source: "https://archive.blogs.harvard.edu/sj/2016/11/11/designing-life-for-episodic-tyranny-1-secure-toolchains/"
---
*See also [Part 2: social networks](/e/designing-life-for-episodic-tyranny-2-social-networks/)*

**Motivation**

<span class="m_2126219913507760712gmail-">Classify your local environment according to how much freedom you have to create and share tools, access those of others, and communicate across secure networks. &nbsp;</span>  

-   <span class="m_2126219913507760712gmail-">In a&nbsp;“Tier 1” environment you have access to all popular&nbsp;security technology, and can build whatever infrastructure you want, entirely within your control. &nbsp;</span>  
-   <span class="m_2126219913507760712gmail-">In a&nbsp;“Tier 2” environment, central network nodes and critical infrastructure all have backdoors and logging, and noone is allowed to distribute&nbsp;strong cryptography that some central group is unable to break. &nbsp;</span>  
-   <span class="m_2126219913507760712gmail-">In a “Tier 3” environment, using secure tools and&nbsp;all but trivial cryptography is&nbsp;illegal&nbsp;– you shouldn’t have anything to hide. &nbsp;Even talking about such tools may put you on a blacklist. &nbsp;A central group that enforces the law may also access, modify, or reassign your work and possessions at will.</span>

<span class="m_2126219913507760712gmail-">Say you live in a Tier 1 jurisdiction,&nbsp;which controls land, banks, and physical infrastructure. &nbsp;Periodically, it shifts for a time&nbsp;to a Tier 3 regime, which may make abrupt changes at any depth in society to suit the fashion of the moment.</span>

<span class="m_2126219913507760712gmail-">While in the latter regime, you can’t always trust the law or social norms to preserve</span>

-   Your right to communicate with others
-   <span class="m_2126219913507760712gmail-">Your right to use&nbsp;your own tools&nbsp;and resources</span>
-   <span class="m_2126219913507760712gmail-">The visibility (to you and those around you) of&nbsp;how your rights and tools are changing, if these are taken away</span>

<span class="m_2126219913507760712gmail-">Most infrastructure in such an&nbsp;environment becomes untrustworthy.&nbsp; Imagine losing trust in AT&amp;T, Google, Symantec, Cisco.&nbsp; (Even if you trust the people who remain running the system, they might no longer be in full control, or may not be able to inform you if your access was altered, filtered, compromised.) &nbsp;</span>  

**What can you do while in a Tier 1 regime to moderate the periods where you have fewer rights?**

These are some quick thoughts on the topic, from a recent discussion.  Improvements and other ideas are most welcome.

**Technical design decisions** to improve resilience:

<span class="m_2126219913507760712gmail-">1. &nbsp;multi-homing, letting users choose their jurisdiction.&nbsp; for instance, let you choose from a number of wholly independent services running almost the same stack, each within a different jurisdiction.</span>

  <span class="m_2126219913507760712gmail-">&nbsp; 1a.&nbsp; Be able to choose who hosts your data, tools, funds.&nbsp; E.g., fix current US-EU policy – give users choice of where data resides and under which laws.</span>

  <span class="m_2126219913507760712gmail-">&nbsp; 1b. &nbsp;Measure: how long it takes to shift key storage / control elements betweeb jurisdictions, copying rather than mirroring any required pieces. &nbsp;Make it possible to shift on the timescale of expected transition between Tiers.</span>

<span class="m_2126219913507760712gmail-">2. Give users advance warning that the threat to their data/account is rising; make it possible to quickly change what is stored [not just what is shared with other users].<br>2a. Learn explicitly from how banking does this (cf.&nbsp;concerns among many users about funds being frozen, for less-than-fascist conflicts).</span>

<span class="m_2126219913507760712gmail-">3. work with telcos to add built-in IP and egress-fuzzing</span>

   <span class="m_2126219913507760712gmail-">&nbsp; &nbsp;3a. &nbsp;consider what china does: blocking per IP, by each egress point.&nbsp; harder but possible in the US.</span>

<span class="m_2126219913507760712gmail-">4. multi-source hardware, and any other needed ‘raw materials’ at each level of abstraction</span>

  <span class="m_2126219913507760712gmail-">&nbsp; 4a.&nbsp; Both multiple sources w/in a jurisdiction (for the first stages when only some producers have lost control of their own production), and in different jurisdictions.</span>

<span class="m_2126219913507760712gmail-">5. have systems that can’t be subverted too quickly: relying on the temporary nature of the fascist trend.&nbsp; (if it lasts long enough, everything mentioned here can be undone; design to make that take a reasonable amount of time and a lot of humanpower)</span>

  <span class="m_2126219913507760712gmail-">&nbsp; 5a. &nbsp;add meshes – like the electrical grid, that have local robusness. When central management disappears or ‘shuts things off’, local communities can build a smaller-scale replica that uses the physical infrastructure [even if they have to go in and replace control nodes, like generators, by hand].&nbsp;</span> 

  <span class="m_2126219913507760712gmail-">&nbsp; 5b. &nbsp;make change happen on the lifescale of hardware that has to be replaced.&nbsp; e.g. a bulk of investment in dumb pipes that have to be replaced or removed by hand.&nbsp; Systems with high upfront infrastructure costs that are easy to maintain but relatively hard to replace.</span>

<span class="m_2126219913507760712gmail-">6. design alternate solutions for each level of the stack that have minimal central requirements.&nbsp; E.g. fuel-powered USB chargers, gas generators, solar panels, desktop fabs and factories.&nbsp; Make it easy to produce inferior, but usable, components if the high-economy-of-scale sources dry up.</span>

<span class="m_2126219913507760712gmail-">7. keep strong contacts with someone in the existing [government], even when there’s nothing that you need to lobby for. that makes transitions smoother, and you less likely to be surprised by change.&nbsp; Cf. Idea 3: invest heavily into those social relations.</span>

<span class="m_2126219913507760712gmail-">8. distribute end-user tools that let individuals adapt under hostile conditions.&nbsp; Examples:</span>

  <span class="m_2126219913507760712gmail-">&nbsp; 8a.&nbsp; Ship antennas or power sources flexible enough to be modded.&nbsp;&nbsp;</span>  

  <span class="m_2126219913507760712gmail-">&nbsp; 8b.&nbsp; Allow broadcast updates to the latest version, but allow users to freeze the version at one they support.&nbsp;&nbsp;</span>  

  <span class="m_2126219913507760712gmail-">&nbsp; 8c.&nbsp; Support unblockable rollbacks to earlier revisions: something like a hardware button that rollsback to one of a few previous versions, if you realize you’ve installed malware or controlware.&nbsp; you can still push updates as agressively as you like, as long as the provider can hint that a new snapshot is useful as risks of overtaking increases.</span>

  <span class="m_2126219913507760712gmail-">&nbsp; 8d. &nbsp;provide some sort of checksum to see if firmware has changed [even with above may be possible for new software to change that option; but users should at least know]</span>

**Related ideas**

<span class="m_2126219913507760712gmail-">1. consider reasonable steps to degrade control:&nbsp;&nbsp;</span>  

  <span class="m_2126219913507760712gmail-">&nbsp; 1a. &nbsp;starting with increased infra for those who align with government views.&nbsp; (or decreased for those breaking new / stringent laws)</span>

  <span class="m_2126219913507760712gmail-">&nbsp; 1b. &nbsp;compare how voting is restricted, liquidity is restricted.</span>

<span class="m_2126219913507760712gmail-">2. consider: is it better to be asset-heavy or asset-light?&nbsp;&nbsp;</span>  

  <span class="m_2126219913507760712gmail-">&nbsp; 2a. &nbsp;usefulness of land and resources to use, vs. having things that can’t be claimed / revoked. networks rather than assets – land, tools?&nbsp;&nbsp;</span>  

  <span class="m_2126219913507760712gmail-">&nbsp; 2b. &nbsp;compare liquidity of favors to that of funds or items.</span>

<span class="m_2126219913507760712gmail-">3. compare current work with regulations/regulators.&nbsp; in politics, relationships w/in a commission made it valuable to have a rotating door.&nbsp; Invest in those relations, considering also 2) above – invest before assets are frozen to offset risk.</span>

<span class="m_2126219913507760712gmail-">4. compare how US corps plan for inter-state shifts within the country.&nbsp; Including being flexible enough to move to a new state for favorable regs, or shift ops/people among different centers.</span>

<span class="m_2126219913507760712gmail-">5. Currently there’s network-tracking of IP addresses in malls, &amp;c.&nbsp; There are tools now that have a ‘War mode’ that randomizes your MAC or other address all the time.&nbsp; Injecting noise into bluetooth and other tracking is straightforward.</span>
