
## Onboarding slides 2-3
- Vitest: 92 passed (92), tsc clean. New tests cover the three-slide walk-through, Back, Get started and Skip.
- qa/onboarding.mjs: 30 captures, 0 overflow, 0 touch targets under 44px.

## Destructive button style
- Vitest: 92 passed (92), tsc clean. The delete-confirmation test now asserts the confirm button has the danger style and Cancel does not.
- Visual: dialog checked by eye in light and dark at 390px only (no Figma frame to compare against).

## Capacitor wrapper
- Vitest: 92 passed (92), tsc clean, `npm run build` and `cap sync` succeed for both platforms. No native compile or device run was possible (no Android SDK/Xcode available).
