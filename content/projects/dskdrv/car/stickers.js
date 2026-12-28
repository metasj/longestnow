// What a disk wore before the paint: a maker's name on about one in two, a software label on about one in eight.
// The labels are our own drawings in the spirit of the originals, not copies of them.
(function (g) {
  'use strict';
  // [name as printed, sticker, ink, font]
  const BRANDS = {
    verbatim: ['Verbatim', '#f4f2ea', '#c4141c', 'italic bold {}px Georgia, serif'],
    sony: ['SONY', '#f4f2ea', '#111111', 'bold {}px "Times New Roman", serif'],
    '3m': ['3M', '#f4f2ea', '#d0111b', '900 {}px Arial, sans-serif'],
    tdk: ['TDK', '#123a8c', '#ffffff', 'italic bold {}px Arial, sans-serif'],
    maxell: ['maxell', '#111111', '#ffffff', '900 {}px Arial, sans-serif'],
    imation: ['imation', '#f4f2ea', '#1d3f8f', 'bold {}px "Trebuchet MS", sans-serif'],
    basf: ['BASF', '#f4f2ea', '#111111', '900 {}px Arial, sans-serif'],
    olivetti: ['olivetti', '#e9e4d4', '#222222', '{}px Helvetica, Arial, sans-serif']
  };
  // name, line under it, band colour, whether it only ever came on 3½″
  const SOFTWARE = [
    { name: 'MS-DOS', sub: 'Version 3.30 · Microsoft', band: '#1b4f9c' },
    { name: 'Windows 2.0', sub: 'Setup disk · Microsoft', band: '#0f7c6c' },
    { name: 'Flight Simulator', sub: 'Version 3.0 · Microsoft', band: '#c96a12' },
    { name: 'AppleWorks', sub: 'Program disk · Apple', band: '#5a9e3a' },
    { name: 'MacPaint', sub: 'and MacWrite · Apple', band: '#8a3d8f', mac: true },
    { name: 'HyperCard', sub: 'Startup · Apple', band: '#b3262e', mac: true }
  ];
  const oneOf = (list, r) => list[Math.floor(r() * list.length)];
  // roll the labels for a fresh disk
  function dealLabels(type, r) {
    r = r || Math.random;
    const brand = r() < .5 ? oneOf(Object.keys(BRANDS), r) : null;
    const soft = r() < 1 / 8 ? oneOf(SOFTWARE.map((s, i) => i).filter(i => type === 'd35' || !SOFTWARE[i].mac), r) : null;
    return { brand, soft };
  }

  function words(c, text, font, size, x, y, max, ink) {
    c.fillStyle = ink; c.font = font.replace('{}', size); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, x, y, max);
  }
  function brandMark(c, brand, x, y, w, h) {
    const [name, paper, ink, font] = BRANDS[brand];
    c.fillStyle = paper; c.fillRect(x, y, w, h);
    words(c, name, font, h * .62, x + w / 2, y + h * .54, w * .9, ink);
  }
  function softLabel(c, i, x, y, w, h) {
    const s = SOFTWARE[i];
    c.fillStyle = '#f3efe2'; c.fillRect(x, y, w, h);
    c.fillStyle = s.band; c.fillRect(x, y, w, h * .3);
    ['#5cb84a', '#f2c21c', '#ee7a12', '#d0222c'].forEach((col, k) => { c.fillStyle = col; c.fillRect(x + w * .05 + k * w * .05, y + h * .08, w * .05, h * .14); });
    words(c, s.name, 'bold {}px Georgia, serif', h * .3, x + w / 2, y + h * .54, w * .92, '#17161a');
    words(c, s.sub, '{}px Helvetica, Arial, sans-serif', h * .15, x + w / 2, y + h * .82, w * .92, '#45434a');
  }
  // the stickers on a disk's face, to be painted over: brand upper left (5¼″ and 8″), software across the rest
  function stick(c, type, x, y, w, h, labels) {
    if (type === 'd35') {
      if (labels.soft != null) softLabel(c, labels.soft, x + w * .14, y + h * .43, w * .72, h * .5);
      return;
    }
    if (labels.brand) brandMark(c, labels.brand, x + w * .04, y + h * .05, w * .3, h * .13);
    if (labels.soft != null) softLabel(c, labels.soft, x + w * .37, y + h * .025, w * .59, h * .23);
  }
  // the metal slider of a 3½″ disk, which takes no paint
  function slider(c, x, y, w, h, brand, missing) {
    c.fillStyle = missing ? '#1b1b1e' : '#c9cbc4'; c.fillRect(x + w * .22, y, w * .56, h * .32);
    c.fillStyle = '#101012'; c.fillRect(x + w * .56, y + h * .05, w * .13, h * .22);
    if (brand) { const [name, , , font] = BRANDS[brand]; words(c, name, font, h * .09, x + w * .39, y + h * .17, w * .3, '#1c1c20'); }
  }

  const api = { BRANDS, SOFTWARE, dealLabels, stick, slider };
  if (typeof module !== 'undefined') module.exports = api; else Object.assign(g.DSK, api);
})(this);
