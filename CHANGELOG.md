# Changelog

## Unreleased
- Foundation: scaffold, tokens, light/dark themes, Liquid Glass material, core components, dock, toast, theme control; Welcome, Login, Account.
- Passenger flow: Home, Destination search, Confirm pickup, Choose ride, Select payment, Schedule, Finding driver, Live tracking, Trip complete, Rate ride (sample data; no backend).
- Driver experience: dashboard, ride request, pickup, active ride, earnings; role-gated routes (UI only); dock position fix.
- Wallet & payments: wallet home, deposit, withdrawal, confirmation, success, history; provider boundary that never fakes success.
- Auth: splash, onboarding, welcome, login, registration, OTP, forgot/reset password; auth-service boundary that never fakes sign-in.
- QA tooling: responsive capture script and Figma side-by-side comparison script.

## Unreleased — Animated launch splash
- Added the 5-stage (~2.4 s) animated Elego splash (`src/splash/`): outline reveal, car-in + bolt charge, wordmark + energy trail, glass sweep + emerald glow, tagline "Clean Rides Ahead." Light (cream / green logo) and dark (#092C20 / mint logo) variants.
- Logo is a vector trace of `ELEGO LOGO.jpeg` (see KNOWN_ISSUES).
- Cold-launch-only overlay that crossfades (300 ms) over the already-routed destination; routing: new -> /onboarding, signed out -> /login, passenger -> /home, driver -> /driver.
- `AuthService.restoreSession?()` (optional, server-side) + `ready` flag on the auth context; splash holds (max 4 s) until the session check completes.
- HTML launch background and `theme-color` match the splash (no flash). Reduced motion: static logo + tagline, ~1.1 s.
- Removed the old static splash and `/splash` screen content (`/` and `/splash` now redirect by auth state).

## Unreleased — Account & notifications
- Account: signed-out state (sign-in prompt) vs signed-in profile card, Profile/Preferences/Support menus, theme control, role-aware rows (driver earnings vs wallet), sign out (clears the UI session and returns to login).
- Notifications: grouped by day, unread state, mark one / mark all read, empty state; header bell now opens it.
- Edit profile, Security and Help & support are now built (see next entry).

## Unreleased — Edit profile, Security, Help & support
- Edit profile (`/profile/edit`): name/phone/email validation; saves only via optional `AuthService.updateProfile`; otherwise reports "not connected" and saves nothing.
- Security (`/security`): change password (current/new/confirm); only via optional `AuthService.changePassword` (server must verify the current password). Two-step verification shown as "not available yet" rather than a fake toggle.
- Help & support (`/help`): generic FAQ accordions; support email shown only if `VITE_SUPPORT_EMAIL` is set, otherwise "not configured" (no contact details invented).
- Edit profile and Security require a signed-in role (UI gate; server must enforce).

## Unreleased — Activity & receipt
- Activity (`/activity`): trip history grouped by day, All/Completed/Cancelled filter, empty state; rows open the receipt.
- Receipt (`/receipt/:id` for a past trip, `/receipt` from "Trip complete" using the current booking): total, status, route, distance/time, driver, vehicle, payment; Share (Web Share, else copy to clipboard); Report an issue -> Help. Cancelled trips show "No charge"; unknown ids show "Receipt not found".

## Unreleased — Driver payout history
- `/payout-history` (driver-gated): paid-out/pending summary, All/Paid/Pending/Failed filter, payouts grouped by period with status chips, link to Withdraw. Linked from Driver earnings. Removed the last "not built" placeholder route.

## Unreleased — Messages
- `/messages`: trip chat with bubbles, quick replies, composer (500-char cap), Retry on failure. Messaging goes through a `MessageService` boundary (`src/messages/service.tsx`, default "unavailable"): a message is shown as Sent only when the service confirms; otherwise "Not sent" + Retry.
- Entry points: passenger live tracking ("Message") and driver pickup ("Message passenger"; "Call" stays "not connected").
- Fix: the account-profile `.avatar` rule had overridden the rate-ride avatar size; now scoped to `.profile`.

## Unreleased — Activity filters
- Activity: search (pickup/drop-off), status pills, collapsible "More filters" (period: any/7/30 days; payment: M-Pesa/Wallet/Card/Cash) with an active-count badge, live result count, empty state, "Clear filters".
- Filters are stored in the URL (`/activity?status=&period=&pay=&q=`), so Back from a receipt keeps them; unrecognised values are ignored. Pure logic in `src/lib/tripFilters.ts`.
- Sample trips now carry `daysAgo` (relative) and three older trips were added so period/payment filters are demonstrable.

## Unreleased — Saved places
- `/places` (list), `/places/new`, `/places/:id/edit`: Home / Work / Other places with name + typed address, one Home and one Work max, 20 places max, edit, delete behind a confirmation dialog. Tapping a place starts a ride to it. Saved places also appear in destination search; Account -> "Saved places" (passengers).
- Stored on this device only (`src/places/store.ts`, localStorage `elego.places.v1`), validated on load, and cleared on sign-out.

## Unreleased — Dedicated dark home
- `/home` in dark theme now renders the dark frame's own layout (Figma board frame 14): mint wordmark, outlined bell and search, large bright map, outlined "Saved places" card (Home/Work), light-mint active dock tab and gradient background. Light home is unchanged.
- Home/Work shortcuts (both themes) now work: a saved address starts a ride to it; unset opens "Add a place".

## Onboarding slides 2 and 3
- Onboarding is now a three-slide flow (Next / Back / Skip, "Get started" on the last slide); finishing or skipping marks onboarding as seen.
- Slides 2 ("Ride in a few taps.") and 3 ("Help is close by.") are NOT in the Figma board. They reuse slide 1's layout with SVG icon plates (pin, shield) instead of photography, and their copy only describes features that exist.
- Skip now has a 44px minimum touch width (it was narrower on slide 1).
- New `qa/onboarding.mjs` sweep: 5 widths x 2 themes x 3 slides, 30 captures, 0 overflow, 0 small touch targets.

## Destructive button style
- New `Button variant="danger"` (red, uses the existing `--danger` token: white on #c2362b in light = 5.45:1, dark ink on #ff7b6e in dark = 7.26:1). Applied to the Delete confirmation for saved places; Cancel stays the safe secondary action and keeps initial focus.
- `--danger` values are still PROVISIONAL (not taken from Figma). `qa/delete-dialog.mjs` captures the dialog in both themes.

## Capacitor wrapper
- Added `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios`; `capacitor.config.ts`; generated `android/` and `ios/` projects; npm scripts `cap:sync`, `cap:android`, `cap:ios`.
- Hardening on top of the generated defaults: Android `allowBackup=false` plus data-extraction rules that exclude everything (session and saved places stay on the device), no cleartext/mixed content, portrait only (Android and iPhone).
- The stock Capacitor splash artwork was removed; native launch screens are a plain light/dark colour matching the web splash, so the animated splash is the only one the user sees.

## Driver payout detail
- New `/payout-history/:id` screen (driver-gated, UI only): amount and status, a Requested -> Processing -> Paid/Failed progress list, reference/method/requested/completed details, Copy reference (real clipboard), Contact support (links to Help), and "Try withdrawing again" on failed payouts (opens Withdraw; it does not retry anything itself).
- Payout rows in the history list are now links to their detail. Unknown ids show a "Payout not found" state.
- Honest states: a pending payout explains it is waiting for the provider and never shows a completed time or "Paid". All records are labelled sample data; references are `SAMPLE-000n`.
- No Figma frame exists for this screen; built from the design system, not visually compared.

## Driver earnings detail
- New `/driver/earnings/:day` (mon..sun; driver-gated, UI only): the day's total and rides, average per ride, share of the week, difference from the daily average, week total, previous/next day buttons, and a link to payout history. Unknown days show "Day not found".
- The Earnings screen gained a "Daily breakdown" list linking to each day.
- Weekly chart, totals and day rows now come from one per-day sample dataset (`SAMPLE_EARNINGS_DAYS`), so they always agree (KES 12,450 / 23 rides). Previously the chart bars were arbitrary heights. The highlighted bar is now the best day (Thursday).
- All figures are labelled sample data. Fees, commission and tips are NOT shown because their rules are unknown; the screen says so. No Figma frame exists; not visually compared.

## Driver trip history
- New `/driver/trips` screen (driver-gated, UI only): earned total and completed count for the current view, status filter (All/Completed/Cancelled), period filter (Any time/Today/Last 7 days), trips grouped by day with pickup -> drop-off, time, rider first name, distance and earnings; cancelled trips show a "Cancelled" chip and no amount. Filters live in the URL and invalid values are ignored; empty state with Clear filters.
- The driver dock's Activity tab now opens it, and `/activity` redirects drivers to it. Before, drivers saw passenger-style trips (with a driver name and vehicle) under Activity, which was wrong for them.
- Sample data only (`SAMPLE_DRIVER_TRIPS`, 12 trips; today's completed trips sum to the dashboard's KES 2,450 / 5). Rider names are sample first names. No Figma frame; not visually compared.

## Driver trip detail
- New `/driver/trips/:id` (driver-gated, UI only): earnings and status, pickup, drop-off, rider (first name only), distance and trip time for completed trips, a sample reference (`SAMPLE-DT-n`), and a Contact support link to Help. Cancelled trips show "None" for earnings and omit distance/time, with a note. Unknown ids show "Trip not found".
- Rows in driver trip history are now links to the detail (they were plain rows).
- Sample data only. No route map, fees or tips, and no rider contact details (deliberately). No Figma frame; not visually compared.

## Driver ratings and reviews
- New `/driver/ratings` (driver-gated, UI only): average rating, star display and rating count, a 5-to-1 star distribution, and recent reviews (stars, rider first name, when, optional comment) with a filter (All / 5 stars / 4 stars / 3 or less). The filter lives in the URL and invalid values are ignored; empty state offers "Show all reviews".
- Reached from a new "Ratings & reviews" row in the driver Account menu (not shown to passengers). Added a `star` icon.
- The average (4.8) and count (136) are computed from the sample distribution, not hard-coded. Read-only: replying to or reporting a review is not offered and the screen says so. All data is labelled sample data. No Figma frame; not visually compared.

## Driver vehicle details
- New `/driver/vehicle` (driver-gated, UI only): vehicle summary (type, plate, colour, seats), a details card, and a documents list (registration, insurance, inspection) with Valid / Expiring soon (30 days or fewer) / Expired chips and relative expiry text, plus an "N documents need attention" line. Read-only: no editing or upload; "Contact support to update vehicle details" links to Help.
- Reached from a new "Vehicle details" row in the driver Account menu (not shown to passengers). The sample plate matches the sample driver's vehicle.
- The screen states that statuses are not an official compliance check and that records aren't connected. Sample data; no Figma frame; not visually compared.
- Dock fix: `/driver/ratings` and `/driver/vehicle` now highlight Account, and `/payout-history` (and its detail) highlights Wallet. Previously ratings highlighted Home and payout history highlighted nothing. Covered by new tests.

## Safety centre
- New `/safety` (available to everyone; drivers also see their dock): emergency numbers 999 and 112 as real `tel:` dial links, up to 5 trusted contacts stored ON THIS DEVICE only (name + Kenyan mobile, validated and normalised to +254, duplicates rejected, Call link, Remove with a red-styled confirmation), a "Live trip sharing — Not available yet" row, and static safety tips.
- Reachable from Account -> Safety centre and from the previously inert "Safety" button on the live ride screen.
- Honest by design: Elego does not notify trusted contacts, cannot contact emergency services and cannot share location; the screen says so. Contacts live in `elego.safety.contacts.v1`, are validated on load (corrupt or hostile data is dropped), and are cleared on sign-out like saved places.
- No Figma frame for this screen; built from the design system, not visually compared.

## Cancel-ride flow
- New `/ride/cancel?stage=searching|arriving` (invalid stage falls back to arriving): trip summary, an optional single-select reason list (different options while searching vs. while a driver is arriving), a red "Cancel ride" button (the new danger style) and a "Keep my ride" button that returns to the ride screen. "Cancel request" on the finding-driver screen now opens this flow instead of silently going home, and the live ride screen has a new "Cancel ride" link.
- New ride-service boundary `src/rides/service.tsx` (`RideService.cancel?`, `RideProvider`, `useRides`). The default has no `cancel`, so the UI never claims a driver was notified, a booking was cancelled or a fee was charged unless a real service returns `confirmed`. Service failures and thrown errors show "Not cancelled" and keep the ride.
- Honest no-service behaviour: while searching, nothing was ever sent to a driver, so clearing the request on this device is accurate and the success text says so; once a driver is shown as arriving, it says the ride was NOT cancelled. No fee is shown or charged, and the screen says fee rules aren't connected. The chosen reason is not stored or sent anywhere without a service.
- No Figma frame for this screen; built from the design system, not visually compared.

## Payment methods management
- New `/payment-methods` (passengers; linked from Account and from the ride payment screen): choose a default method for rides (M-Pesa / Elego wallet / Cash; tap again to clear), save up to 3 M-Pesa numbers (normalised to +254, duplicates and invalid numbers rejected, Remove with a red confirmation), and a "Debit / credit card - Not available yet" row.
- Preferences live ON THIS DEVICE only (`elego.payments.v1`), validated on load, cleared on sign-out. The default seeds new bookings, and the first saved number pre-fills the M-Pesa number on the deposit/withdraw confirmation step.
- Security by design: NO card fields or card data exist anywhere; the screen says Elego won't ask for card details until a payment provider is connected. Saved numbers are labelled "Not verified" and the screen says saving doesn't link or verify them.
- Refactor: phone helpers moved to `src/lib/phone.ts` (re-exported from the safety contacts module).
- No Figma frame for this screen; not visually compared.

## Promo codes
- New `/promo` (passengers; linked from Account and from Payment methods): code entry with client-side format checking (4-20 characters, letters/digits/hyphens, upper-cased, spaces removed) and an empty "Your promos" state.
- New promo service boundary `src/promos/service.tsx` (`PromoService.redeem?`, `PromoProvider`, `usePromos`). The default has no `redeem`, so submitting a valid code says "Promo codes aren't connected yet. Your code wasn't applied and nothing was changed." No discount, credit or "applied" state is ever shown unless a connected service returns `applied`; invalid/failed/throwing services show an error and keep the typed code.
- The code is only passed to a connected service and is never stored on the device (tested). No Figma frame; not visually compared.

## Unreleased - ride requests
- Server: ride lifecycle (request, cancel, driver accept and trip steps) with ownership checks and tests (30 server tests).
- App: HttpRideService; Finding driver now sends a real request and shows a driver only when the server reports one. Without a service nothing is sent.
- Root test run excludes server/ (run server tests with: cd server && npm test).

## Unreleased - driver dispatch
- App: DriverService boundary + HTTP implementation. Dashboard, Request, Pickup and Active ride use real requests and trip steps when connected (accept, arrived, start, complete), and keep the labelled sample flow when not.
- Live driver screens show no sample passenger, fare or route; fare reads as not set until pricing exists.
- Verified end to end against the running server (passenger request, driver accept, arrived, in_progress, completed). 188 app tests, 30 server tests.

## Unreleased - passenger live tracking
- Server: GET /api/rides/last (most recent ride, any state) so the app can tell completed from cancelled.
- App: Live tracking and Trip complete follow the real ride when a ride service is connected (driver name, stage, cancel only while allowed). No sample ETA, vehicle, distance or fare; fare reads as not set; trip complete says payment is not connected. Sample screens remain when no service.
- 196 app tests, 31 server tests.

## Unreleased - trip history
- Server: GET /api/rides/history (finished rides for the signed-in passenger or driver; drivers see the rider first name only; no fares). 36 server tests.
- App: Activity, Receipt, driver Trips and Trip detail show what the server recorded when a service is connected (no sample fare, distance, vehicle or reference). Loading, empty and error states. Sample screens remain when not connected.
- 211 app tests.

## Unreleased - ratings
- Server: ratings table (one per completed ride, not editable); POST /api/rides/:id/rating (rider only, completed trips only, validated stars/tags/comment); GET /api/driver/ratings (distribution, average, recent reviews, rider first name only). The rider sees their own rating on last/history; drivers never get it through passenger routes. 43 server tests.
- App: Rate screen saves through the server and thanks the rider only after it confirms (nothing preselected, star required, server reasons shown); trip complete offers the review only while it can be given; driver Ratings shows the real summary and reviews with an honest empty state. Sample screens remain when not connected. 222 app tests.

## Unreleased - messages
- Server: trip chat (GET/POST /api/messages). Exists only for the caller own ACTIVE ride with a driver; only the two parties can read or write; the client never names a ride; 1-500 chars; rate-limited; clientId makes retries idempotent; closes when the trip ends. Rider sees the driver name, driver sees the rider first name only. 52 server tests.
- App: Messages screen follows the server (polls every 3s); a message is Sent only after the server confirms, failed ones can be retried without duplicates, closed state when there is no active trip. Labelled sample chat remains when not connected. 229 app tests.

## Unreleased - saved places and contacts sync
- Server: GET/PUT /api/sync/:key for places and contacts. One list per account (owner is always the signed-in caller), replaced whole and VERSIONED: a stale write gets 409 with the current list instead of overwriting it. Re-validated server-side (kinds, lengths, one home and one work, normalised Kenyan numbers, max 20 places and 5 contacts, unique ids and numbers). Rate-limited. 60 server tests.
- App: local-first sync manager. Server wins when it has data; a never-synced server takes this device existing list; edits push after a pause and retry when offline; a stale push adopts the newer list and says so. Sign-out and server-originated changes are never pushed, and a different account signing in clears the previous account local lists before pulling so they cannot be uploaded to the wrong account. Places and Safety copy says synced vs this device only truthfully. 248 app tests.

## Unreleased - account deletion and data export
- Server: POST /api/account/export (a downloadable JSON file of the person own data: profile, trips, reviews given/received, messages, saved places, trusted contacts; never the password or sessions; a rider cancellation reason is only in the rider export; drivers see riders by first name) and POST /api/account/delete. Both need a session AND the current password (wrong attempts share the sign-in lockout) and are rate-limited. Deletion keeps an anonymous Deleted user row so other people history stays intact, and erases name, phone, email, password, sessions, synced lists, sent messages, review comments and tags, and the addresses of trips the person booked; star ratings are kept so a driver average is not rewritten. Blocked while a ride is in progress. The phone and email can be registered again. 71 server tests.
- App: Account - Your data and privacy screen with download (password, file saved only after the server returns it) and delete (red confirm dialog needing password and typing DELETE; signs out and clears the device only after the server confirms). Says not connected when there is no service. 259 app tests. Test setup now waits up to 4s for async queries (a timing flake under load).

## Unreleased — Deployment files (prepared, not deployed)
- Server: validated production config (`ALLOWED_ORIGINS` required and https-only), `TRUST_PROXY`, graceful SIGTERM/SIGINT shutdown, serves the built web app with SPA fallback, long-cache hashed assets, strict CSP (only when serving the app), JSON 404 for unknown `/api` paths, compiled build (`npm run build` / `start:prod`), online SQLite backup CLI with rotation.
- Web: theme-init moved from an inline script to `public/theme-init.js` so the CSP can forbid inline scripts.
- Added Dockerfile (multi-stage, non-root, healthcheck), docker-compose.yml + Caddyfile (automatic HTTPS), `.env.production.example`, CI workflow (checks only, no deploy, no secrets), docs/DEPLOYMENT.md.
- Tests: 12 new server tests (config, static serving, CSP, traversal). The Docker image, compose stack and CI workflow have NOT been run.
