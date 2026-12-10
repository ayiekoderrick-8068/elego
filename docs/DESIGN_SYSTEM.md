# Design system

Tokens live in `src/styles/tokens.css`. Values from `design/handoff/design-tokens.json` are exact; anything marked `PROVISIONAL` in the CSS is a placeholder pending Figma node-level values (notably most dark-theme surfaces/text, danger red, hero-card gradient).

- **Colours:** signature #06C755, emerald #008A43, forest #092C20, mint #E7F5EB, paper #F5F8F5, ink #102C23, muted #60736A, border #DFE8E0.
- **Type:** Inter (self-hosted via `@fontsource-variable/inter`). Per-style sizes/line-heights are approximations until read from Figma.
- **Glass:** `.glass` = fill (light #FFF @ .73, dark #184D38 @ .78), `backdrop-filter: blur(24px) saturate(1.4)`, 1.2px stroke, shadow `0 8 24 #143C2B @ .13`, top sheen. Fallbacks to opaque fill when `prefers-reduced-transparency`, no backdrop-filter support, or `data-glass="solid"` on `<html>` (hook for a low-end-device switch).
- **Theme:** `data-theme` on `<html>`; system detection, manual override, persisted in `localStorage` (`elego.theme`), applied pre-paint in `index.html`.
- **Components** (`src/ui/components.tsx`): Button, Field (password visibility), Header, GlassCard, BottomSheet, Dock (animated indicator), Chip, Skeleton, EmptyState, ErrorState, ThemeControl; Toast (`Toast.tsx`); haptics via Vibration API.
- **Not built yet:** map controls, ride request card, wallet card, transaction row, notification card, confirmation dialog.
