
- Onboarding slides 2-3 are placeholders by design: copy and icon art are provisional until the designer supplies frames and illustrations. They were not compared against any Figma frame.

- Capacitor shell is scaffolded and synced but NOT built or run: no JDK/Android SDK/Xcode in the dev environment. The Android styles, data-extraction rules and iOS launch storyboard/colour-set edits are unverified on a real build. Expect to fix small issues on first native build.
- `appId` (`com.elego.mobility`) and app name are placeholders; app icons are the stock Capacitor icons (no official icon asset); no signing keys; no native status-bar/safe-area tuning or hardware back-button handling has been done; iPad still allows landscape.

- Payout detail is built on sample data only (no payouts service). The failed-state reason text is a sample string; real provider failure reasons, fees and settlement times need the backend. The failed step shows a filled red dot without an icon. Not compared with any Figma frame.

- Earnings detail is per-day sample data only (no earnings service). No per-trip list, fees, commission, tips or other weeks/periods; "this week" is the only period. Not compared with any Figma frame.

- Driver trip history is sample data (no trips service). Rows are not tappable: there is no driver trip detail/receipt screen yet, no search, no fees/tips, and the "Earned" figure is the sum of listed trips only. Not compared with any Figma frame.

- Driver trip detail is sample data (no trips service). No route map, fees, tips, rider rating, cancellation reason/who cancelled, or receipt export. Not compared with any Figma frame. (This resolves the earlier "rows are not tappable" note for driver trip history.)

- Driver ratings are sample data (no ratings service). The distribution covers all ratings but the list shows only 8 recent sample reviews, so the filter only filters those. No reply/report, no period filter, no per-trip link. Not compared with any Figma frame.
- (Fixed) The dock used to highlight Home on `/driver/ratings`; ratings and vehicle now highlight Account and payout history highlights Wallet.
- A `ReferenceError: window is not defined` teardown message appeared once in one test run (all tests still passed) and did not reproduce in 3 further runs. Not investigated further.

- Driver vehicle details are sample data (no vehicle or compliance service). Document expiry is relative to "now" (days left), not real dates; nothing can be edited, uploaded or verified, and there is no vehicle photo, make/model, or battery/range info. Not compared with any Figma frame.

- Safety centre: no live trip sharing, no automatic alerts to contacts, no in-app SOS that notifies anyone, and no location sharing; these need a backend and a messaging/dispatch provider. Emergency numbers (999, 112) were entered from general knowledge and should be confirmed by the team before release; no other helplines (e.g. GBV, roadside) are listed. Contacts sync with the account when a server is connected (see the sync notes below). Not compared with any Figma frame.

- Cancel ride: needs a real ride/dispatch backend. Until then an arriving (sample) ride cannot be cancelled and says so. No cancellation fee logic or display, no reason storage, no driver notification, no refund handling. The cancel screen shows "Destination" when none was entered (inherited from the booking summary). Not compared with any Figma frame.

- Payment methods: preferences are device-local and unverified; no card linking, tokenisation, removal of provider-held methods, or sync across devices (all need a payment provider/backend). The ride payment screen still lists "Debit / credit card" as selectable (inherited from the Figma board) even though cards are unavailable; selecting it cannot complete a real payment. Not compared with any Figma frame.

- Promo codes need a promotions backend: redemption, validation, expiry, per-user limits and abuse protection must all be server-side (the client format check is only for typos). Nothing is applied to fares; there is no promo field on the ride/payment screens yet. Not compared with any Figma frame.

- Saved places and trusted contacts sync (local-first): the server keeps one versioned list per account and the app pushes edits after a short pause. Known limits: (1) the server copy is a plain SQLite file with no encryption at rest, and contacts are third parties' phone numbers, so decide on encryption and a privacy notice before real users; (2) conflicts are resolved by "the server's list wins" and the user is told, so an edit made on a stale device can be replaced by the newer list; (3) an edit made offline is kept in memory and local storage and retried, but if the app is closed before it uploads, the next start takes the server's list; (4) a legacy local list that the server rejects (for example two 'home' places) is retried every 15 seconds without a visible error; (5) payment preferences are NOT synced yet; (6) deleting an account does not exist yet, so synced lists cannot be erased by the user except by removing items.
- Account deletion/export: (1) deleted accounts leave an anonymous tombstone row and kept star ratings; whether that satisfies the privacy law you are bound by (Kenya Data Protection Act 2019) and your retention duties for payment/ride records needs legal review, and a privacy notice must describe it; (2) there is no grace period or undo; (3) the export is a JSON file, saved via a browser download that may not work inside the Capacitor native webview (needs a share/save plugin); (4) backups of the server database taken before a deletion would still contain the data, so backup retention must be defined; (5) deleting data held by third parties (payment provider, SMS provider) is not covered because none are connected yet.

## Deployment (prepared, untested)
- Docker image, compose stack, Caddy TLS and the CI workflow were written but never run (no Docker daemon available during development). The first build may need fixes.
- Single instance only: rate limits are in memory and the database is single-node SQLite. Not encrypted at rest. No monitoring, staging or CDN.
- Native apps cannot use the cookie session cross-origin; this needs a design decision before a native release.
- No favicon is shipped; browsers log a harmless 404 for /favicon.ico.
