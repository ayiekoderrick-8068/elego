# Figma screen mapping

File: `bVmEY9FIfrCVWBSNNWSlfR`. Full node-id table (light / dark / prototype) is in `design/handoff/screen-index.csv`.
Reference images: `design/reference/board/*.png` are ~1x crops of the master-board overview, **not** 2x/3x Figma exports.
Status: ✅ built and compared against the board crop · ◐ partial · ⬜ not started.

| # | Screen | Light node | Route | Status |
|---|---|---|---|---|
| 16 | Splash | see CSV | `/` and `/splash` | ✅ goes to onboarding (first run) then welcome |
| 17 | Electric onboarding | see CSV | `/onboarding` | ◐ slide 1 only; scooter art is a low-res crop |
| 1 | Welcome | 2:74 | `/welcome` | ✅ |
| 2 | Login | 2:139 | `/login` | ✅ validation real; sign-in via auth service (unavailable) |
| 12 | Registration | see CSV | `/register` | ✅ |
| 13 | OTP verification | see CSV | `/verify-otp` | ✅ 6 boxes, paste, 30s resend timer |
| 18 | Forgot password | see CSV | `/forgot-password` | ✅ |
| 15 | Reset password | see CSV | `/reset-password` | ✅ |
| 3 | Passenger home | 2:172 | `/home` | ✅ |
| 4 | Choose ride | 2:281 | `/choose-ride` | ✅ |
| 5 | Live tracking | 2:366 | `/ride/tracking` | ✅ sample data (no tracking service) |
| 14 | Dark home | 8:454 | `/home` (dark theme) | ✔ dedicated layout, compared to board crop (diff 14.9) |
| 19 | Destination search | see CSV | `/destination` | ✅ |
| 20 | Confirm pickup | see CSV | `/pickup` | ✅ |
| 21 | Schedule ride | see CSV | `/schedule` | ✅ (submit not connected) |
| 22 | Select payment | see CSV | `/payment-method` | ✅ |
| 23 | Finding driver | see CSV | `/finding-driver` | ✅ never fabricates a match |
| 24 | Trip complete | see CSV | `/ride/complete` | ✅ sample data |
| 25 | Rate ride | see CSV | `/ride/rate` | ✅ (submit not saved) |
| 6 | Driver dashboard | 2:… (see CSV) | `/driver` | ✅ online toggle is local only |
| 26 | Driver request | see CSV | `/driver/request` | ✅ sample request |
| 27 | Driver pickup | see CSV | `/driver/pickup` | ✅ |
| 28 | Driver active ride | see CSV | `/driver/active` | ✅ completion not recorded |
| 29 | Driver earnings | see CSV | `/driver/earnings` | ✅ sample data |
| 34 | Account | see CSV | `/account` | ✔ built (no Figma frame to compare) |
| 24 | Digital wallet | 2:… see CSV | `/wallet` | ✅ sample balance + transactions |
| 25 | Deposit | see CSV | `/wallet/deposit` | ✅ validation real; submit goes to payment service |
| 26 | Withdrawal | see CSV | `/wallet/withdraw` | ✅ cannot exceed balance |
| 27 | Payment confirmation | see CSV | `/wallet/confirm` | ✅ never navigates to success without provider confirmation |
| 28 | Payment success | see CSV | `/wallet/success` | ✅ only for a confirmed payment; `?demo=1` sample in dev builds |
| 29 | Payment history | see CSV | `/wallet/history` | ✅ sample data, filters work |
| others | 7, 10, 11, 30-33, 35-38 (Figma numbering) | | | ⬜ |

Flow: home → destination → pickup → choose ride → (payment) → finding driver. Tracking, complete and rate are reachable by URL only until a dispatch backend exists. The clock icon in the home search bar opens Schedule (inferred; not specified in the board).

Driver routes are wrapped in `RequireRole role="driver"` (`src/auth/AuthContext.tsx`). This is a UI gate only: with no auth backend nobody is signed in, so driver screens are denied by default. For local previews set `VITE_PREVIEW_ROLE=driver` in `.env.development.local` (dev builds only). Server-side authorization is still required for every driver API.

Auth flow: splash → (first run) onboarding → welcome → register → verify OTP → (service decides) home/driver; login → home/driver by the role the **server** returns; forgot password → verify OTP → reset password → login. `src/auth/service.ts` is the boundary; the default implementation reports "unavailable" for every call, so nothing signs in, sends a code or resets a password until a real backend is wired.

| 11 | Notifications | see CSV | `/notifications` | ✔ built (no Figma frame to compare) |
| 36 | Edit profile | see CSV | `/profile/edit` | ✔ built (no Figma frame to compare) |
| 37 | Security | see CSV | `/security` | ✔ built (no Figma frame to compare) |
| 38 | Help & support | see CSV | `/help` | ✔ built (no Figma frame to compare) |
| 7 | Activity | see CSV | `/activity` | ✔ built (no Figma frame to compare) |
| 8 | Receipt | see CSV | `/receipt`, `/receipt/:id` | ✔ built (no Figma frame to compare) |
| — | Payout history | see CSV | `/payout-history` | ✔ built (no Figma frame to compare) |
| 35 | Messages | see CSV | `/messages` | ✔ built (no Figma frame to compare) |
| — | Saved places (list / add / edit) | not in index | `/places`, `/places/new`, `/places/:id/edit` | ✔ built (no Figma frame to compare) |
