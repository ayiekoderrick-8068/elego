# Elego — Liquid Mobility

Mobile-first ride-hailing app (passenger + driver + wallet), Vite + React + TypeScript.
Design source of truth: the Elego Figma file (see `docs/FIGMA_SCREEN_MAPPING.md`).

## Status
Foundation and the passenger booking flow (sample data). See `docs/IMPLEMENTATION_PROGRESS.md` for exactly what is built and `docs/KNOWN_ISSUES.md` for what is blocked.
There is **no backend, auth, maps or payments integration yet**; nothing in the UI simulates a successful sign-in or payment.

## Commands (Node 24)
```
npm install
npm run dev         # dev server
npm run typecheck
npm test
npm run build
```
Visual QA captures: `npm run build && npm run preview -- --port 4173`, then `CHROMIUM_PATH=<chrome> node qa/shots.mjs` (writes `qa/out/`, git-ignored).

## Layout
- `src/styles/tokens.css` — design tokens, light + dark themes
- `src/styles/ui.css` — glass material and component styles
- `src/ui/` — shared components; `src/theme/` — theme provider; `src/screens/` — screens
- `design/handoff/` — tokens and screen index from the design handoff

## Native shell (Capacitor)
The web app is wrapped for Android and iOS with Capacitor (`capacitor.config.ts`, `android/`, `ios/`). The built `dist/` is bundled into the app; there is no remote `server.url`, no cleartext traffic and no live-reload content.

- `npm run cap:sync` builds the web app and copies it into both native projects.
- `npm run cap:android` / `npm run cap:ios` sync, then open Android Studio / Xcode (iOS needs macOS + Xcode).
- Requirements: Android Studio with JDK 17+ and the Android SDK (Android); Xcode (iOS). Neither is installed in the dev environment, so **the native apps have not been compiled or run yet**.
- Launch colours (#FDF6E5 light / #092C20 dark) are set natively so the web splash is the only splash. Portrait only. Android backup is disabled.
- Placeholders to replace before any store submission: `appId` `com.elego.mobility`, the stock Capacitor app icons, signing keys (none created).
