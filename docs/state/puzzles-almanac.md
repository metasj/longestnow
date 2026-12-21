# Puzzles and Almanac
Back to [state](../state.md). Files: `longestnow/puzzles/` in the project folder (`lib_puzzles.js`, `bin_tln.js`, tests). Related: [sensorium](sensorium.md).

- Puzzles: word and visual puzzles used by Gatehouse as proof of care. The word puzzle has a dead "Check" button (remove, T-09); visual puzzles mark a chosen point with a circle on Enter, which the word puzzle's cursor should echo (T-09); both should fit two lines (T-10).
- Level 6 (T-25, 2026-12-21): new *mirror* kind (five turned F glyphs, one flipped: the Turnover; 4 by right angles, 5 any angle, +1 small) and *gusty* saddles (arrows jostled up to 25°, +1). Rubric now 1 to 6 (`TOP` in `lib/puzzles.js`); `theme/site.js` says "of 6".
- Almanac: `theme/almanac.js` (OKLCH: Year wheel hue, Day sway, Moon breath, Fork split, Gamut guard); preview with `?almanac=<date>`. Wanted: faster continuous drift, noticeable over hours, full return in 23 hours (T-11).
