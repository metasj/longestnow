"""LN Serif Mono: a monospaced titling face drawn from Source Serif 4's own outlines (SIL OFL 1.1).
Capitals on A-Z, true-weight small caps on a-z, figures and a little punctuation. Every capital, figure and
mark is one cell wide (600); every small cap one narrower cell (470), so a line in either is monospaced.
Glyphs too wide for the cell are condensed, and drawn from a heavier weight of the same family so that
their upright stems keep the weight of the rest (weights are interpolated between Google's static instances).
usage: python make_font.py <dir with w400..w900.ttf> <out.ttf>
"""
import sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.fontBuilder import FontBuilder

src, out = sys.argv[1], sys.argv[2]
WEIGHTS = [400, 500, 600, 700, 800, 900]
STEM = {400: 103, 500: 120, 600: 138, 700: 177, 800: 193, 900: 209}  # upright stem of I, units per 1000, measured
fonts = {w: TTFont(os.path.join(src, f'w{w}.ttf')) for w in WEIGHTS}
base = fonts[400]
CELL = 600            # every advance
SIDE = 34             # least side bearing in the cell
SC = 0.75             # small-cap size, as a share of the capitals
SC_CELL = 470         # small caps share a narrower cell of their own, so a line of them sets as snugly as the capitals
SC_SIDE = 26
TARGET_CAP = 103      # upright stem of a capital: Regular's
TARGET_SC = 84        # upright stem of a small cap: a touch sturdier than scaled Regular, as cut small caps are

def record(w, ch):
    f = fonts[w]; gname = f.getBestCmap()[ord(ch)]
    pen = DecomposingRecordingPen(f.getGlyphSet()); f.getGlyphSet()[gname].draw(pen)
    return pen.value

def lerp_rec(a, b, t):
    out = []
    for (op1, args1), (op2, args2) in zip(a, b):
        assert op1 == op2 and len(args1) == len(args2)
        out.append((op1, tuple((x1 + (x2 - x1) * t, y1 + (y2 - y1) * t) if x1 is not None else None
                                for (x1, y1), (x2, y2) in zip([p if p is not None else (None, None) for p in args1],
                                                              [p if p is not None else (None, None) for p in args2]))))
    return out

def at_weight(ch, w):
    """The glyph's outline at any weight from 400 to 900, interpolated between the two nearest instances."""
    w = max(400, min(900, w))
    lo = max(x for x in WEIGHTS if x <= w); hi = min(x for x in WEIGHTS if x >= w)
    a = record(lo, ch)
    if hi == lo: return a
    b = record(hi, ch)
    if [op for op, _ in a] != [op for op, _ in b] or any(len(x[1]) != len(y[1]) for x, y in zip(a, b)):
        return a if w - lo < hi - w else b       # not compatible: take the nearer
    return lerp_rec(a, b, (w - lo) / (hi - lo))

def weight_for(stem):
    """The weight whose upright stem is `stem` (piecewise linear in the measured stems)."""
    pts = sorted(STEM.items())
    if stem <= pts[0][1]: return 400
    for (w1, s1), (w2, s2) in zip(pts, pts[1:]):
        if stem <= s2: return w1 + (w2 - w1) * (stem - s1) / (s2 - s1)
    return 900

def bounds(rec):
    bp = BoundsPen(None)
    for op, args in rec: getattr(bp, op)(*args)
    return bp.bounds

def replay(rec, pen):
    for op, args in rec: getattr(pen, op)(*args)

def cell_glyph(ch, scale, target, cell=CELL, side=SIDE):
    """Fit one glyph into the cell: scaled by `scale`, condensed if need be, weight chosen to keep the stems."""
    rec = record(400, ch)
    x0, _, x1, _ = bounds(rec) or (0, 0, 0, 0)
    ink = (x1 - x0) * scale
    k = min(1.0, (cell - 2 * side) / ink) if ink else 1.0
    w = weight_for(target / (scale * k))
    rec = at_weight(ch, w)
    x0, _, x1, _ = bounds(rec) or (0, 0, 0, 0)
    sx, sy = scale * k, scale
    if (x1 - x0) * sx > cell - 2 * side: sx = (cell - 2 * side) / (x1 - x0)   # the heavier cut is a little wider
    dx = (cell - (x1 - x0) * sx) / 2 - x0 * sx
    pen = TTGlyphPen(None)
    replay(rec, TransformPen(pen, (sx, 0, 0, sy, dx, 0)))
    return pen.glyph(), round(w), round(k, 3)

order, cmap, glyf, hmtx, report = ['.notdef', 'space'], {32: 'space'}, {}, {}, []
empty = TTGlyphPen(None); glyf['.notdef'] = empty.glyph(); glyf['space'] = TTGlyphPen(None).glyph()
hmtx['.notdef'] = (CELL, 0); hmtx['space'] = (CELL, 0)
plan = [(chr(c), chr(c), 1.0, TARGET_CAP, CELL) for c in range(65, 91)]                 # A-Z: capitals
plan += [(chr(c), chr(c - 32), SC, TARGET_SC, SC_CELL) for c in range(97, 123)]             # a-z: small caps, from the capitals
plan += [(d, d, 1.0, TARGET_CAP, CELL) for d in '0123456789']
plan += [(p, p, 1.0, TARGET_CAP, CELL) for p in ".,:;-–—'’‘\"“”&!?()/·"]
advance = {}
for ch, source, scale, target, cell in plan:
    name = f'uni{ord(ch):04X}'
    g, w, k = cell_glyph(source, scale, target, cell, SC_SIDE if cell == SC_CELL else SIDE)
    advance[name] = cell
    order.append(name); cmap[ord(ch)] = name; glyf[name] = g
    gl = g; gl.recalcBounds(None) if hasattr(gl, 'recalcBounds') else None
    hmtx[name] = (CELL, int(getattr(g, 'xMin', 0) or 0))
    report.append(f'{ch}<-{source} w{w} k{k}')

fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyf)
for n in order: g = fb.font['glyf'][n]; g.recalcBounds(fb.font['glyf']); hmtx[n] = (advance.get(n, CELL), getattr(g, 'xMin', 0) if g.numberOfContours else 0)
fb.setupHorizontalMetrics(hmtx)
hh = base['hhea']; fb.setupHorizontalHeader(ascent=hh.ascent, descent=hh.descent)
os2 = base['OS/2']
fb.setupOS2(sTypoAscender=os2.sTypoAscender, sTypoDescender=os2.sTypoDescender, sTypoLineGap=os2.sTypoLineGap,
            usWinAscent=os2.usWinAscent, usWinDescent=os2.usWinDescent, sxHeight=round(670 * SC), sCapHeight=670,
            panose={'bFamilyType': 2, 'bSerifStyle': 0, 'bWeight': 5, 'bProportion': 9, 'bContrast': 0, 'bStrokeVariation': 0,
                    'bArmStyle': 0, 'bLetterForm': 0, 'bMidline': 0, 'bXHeight': 0}, fsType=0)
fb.setupNameTable({
    'copyright': 'Copyright 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name \u2018Source\u2019. Modifications copyright 2026 The Longest Now.',
    'familyName': 'LN Serif Mono', 'styleName': 'Regular', 'uniqueFontIdentifier': 'LN Serif Mono Regular 1.000',
    'fullName': 'LN Serif Mono Regular', 'psName': 'LNSerifMono-Regular', 'version': 'Version 1.000',
    'description': 'A monospaced titling face built from Source Serif 4 outlines: capitals, small caps on the lower case, one cell wide.',
    'licenseDescription': 'This Font Software is licensed under the SIL Open Font License, Version 1.1.',
    'licenseInfoURL': 'https://openfontlicense.org',
})
fb.setupPost(isFixedPitch=0)
fb.font['post'].formatType = 3.0
fb.save(out)
print('\n'.join(report))
