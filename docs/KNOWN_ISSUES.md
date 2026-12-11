# Known issues / blockers

1. **Figma access:** the `figma` MCP is configured only in the WSL Claude config and needs OAuth; it is not available in the VS Code session. Reference images are 1x crops of the overview board. No exact typography/spacing/shadow values, no 2x/3x frames, no SVG icons/illustrations, no dark frames.
2. **No backend:** no API, auth, OTP, payments, maps, routing, dispatch or fare service. Passenger screens show sample data from `src/demo/sample.ts` (labelled DEMO in code). Real data must replace it before release.
3. **Illustrative map:** the map is a static artwork image; routes/markers are drawn from fixed sample geometry and are not navigation data.
4. **PROVISIONAL tokens:** dark-theme surfaces/text/border, danger colour, hero gradient; dark map treatment is a CSS filter and looks washed-out.
5. **Glass fidelity:** translucency/tint approximates the Figma material; icons are a stand-in set.
6. **Not built:** screens 7-13, 15-18, 30-33, 35-38 (wallet, most auth/account), Capacitor wrapper, biometrics, visual-regression CI.
7. Flow screens 05/24/25 are reachable only by URL until a dispatch backend exists.
8. No GitHub remote (by request).
9. **Driver role gate is UI-only.** There is no auth/session backend; `RequireRole` denies by default and `VITE_PREVIEW_ROLE` (dev only) enables previews. Real RBAC must be enforced server-side.
10. Driver pickup/active-ride sheets were not tuned beyond the first pass (diff ~13).
11. **No payment provider.** M-Pesa, bank transfer and card are UI only. `PaymentService` must be implemented against a real backend (STK push + callback, idempotency keys, server-side validation) and tested in the provider sandbox before any real use. Fee ("KES 0"), limits (max deposit 150,000) and balance are placeholders.
12. Bank transfer / card choices proceed to the same confirm screen without collecting bank or card details; do not collect card data in the client — use a hosted/tokenised provider.
13. **No auth backend.** Sign-in, registration, OTP send/verify, forgot/reset password all go through `AuthService`, whose default reports "unavailable". Still to build/verify against a real service: secure session handling (httpOnly cookies/short-lived tokens), rate limiting and lockout, two-factor authentication, biometric unlock, Google sign-in. Client validation is a convenience only.
14. **Onboarding slides 2-3 are not in the master board.** Only slide 1 is designed, so Next and Skip both finish onboarding; the 3-dot indicator is decorative. The scooter image is a ~1x crop of the board (Figma SVG/illustration export unavailable), is not theme-aware and looks soft on high-DPI screens. Replace with the Figma export.
15. Welcome glass card, Verify-code button (shown disabled until 6 digits) and the splash progress animation differ intentionally or slightly from the static frames.

## Splash
- No vector master of the logo was supplied. `src/splash/logoPath.ts` is an auto-trace (potrace) of the 1024x1024 JPEG; edges are close but not designer-exact. Swap in the official SVG when available.
- The logo is one merged shape (wheel rings touch the "e"/"o"), so car and wordmark are split with clip regions. During 400-900 ms the lower wheel-ring edges and tops of "e"/"o" appear slightly late/early (visible as small notches). Fixable only with a layered vector master.
- Wheels are concentric rings, so "wheel rotation" has no visible effect on the unmodified artwork (not redesigned); the cue is carried by the car slide and bolt charge.
- Timing/easing was matched by eye to the supplied GIF's frames, not measured; no pixel-perfect claim.
- Session restore has no backend: with the default service the app always lands on onboarding/login. Dev preview role (`VITE_PREVIEW_ROLE`) exercises the role routes.
- Not measured on real devices: 60 fps is by design (transform/opacity, will-change) but unprofiled.

## Account & notifications
- No Figma frame/reference crop for Account (10/34) or Notifications (11) was available, so layout follows the design system and existing screens, NOT a visual comparison. Verify against Figma once the MCP is authorised.
- Profile name/phone and notification items are DEMO placeholders (`src/demo/sample.ts`); no profile or notification service exists. Read state is session-local.
- Sign out only clears UI state; with a real backend it must also revoke the server session.

## Edit profile / Security / Help
- No Figma frames for screens 36-38 were available: layout follows the design system, not a visual comparison.
- Profile fields are empty/sample (no profile read API). Saving and password change are wired to optional service methods that don't exist yet, so both report "not connected".
- FAQ copy is generic placeholder guidance — product/support should review. Support contact needs `VITE_SUPPORT_EMAIL` (and likely phone/chat) from the business.
- No 2FA, session list or account deletion yet (need backend).

## Activity & receipt
- No Figma frames for screens 7/8 were available: layout follows the design system, not a visual comparison.
- Trips are DEMO data (`SAMPLE_TRIPS`); no trip-records service. The receipt is an on-screen summary only: no receipt/invoice number, tax details or PDF download (not faked). The `/receipt` variant uses the live booking plus sample driver/trip stats.
- Driver Activity shows the same passenger-style trip list; driver payout history (`/payout-history`) is still unbuilt.

## Payout history
- No Figma frame for this screen: layout follows the design system, not a visual comparison.
- Payouts are DEMO data (`SAMPLE_PAYOUTS`); statuses must come from a server payouts service. Masked account numbers are placeholders. The driver gate is UI-only; the payouts API must enforce driver authorisation.
- No payout detail view, failure reasons or reference numbers (not invented).

## Messages
- No Figma frame for screen 35: layout follows the design system, not a visual comparison.
- Conversation history is DEMO; there is no messaging service, so nothing can be sent. No realtime updates, read receipts, attachments or push. A real service must restrict chat to the two parties of an active trip and sanitise/rate-limit content.
- Single thread only (no conversation list). Calling is still not connected.

## Activity filters
- No Figma frame for the filter UI (design-system layout only). Filtering is client-side over DEMO data; with a real trip service, filter + pagination must be server-side. No date-range picker or sort order yet.
- Cancelled trips have no payment method, so any specific payment filter hides them (intended).

## Saved places
- No Figma frames for saved places: layout follows the design system, not a visual comparison.
- On-device only: places don't sync across devices or survive clearing site data; there is no account-level store. Addresses are free text with no geocoding, map pin or place search (no maps provider). localStorage is readable by anything running on the origin, so these are personal location data: if synced later, store them server-side with access control.
- The delete confirmation uses the primary button style rather than a destructive (red) one.

## Dark home
- Compared against the board crop (not a 2x export): mean abs diff 43.7 -> 14.9 after tuning, mostly frame corners/status bar, gradient and map crop. Not pixel-perfect and not claimed to be.
- Deviations: a schedule (clock) button is kept inside the search pill (reachable nowhere else; not in the frame); the dark frame has no "3 rides nearby" pill or recent destination, so they're omitted in dark only; the map image is the shared stand-in, cropped differently from the frame. Dock restyling (mint active tab) is scoped to this screen; other dark screens keep the provisional dock.
- Dark tokens remain PROVISIONAL until the Figma MCP/exports are available.
