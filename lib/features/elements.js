'use strict';
// Elements (/elements/) and the pattern maker (/patterns/).
const { esc } = require('../core');
const patterns = require('../../theme/patterns');
const { PAPERS, DEFAULTS } = require('../words');

module.exports = {
  order: 5,
  nav: [{ at: 100, html: (site, root) => `<li><a href="${root}elements/" title="The site\u2019s raw materials: its patterns and its tags">Elements</a></li>` }],
  assets: ['patterns.js', 'pattern-tool.js'],
  pages(site) {
    const { index, cloud, shell, write } = site;
    write('patterns/', shell('patterns/', {
    title: `Patterns \u00b7 ${index.site.title}`,
    head: '<h1>Patterns</h1><p class="lead">Backdrop textures for pages and sections</p>',
    body: `<div id="pattern-tool">
<div class="pattern-preview"><div class="pattern-art"></div><p class="pattern-sample">A title set over the pattern</p></div>
<form class="pattern-controls">
<label>Kind <select name="kind">${patterns.kinds.map(kind => `<option>${kind}</option>`).join('')}</select></label>
<label>Paper <select name="paper">${PAPERS.map(paper => `<option>${paper}</option>`).join('')}</select></label>
<label>Seed <input name="seed" type="number" min="0" max="999999" value="7"> <button type="button" class="reseed">Another</button></label>
<label>Density <input name="density" type="range" min="0.4" max="2" step="0.1" value="1"></label>
<label>Sway <input name="sway" type="range" min="0" max="2" step="0.1" value="1"></label>
<label>Weight <input name="weight" type="range" min="0.5" max="3" step="0.1" value="1.2"></label>
</form>
<p class="pattern-how"></p>
<p><button type="button" class="pattern-copy">Copy the drawing</button> <button type="button" class="pattern-save" hidden>Keep it in the site\u2019s media</button> <span class="pattern-status quiet" role="status"></span></p>
</div>
<p class="quiet">Site defaults are ${DEFAULTS.map((paper, i) => `${i === DEFAULTS.length - 1 ? 'and ' : ''}${paper} ${patterns.PAPERS[paper].kind} ${patterns.PAPERS[paper].seed}`).join(', ')}.</p>
<script src="../assets/patterns.js"></script>
<script src="../assets/pattern-tool.js"></script>`,
  }));

  // ---- Elements: the site's raw materials on one page, its Patterns first and its Tags below ----
  // /patterns/ (the maker) and /t/ (tags) stay at their own addresses.

  write('elements/', shell('elements/', {
    title: `Elements \u00b7 ${index.site.title}`,
    head: '<h1>Elements</h1><p class="lead">What the site is made from: the faint papers its pages are printed on, and the tags that sort them.</p>',
    body: `<h2 id="patterns">Patterns</h2>
<ul class="plain element-papers">${PAPERS.map(paper => `<li><span class="element-swatch paper-${paper}" style="background-image:url('../assets/paper-${paper}.svg')"></span><b>${esc(paper)}</b> <span class="ctx">${esc(patterns.PAPERS[paper].kind)}, seed ${esc(patterns.PAPERS[paper].seed)}</span></li>`).join('')}</ul>
<p class="more"><a href="../patterns/">Draw a new one in the pattern maker</a></p>
<h2 id="tags">Tags</h2>
<div class="tag-columns">${cloud('../')}</div>
<p class="more"><a href="../t/">Every tag, each with its page</a></p>`,
  }));
  },
};
