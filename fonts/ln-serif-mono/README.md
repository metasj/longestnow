# LN Serif Mono

The face of the logo's words: THE / LONGEST / NOW beside the LN square. It is drawn from the outlines of
Source Serif 4, the site's own text face, and made monospaced, so a word of three letters is always as wide
as any other word of three letters, and THE ends exactly where NOW does.

- Capitals on A–Z, one 600-unit cell each; condensed where a letter is too wide (M, W), and drawn from a
  heavier weight of the same family so the condensed upright strokes keep the weight of the rest.
- Small caps on a–z, three quarters of the capitals' size, from a slightly heavier weight so their stems
  match cut small caps; one narrower cell of their own (470), so a line of small caps is monospaced too.
- Figures and a little punctuation. No accents yet.

Rebuild: fetch Source Serif 4 at weights 400–900 as static TTFs (w400.ttf … w900.ttf), then
`python3 make_font.py <that folder> lnserifmono.ttf` and save it as woff2 (fontTools, with brotli).

Licence: SIL Open Font License 1.1 (OFL.txt). It may not be called "Source"; hence its own name.
