# Implementation progress

## 2026-12-10 — Foundation
Scaffold; tokens + light/dark themes; glass material with fallbacks; core components; dock; toast; theme control; Welcome, Login, Account.

## 2026-12-10 — Passenger flow (screens 3, 4, 5, 19-25)
Built from the Figma master-board crops: Home, Destination search, Confirm pickup, Choose ride, Select payment, Schedule, Finding driver, Live tracking, Trip complete, Rate ride; booking state (`src/booking`); map/ride/summary components (`src/ui/ride.tsx`); static map artwork rendered from the supplied PDF at 2x.

Data is **sample data** in `src/demo/sample.ts` (places, rides, fares, driver, routes) because no backend, map or routing provider is connected. Finding driver ends in an explicit "no drivers connected" state. Schedule and Review submit show "not connected" messages. Nothing simulates a successful booking, payment or sign-in.

Not done: real maps/routing, dispatch, fares, dark-theme comparison, Figma SVG icons, exact Figma text/spacing values (MCP not authorised), driver/wallet/account screens.

## 2026-12-10 — Driver experience (screens 6, 26-29)
Dashboard (online switch), Ride request, Pickup, Active ride, Earnings; driver dock (Wallet tab = earnings); `RequireRole` UI gate; Switch and HeroCard components; longest-prefix dock matching. Also fixed the dock offset on all screens.
Sample data only. Accept/Decline/Complete do not call any backend; Complete shows a "not recorded" notice. Withdraw and Payout history are not built (wallet phase).

## 2026-12-10 — Wallet & payments (Figma 08, 09, 31-34)
Wallet home, Deposit, Withdrawal, Payment confirmation, Payment success, Payment history. `src/payments/service.ts` defines the provider boundary (`PaymentService`); the default implementation returns "unavailable", so Confirm shows "No money was moved" and **never** navigates to Success. Success renders only for a provider-confirmed payment. Input validation: amount (1..150,000 deposit; <= balance withdrawal), Safaricom number format.
Sample data: balance, transactions, "KES 0" fee. Driver "Withdraw earnings" now opens `/wallet/withdraw`.
Not done: real M-Pesa (Daraja STK push), bank, card integrations; webhooks; server-side validation; receipts (screen 31 in spec numbering); bank-transfer/card detail flows.

## 2026-12-10 — Authentication (Figma 01, 02, 12, 13, 15, 16, 17, 18)
Splash, onboarding (slide 1), welcome (rebuilt to match Figma: map hero + glass card), login (rebuilt: pills, "or" + Google), registration, OTP (6 boxes, paste, resend timer), forgot password, reset password. `src/auth/service.ts` is the backend boundary; default reports "unavailable", so no screen signs anyone in or sends/accepts a code on its own. Role comes only from the service result. Client validation: email/Safaricom phone, password ≥ 8, confirm match, terms. `src/lib/validate.ts` shared with payments.
Not done: real auth/session/OTP/reset backend, rate limiting, 2FA, biometrics, Google sign-in, onboarding slides 2-3, Figma scooter SVG.

- [x] Animated splash (light/dark, reduced motion, cold-launch routing, crossfade, launch background) — see CHANGELOG.
