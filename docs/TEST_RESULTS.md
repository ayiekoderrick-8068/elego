# Test results

Run 2026-12-10 in WSL Ubuntu, Node 24.22.1.

| Check | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm test` (Vitest, 5 tests: theme resolve/persist, login validation, password toggle, dock current tab) | 5/5 pass |
| `npm run build` | pass (JS 270 kB / 86 kB gzip) |
| `qa/shots.mjs`: 3 routes x 6 widths (320-430) x 2 themes = 36 captures | 0 horizontal overflow; 0 interactive targets under 44px (after fixing 36px segmented buttons) |

Not tested: real devices, Android low-end performance, screen readers, auth/ride/wallet flows (not built).
