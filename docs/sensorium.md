# Sensorium

The workboard for how it feels to be on the site, at `/exp/`, with two rooms so far: Colour
(`/exp/color/`) and Sound (`/exp/sound/`). Eleven lanes: colour, sound, light and shadow, font, line and
flow, serendipity, sociality, doors, wayfinding, context, source. Each experiment is marked **live** (on the site, and switchable from the
board), **trying** (being built) or **idea**. Everything a reader chooses is kept in their own browser
(`localStorage`: `tln-sense`, `tln-sound`, `tln-cues`) and nothing is sent anywhere. Until a reader
chooses something, the site looks and sounds exactly as before: every rule in `theme/sensorium.css`
waits on a `data-palette` or `data-sx-*` mark on `<html>`.

## Files

- `lib/sensorium.js`: the three pages, and `LANES`, the board's contents. Add or move an experiment there.
- `theme/sensorium.js`: on every page; applies the reader's settings, repaints dynamic palettes each
  minute, and resumes carried sound. `window.Sensorium.set(key, value)` changes one and gives a Cue.
- `theme/palettes.js`: the Palettes and their Roles (Node and browser; tested in `test/sensorium.test.js`).
- `theme/sound.js`: the Sound engine, loaded only when wanted. `window.Sound`.
- `theme/exp.js`: the buttons on the three pages, Wander and On this day, the Sound board.

## Colour

A palette is three hues and a chroma, like the logo's Fork; static ones are fixed, dynamic ones are a
function of time (Almanac, Sundial, Tide) or of the page (Leaf). Each Role takes one of the three at the
strength of ink, line or wash, worked in OKLCH through the Almanac's Gamut guard, with separate
lightnesses for light and dark pages. Ink-strength roles keep at least 3:1 contrast (tested). The logo
takes the palette's three as well, overriding the Almanac's paint while one is chosen.

Roles: `--sx-link` underline, `--sx-hover`, `--sx-select` selection, `--sx-focus` ring and
`accent-color`, `--sx-count` Calendar counts, `--sx-quote` quotation rule, `--sx-note` footnote numbers,
`--sx-tag` tags, `--sx-mark` comment-tied words, `--sx-thumb` scrollbar.

## Sound

Synthesised with Web Audio from looped white, pink and brown noise and a few oscillators, so there are
no recordings to license. After myNoise (ten bands, Animate) and Moodist (MIT; layers, fades, sleep
timer, shared mixes). Layers: Rain, Wind, Surf, Brook, Hearth, Crickets, Birds, Thunder, Bowl, Clock,
Bed (ten octave Bands of pink noise, 31 Hz to 16 kHz), Binaural (200/206 Hz). Scenes: Rainy study,
Night garden, Seashore, Hearth, Long Now, Deep focus. Drift lets levels wander; Sleep fades out;
Share gives `/exp/sound/#mix=rain60,clock18;b=5677654321`; Pop out opens a small window that keeps
playing while you read; Carry resumes the mix on the next page at the first touch (browsers forbid
sound before a gesture).

Cues: `Sensorium.cue('sparkle' | 'chime' | 'rumble')`, a very faint sound for a changed setting,
routed past the mix's volume so it plays whether or not the Sound is on; readers can turn Cues off on
the board. The sidebar's Theme | Columns | Text buttons can call it.

## Doors, Wayfinding, Context (2026-12-21)

For readers who come by other senses, and for everyone where it helps. Named for what they do, not for
who uses them: we are all composites. Done for every page: a Context line at the top (screen-reader
visible, shown on request), Pilcrows (`#p1`...), Contents under the title (3+ sections),
`<meta name="last-modified">`, a markdown twin linked by `rel="alternate"`, `llms.txt`, `robots.txt`.
Prefs (`/exp/prefs/`, also as markdown) documents every setting and the `?sense=` address form; WebMCP
tools register where `document.modelContext` exists, unless `webmcp:off`. The Sound's rules are at
`/exp/sound/score.md`. Files: `lib/doors.js`, `context()` in `lib/sensorium.js`.

## Loading (2026-12-21)

A bootstrap inlined in every page's head (`BOOT` in `lib/sensorium.js`, about 1 KB) puts the reader's
remembered Dials (theme, text size, columns) and Sensorium settings on `<html>` before the first frame,
with the last palette colours from `tln-paint`: no flash of the default, and no sidebar drawn at one
text size and redrawn at another. `palettes.js` loads only for a reader who has chosen a palette,
`sound.js` only when sound is wanted, and the board's own styles (`exp.css`) and script (`exp.js`) only
on `/exp/` pages; the site-wide `sensorium.css` holds just the effects (about 5 KB).

The board is Snug: live things in one comma line, a setting on a line of its own, trials and ideas in a
line apiece. Each name links to its page, or to its entry in the reader's Glossary, or carries its note
in a hover.

## Next

Leaf as a default for wiki pages; Palette voices (palette and scene choosing each other); CC0 field
recordings calibrated band by band; Moonlight; Faces of the years; Tide line; A door a day; Presence.
Who's who and Friends' feeds are their own workstream.
