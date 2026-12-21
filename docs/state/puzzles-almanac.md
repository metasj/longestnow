# Puzzles and Almanac
Back to [state](../state.md). Code: `lib/puzzles.js`, `test/puzzles.test.js`, `theme/almanac.js`, `test/almanac.test.js`. Related: [gatehouse](gatehouse.md), [sensorium](sensorium.md).

- Puzzles (proof of care for Gatehouse): word puzzle plus visual kinds (`odd`, `peak`, `saddle`, `cube`, `mirror`). Word puzzle: no Check button, Enter drops the same circle the visual puzzles use, two lines (a short ask, full sentence on hover). Rubric is 1 to 6; level 6 adds *mirror* (five turned F glyphs, one flipped: the Turnover) and *gusty* saddles (arrows jostled up to 25°). The Worker imports `lib/puzzles.js`, so a change needs a Worker redeploy.
- Almanac: logo hue is the Day wheel, one smooth turn every 23 hours (`dayWheelHours` in `theme/almanac.js`), so it drifts visibly over a few hours and returns to its start; Year wheel, Moon breath, Fork split and Gamut guard unchanged. Preview with `?almanac=<date>`. Contrast must stay at or above 3:1.
- Next: nothing open.
