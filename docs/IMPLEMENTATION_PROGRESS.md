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
