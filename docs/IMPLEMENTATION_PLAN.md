# Implementation plan

Context: no prior Elego codebase existed (verified across Windows and WSL on 2026-12-10). This is a fresh build in `~/elego`; the "preserve existing functionality" requirement therefore has nothing to preserve yet.

Stack: Vite 7, React 19, TypeScript, react-router 7, Vitest. Capacitor is the intended path to Android/iOS (not yet added).

| Phase | Scope | State |
|---|---|---|
| 1 Audit | Repo search, handoff review | Done (no existing app found) |
| 2 Foundation | Tokens, Inter, themes, glass, core components, dock | Started — see progress doc |
| 3 Auth | Welcome, login, register, OTP, forgot/reset, splash, onboarding | Welcome + login only |
| 4 Passenger | Screens 9-18 | Not started (needs Figma + map provider decision) |
| 5 Driver | Screens 19-23 | Not started |
| 6 Wallet | Screens 24-29 | Not started (needs payment provider + backend) |
| 7 Account/comms | Screens 30-38 | Account (theme control) only |
| 8 QA | Visual comparison against Figma, a11y, perf | Blocked on Figma access |

Open decisions: backend/API, map + routing provider, M-Pesa/bank/card providers, OTP provider.
