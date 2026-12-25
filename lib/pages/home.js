'use strict';
// The front page.
const { esc } = require('../core');
const { PAPERS } = require('../words');

module.exports = function (site) {
  const { index, fragments, about, posts, front, notes, years, everyId, fill, link, list, box, changeStream, streamList, stats, suggestable, shell, write } = site;

  // Garden pick: 25 wiki pages at random. The build deals them with the day's date as the seed (so readers
  // without scripts, and tests, see a fixed set); a few lines of script deal a fresh 25 on every visit.
  const GARDEN_PICK = 25;
  function gardenPick(pool) {
    let seed = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''));
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const dealt = pool.map(p => [rnd(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const items = dealt.map((p, i) => `<li${i < GARDEN_PICK ? '' : ' hidden'}>${link(p, '')}</li>`).join('');
    return `<ul class="plain garden-pick">${items}</ul><script>(function(){var u=document.currentScript.previousElementSibling,l=[].slice.call(u.children);for(var i=l.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=l[i];l[i]=l[j];l[j]=t;}l.forEach(function(li,k){li.hidden=k>=${GARDEN_PICK};u.appendChild(li);});})();</script>`;
  }
  const recent = streamList(changeStream(6, '', false));
  write('', shell('', {
    title: index.site.title, ids: everyId, page: { paper: PAPERS[0] },
    head: `<h1>${esc(index.site.title)}</h1><p class="lead">${esc(index.site.tagline)}</p>`,
    body: `${front ? `<article class="post front-page type-note" data-id="${front.id}"${suggestable(front)}>
${fill(fragments[front.id], '')}
</article>` : `<p>What follows is a scale model of the rebuilt blog, put together so that its joints can be inspected before anything real is trusted to it. There is a folder of plain files on one side and a set of still pages on the other, with very little in between. ${about ? `The curious may begin with ${link(about, '')}, and the impatient may` : 'One may'} read <a href="archive/${years[0]}/">the whole of ${years[0]}</a> on a single page.</p>`}
<div class="columns">
<section><h2>Blog</h2>${list(posts.slice(0, 17).map(p => `${link(p, '')} <span class="ctx">${p.date.slice(0, 4)}</span>`))}<p class="more"><a href="archive/">Everything, by year and month</a></p></section>
<section><h2>Garden</h2>${gardenPick(notes)}<p class="more"><a href="wiki/">All ${notes.length} wiki pages</a></p></section>
</div>`,
    context: box('Recent changes', `${recent}<p class="more"><a href="changes/">All changes</a></p>`, 'recent') + box('The site', stats),
  }));
};
