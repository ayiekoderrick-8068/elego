
## Onboarding slides 2-3
- Vitest: 92 passed (92), tsc clean. New tests cover the three-slide walk-through, Back, Get started and Skip.
- qa/onboarding.mjs: 30 captures, 0 overflow, 0 touch targets under 44px.

## Destructive button style
- Vitest: 92 passed (92), tsc clean. The delete-confirmation test now asserts the confirm button has the danger style and Cancel does not.
- Visual: dialog checked by eye in light and dark at 390px only (no Figma frame to compare against).

## Capacitor wrapper
- Vitest: 92 passed (92), tsc clean, `npm run build` and `cap sync` succeed for both platforms. No native compile or device run was possible (no Android SDK/Xcode available).

## Driver payout detail
- Vitest: 98 passed (98), tsc clean. New tests cover opening a detail from the list, passenger denial, pending (no completed claim, current step), failed (reason, support link, withdraw), copy reference, and not-found.
- qa/shots.mjs on the list plus three detail states: 48 captures, no overflow, no touch targets under 44px. Light pending and dark failed checked by eye at 390px.

## Driver earnings detail
- Vitest: 104 passed (104), tsc clean. New tests: breakdown links, day figures and best-day note, passenger denial, previous/next navigation and edges, not-found, and chart/total consistency.
- qa/shots.mjs on the list plus Thu/Mon/Sun/unknown day: 60 captures, no overflow, no touch targets under 44px. Thursday (light) and the list (dark) checked by eye at 390px.

## Driver trip history
- Vitest: 111 passed (111), tsc clean. New tests: passenger denial, list and today's total, status/period filters, empty state and clear, invalid URL values, driver Activity tab and /activity redirect, passenger Activity unchanged.
- qa/shots.mjs on three filter states: 24 captures after the final copy change, no overflow, no touch targets under 44px. Light and dark checked by eye at 390px.

## Driver trip detail
- Vitest: 115 passed (115), tsc clean. New tests: list-to-detail navigation with figures, cancelled detail (no earnings/distance/time), passenger denial, not-found, id well-formedness. Existing trip-history tests updated from group rows to link rows.
- qa/shots.mjs on the list and three detail states: 48 captures, no overflow, no touch targets under 44px. Completed (light) and cancelled (dark) checked by eye at 390px.

## Driver ratings and reviews
- Vitest: 120 passed (120), tsc clean (3 repeat runs all 120/120). New tests: passenger denial, derived average/count/distribution, review list and filters including no-comment reviews, invalid URL value, account entry for drivers only.
- qa/shots.mjs on ratings (default and filtered) and account: 36 captures, no overflow, no touch targets under 44px. Light and dark checked by eye at 390px.

## Driver vehicle details
- Vitest: 133 passed (133), tsc clean. New tests: passenger denial, vehicle and document states, expiry boundaries (-1, 0, 30, 31), no edit controls, account entry for drivers only, plate consistency, and dock highlighting for seven driver routes.
- qa/shots.mjs on vehicle and account: 24 captures, no overflow, no touch targets under 44px. Light and dark checked by eye at 390px.

## Safety centre
- Vitest: 144 passed (144), tsc clean. New tests: emergency tel links, unavailable/not-notified wording, phone normalisation, add/persist/call, validation and duplicates, remove confirmation (danger style, cancel keeps), 5-contact limit, hostile/corrupt storage, sign-out clearing, Account and ride-screen entry points, driver dock.
- qa/shots.mjs on safety, account, live ride: 36 captures, no overflow, no touch targets under 44px. qa/safety.mjs captured empty, populated and form-error states in light and dark; populated (dark) and form errors (light) checked by eye at 390px. Dialing was not exercised on a real device.

## Cancel-ride flow
- Vitest: 154 passed (154), tsc clean. New tests (10): entry points from searching and live-ride screens, optional single-select reasons, stage-specific reasons, no-service search path (local clear + "nothing was sent"), no-service arriving path (NOT cancelled), connected-service success with stage/reason passed through, failed and throwing service, Keep my ride and invalid stage fallback, danger styling.
- qa/shots.mjs on cancel (both stages), live ride and finding driver: 48 captures, no overflow, no touch targets under 44px. qa/cancel.mjs captured form, error and done states in light and dark; error (light) and done (dark) checked by eye at 390px.

## Payment methods management
- Vitest: 165 passed (165), tsc clean. New tests (11): entry points and driver exclusion, set/clear default, stored default seeds bookings, card unavailable with no card fields, number save/normalise, invalid and duplicate numbers, remove confirmation (danger), 3-number limit, hostile storage, deposit pre-fill, sign-out clearing.
- qa/shots.mjs on payment-methods, ride payment and account: 36 captures, no overflow, no touch targets under 44px. Light theme checked by eye at 390px; dark not individually inspected.

## Promo codes
- Vitest: 172 passed (172), tsc clean. New tests (7): format validation, entry points and driver exclusion, empty-code error, no-service path never shows a discount, connected-service success (normalised code, field cleared), invalid/throwing service, code not persisted.
- qa/shots.mjs on promo, payment-methods and account: 36 captures, no overflow, no touch targets under 44px. Not individually inspected by eye.
