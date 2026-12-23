'use strict';
// Sized images: LN markdown's own field for how wide a picture stands.
//
//   ![A seraph](/media/seraph.png){size=medium}      ![[seraph.png|A seraph]]{size=40%}
//
// The size is a word (small, medium, large, full), a share of the column (40%), or a width in pixels (320).
// {width=50%}, as Pandoc and GitLab write it, means the same (SJ, 2026-12-22).
// Height always follows, and nothing is ever wider than its column. The braces touch the image. A size that
// cannot be read is left on the page as typed, so that whoever wrote it sees the slip.
//
// One markdown-it plugin, used wherever pages are set: lib/core.js, projects.js, barn.js and lock.js.
const SIZES = { small: '33%', medium: '50%', large: '75%', full: '100%' };
const FIELD = /^\{\s*(?:size|width)\s*=\s*(["']?)([a-z]+|\d{1,4}(?:px|%)?)\1\s*\}/i;

// 'medium' -> '50%', '40%' -> '40%', '320' -> '320px'; '' if it makes no sense.
function widthOf(size) {
  const s = String(size).toLowerCase();
  if (Object.hasOwn(SIZES, s)) return SIZES[s];
  const m = s.match(/^(\d{1,4})(px|%)?$/);
  if (!m || !Number(m[1]) || (m[2] === '%' && Number(m[1]) > 100)) return '';
  return Number(m[1]) + (m[2] || 'px');
}

// A share of the column would shrink to a stamp on a phone, so it never falls below 9rem.
const styleOf = width => `width:${width.endsWith('%') ? `max(${width},9rem)` : width};max-width:100%;height:auto`;

function sizedImages(md) {
  md.core.ruler.after('inline', 'sized_images', state => {
    for (const block of state.tokens) {
      if (block.type !== 'inline') continue;
      for (let i = 1; i < block.children.length; i++) {
        const text = block.children[i], image = block.children[i - 1];
        if (text.type !== 'text') continue;
        const raw = image.type === 'html_inline' && /^<img\b/i.test(image.content);
        const field = (raw || image.type === 'image') && text.content.match(FIELD);
        const width = field && widthOf(field[2]);
        if (!width) continue;
        const style = styleOf(width);
        if (!raw) image.attrJoin('style', style);
        else if (/\sstyle="/i.test(image.content)) image.content = image.content.replace(/(\sstyle="[^"]*?);?"/i, `$1;${style}"`);
        else image.content = image.content.replace(/\s*\/?>$/, ` style="${style}">`);
        text.content = text.content.slice(field[0].length);
      }
    }
  });
}

module.exports = { sizedImages, widthOf, SIZES };
