# Test results

Run 2026-12-10 in WSL Ubuntu, Node 24.22.1.

| Check | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm test` (Vitest, 8 tests: theme resolve/persist, login validation, password toggle, dock current tab, passenger flow destination→pickup→choose ride→payment, finding-driver never claims a match, rating) | 8/8 pass |
| `npm run build` | pass |
| `qa/shots.mjs`: 13 routes x 6 widths (320/360/375/390/414/430) x 2 themes = 156 captures | 0 horizontal overflow; 0 interactive targets < 44px (after fixing 36px segmented buttons and the pickup-notes input) |

Not tested: real devices, low-end Android performance, screen readers, keyboard/safe-area behaviour on hardware, any backend/auth/payment flow (none exist).
