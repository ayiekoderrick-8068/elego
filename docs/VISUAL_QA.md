# Visual QA

Method (`npm run build`, `npm run preview -- --port 4173`, then `node qa/compare.mjs` with `CHROMIUM_PATH` set): renders each route at 390 x 844 (1x) with simulated 36px top / 34px bottom safe areas, and composes **Figma board crop | implementation | difference** into `qa/out/compare/` (git-ignored; regenerate).

**Caveats:** the reference is a ~1x crop of the overview board, not a 2x/3x Figma export; no layer values were read from Figma, so spacing was matched by measuring the crops. The mean-difference number is a rough guide only (text anti-aliasing and the map artwork inflate it). Passing it is not "pixel-perfect".

| Screen | Mean abs diff (0-255), start of work | Latest |
|---|---|---|
| 03 Passenger home | 14.8 | 11.1 |
| 19 Destination search | 28.3 | 13.7 |
| 20 Confirm pickup | 23.2 | 11.6 |
| 04 Choose ride | 14.8 | 12.1 |
| 22 Select payment | 28.9 | 10.2 |
| 21 Schedule ride | 28.0 | 10.2 |
| 23 Finding driver | 11.7 | 10.9 |
| 05 Live tracking | 18.7 | 13.9 |
| 24 Trip complete | 26.9 | 7.5 |
| 25 Rate ride | 27.0 | 12.6 |

Defects found by visual comparison and fixed: bottom sheet not overlapping the map; route drawn in % instead of Figma's fixed-px geometry; map artwork scale; summary-card row height (46 -> 48px); CTA position; driver-row text collision; default-blue link; 36px touch targets.

Known remaining differences: Figma's glass cards are slightly more translucent/greener than ours; icons are a stand-in set (not Figma SVGs); route/marker styling approximates; Home map crop differs; dark theme not compared (no dark frames available); status bar and home indicator are not drawn (device provides them).
