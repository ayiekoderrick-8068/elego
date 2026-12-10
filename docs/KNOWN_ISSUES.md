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
