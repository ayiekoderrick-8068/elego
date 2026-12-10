# Known issues / blockers

1. **Figma access:** `figma` MCP (https://mcp.figma.com/mcp) is configured in the user config but needs OAuth (`/mcp` in an interactive session). Until then: no exact typography/spacing/shadow values, no 2x/3x frame exports, no SVG icon/illustration extraction, no dark-frame reference. The inline icon set is a stand-in.
2. **No backend:** no API, auth, OTP, payments, maps or routing exist. Login validates input and then reports the service is not connected.
3. **PROVISIONAL tokens:** dark-theme surfaces/text/border, danger colour, hero gradient (see `tokens.css`).
4. **Welcome hero** (map + scooter art) not rendered; artwork must come from Figma exports.
5. **Not built:** 35 of 38 screens, Capacitor wrapper, biometrics, visual-regression tests.
6. GitHub: no remote configured yet (by request).
