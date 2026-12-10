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
