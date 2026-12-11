# Test results

Run 2026-12-10 in WSL Ubuntu, Node 24.22.1.

| Check | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm test` (Vitest, 8 tests: theme resolve/persist, login validation, password toggle, dock current tab, passenger flow destination→pickup→choose ride→payment, finding-driver never claims a match, rating) | 8/8 pass |
| `npm run build` | pass |
| `qa/shots.mjs`: 13 routes x 6 widths (320/360/375/390/414/430) x 2 themes = 156 captures | 0 horizontal overflow; 0 interactive targets < 44px (after fixing 36px segmented buttons and the pickup-notes input) |

Not tested: real devices, low-end Android performance, screen readers, keyboard/safe-area behaviour on hardware, any backend/auth/payment flow (none exist).

## Update — driver screens
- `npm test`: **13/13** pass (adds: driver routes denied with no role and for a passenger; online toggle hides requests offline; request→pickup→active; earnings marks the Wallet tab, not Home).
- `qa/shots.mjs` against the dev server (driver role preview): 18 routes x 6 widths x 2 themes = **216 captures, 0 overflow, 0 targets < 44px** (after fixing the 32px online switch).
- Role gating is verified in the UI only. No server exists to test authorization.

## Update — wallet & payments
- `npm test`: **21/21** pass. New (8): wallet balance/links/active tab; deposit amount validation (min, max); withdrawal cannot exceed balance; M-Pesa number validation; **no success shown when no provider is connected** (error "No money was moved"); success shown only when an injected service returns `confirmed`; success route empty without a confirmed payment; history filter.
- `qa/shots.mjs`: 23 routes x 6 widths x 2 themes = **276 captures, 0 overflow, 0 targets < 44px**.
- Not tested: any real M-Pesa/bank/card provider, sandbox or otherwise (none integrated); server-side validation, idempotency, receipts, webhooks, rate limiting.

## Update — auth
- `npm test`: **32/32** pass. New (11): welcome navigation; login never signs in without an auth service; login follows the role the *server* returns (driver → dashboard); register validates every field; register proceeds to OTP only when the service accepts; register stays put with no service; OTP needs 6 digits, accepts paste, advances to reset; OTP resend countdown; forgot-password validation + service call; reset-password length/match validation → login; splash → onboarding (first run) → welcome (afterwards).
- `qa/shots.mjs`: 29 routes x 6 widths x 2 themes = **348 captures, 0 overflow**; 0 targets < 44px (checkbox inputs inside a ≥44px label row are treated as covered by the label).
- Not tested: any real authentication, session security, OTP delivery, rate limiting/lockout, 2FA, biometrics, Google sign-in (none exist).

## Splash milestone
- `tsc -b` clean, production build OK, Vitest 42/42 (10 new splash tests: cold launch + self-removal, new/returning/passenger/driver routing, passenger blocked from driver screens, no replay on navigation, slow session restore wait, hung-check cap at 4 s, reduced motion, dark theme, destination mapping).
- Visual: `qa/splash.mjs` seeks Web Animations to 200/450/700/1000/1250/1500/1700/2000/2400 ms in light and dark at 390x844 (frames in git-ignored `qa/out/splash/`). Reviewed by eye. Small-screen (320 px) and real-device checks not yet run.

## Account & notifications milestone
- tsc clean, build OK, Vitest 47/47 (5 new: signed-out/in account, sign out, driver row, bell/link to notifications, mark read/all).
- Sweep on /account and /notifications: 24 captures (6 widths x 2 themes), 0 overflow, 0 targets under 44 px. Light/dark screenshots reviewed by eye.

## Edit profile / Security / Help milestone
- tsc clean, build OK, Vitest 53/53 (6 new: sign-in gate, validation, no false "saved", confirmation only on service success, password rules, FAQ without invented contacts, menu navigation).
- Sweep on the 3 routes: 36 captures, 0 overflow, 0 targets under 44 px. Light/dark reviewed by eye.

## Activity & receipt milestone
- tsc clean, build OK, Vitest 59/59 (6 new: grouping/filter, row -> receipt, cancelled = no charge/no share, unknown id, trip-complete link, dock active tab).
- Sweep on 3 routes: 36 captures, 0 overflow, 0 targets under 44 px. Light/dark reviewed by eye.

## Payout history milestone
- tsc clean, build OK, Vitest 62/62 (3 new: role gate, list + filters, link from earnings). Sweep: 12 captures, 0 overflow, 0 targets under 44 px. Light/dark reviewed by eye.

## Messages milestone
- tsc clean, build OK, Vitest 68/68 (6 new: empty-send disabled, never "Sent" without confirmation + retry, confirmed send/quick reply, retry success, driver view, entry points). Sweep incl. /messages, /ride/tracking, /driver/pickup: 36 captures, 0 overflow, 0 targets under 44 px. Light/dark reviewed by eye.

## Activity filters milestone
- tsc clean, Vitest 73/73 (5 new: period+payment+count, search+status, empty/clear, URL params incl. junk values, panel opens from URL). Sweep on /activity (+ filtered URL): 0 overflow, 0 targets under 44 px. Light/dark reviewed by eye.

## Saved places milestone
- tsc clean, Vitest 85/85 (12 new: empty state, validation, add + persistence, single Home, edit, delete confirm/cancel, ride-to-place, destination search, corrupt/hostile storage, sign-out clears, account link role split, not-found). Sweep on /places, /places/new, /destination: 36 captures, 0 overflow, 0 targets under 44 px. Light/dark reviewed by eye.

## Dark home milestone
- tsc clean, Vitest 90/90 (5 new: dark layout, light unchanged, shortcut unset/set, light shortcut address). Sweep on /home (12 captures): 0 overflow, 0 targets under 44 px. Board-crop comparison: mean abs diff 14.9/255 (rough guide only).
