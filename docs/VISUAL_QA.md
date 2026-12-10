# Visual QA

Method (`npm run build`, `npm run preview -- --port 4173`, then `node qa/compare.mjs` with `CHROMIUM_PATH` set): renders each route at 390 x 844 (1x) with simulated 36px top / 34px bottom safe areas, and composes **Figma board crop | implementation | difference** into `qa/out/compare/` (git-ignored; regenerate).

**Caveats:** the reference is a ~1x crop of the overview board, not a 2x/3x Figma export; no layer values were read from Figma, so spacing was matched by measuring the crops. The mean-difference number is a rough guide only (text anti-aliasing and the map artwork inflate it). Passing it is not "pixel-perfect".

| Screen | Mean abs diff (0-255), start of work | Latest |
|---|---|---|
| 03 Passenger home | 14.8 | 11.1 |
| 19 Destination search | 28.3 | 13.7 |
| 20 Confirm pickup | 23.2 | 11.6 |
| 04 Choose ride | 14.8 | 12.1 |
| 22 Select payment | 28.9 | 10.2 |
| 21 Schedule ride | 28.0 | 10.2 |
| 23 Finding driver | 11.7 | 10.9 |
| 05 Live tracking | 18.7 | 13.9 |
| 24 Trip complete | 26.9 | 7.5 |
| 25 Rate ride | 27.0 | 12.6 |

Defects found by visual comparison and fixed: bottom sheet not overlapping the map; route drawn in % instead of Figma's fixed-px geometry; map artwork scale; summary-card row height (46 -> 48px); CTA position; driver-row text collision; default-blue link; 36px touch targets.

Known remaining differences: Figma's glass cards are slightly more translucent/greener than ours; icons are a stand-in set (not Figma SVGs); route/marker styling approximates; Home map crop differs; dark theme not compared (no dark frames available); status bar and home indicator are not drawn (device provides them).

## Driver screens (added)
| Screen | Mean abs diff (first / latest) |
|---|---|
| 06 Driver dashboard | 19.9 / 14.9 |
| 26 Driver request | 15.0 / 9.3 |
| 27 Driver pickup | 13.3 / 13.3 |
| 28 Driver active ride | 12.7 / 12.7 |
| 29 Driver earnings | 27.0 / 10.9 |

Found by comparison and fixed: the dock sat ~33px too high on every screen (Figma's dock bottom edge is 22px from the frame edge, overlapping the home-indicator area; the safe-area inset was being added on top). Also fixed: hero card spacing/gradient, title size, fare-card height, CTA position, switch touch target (32 -> 44px). Pickup/Active ride were not tuned after the first pass; their sheet text spacing is likely a few px off.

## Wallet & payments (added)
| Screen | Mean abs diff (first / latest) |
|---|---|
| 08 Wallet | 13.4 / 12.9 |
| 09 Deposit | 21.5 / 9.5 |
| 31 Withdraw | 23.1 / 13.9 |
| 32 Payment confirmation | 16.7 / 7.6 |
| 33 Payment success | 23.4 / 7.6 |
| 34 Payment history | 10.3 / 10.3 |

Found by comparison and fixed: wallet-card gradient (lighter top); wallet-home transaction sample/subtitles differ from the history list; deposit/withdraw CTA sits ~30px lower because content runs to the dock (tight dock padding); success/confirm vertical offsets and CTA gaps.
Deliberate deviations: filter/amount chips are 44px tall (Figma ~32px) to meet touch-target size; history's first row gets a phone icon (Figma omits it, apparently an error). Wallet and Withdraw were not tuned after the first pass (diff 13-14).

## Auth screens (added)
| Screen | Mean abs diff (first / latest) |
|---|---|
| 01 Welcome | 12.0 / 9.8 |
| 02 Login | 8.2 / 8.2 |
| 12 Create account | 10.7 / 10.7 |
| 13 Verify OTP | 14.2 / 10.4 |
| 15 Reset password | 25.4 / 7.4 |
| 16 Splash | 6.3 / 6.3 |
| 17 Onboarding | 16.3 / 11.4 |
| 18 Forgot password | 16.6 / 6.4 |

Found by comparison and fixed: field spacing on Reset/Forgot (≈9-18px tight), onboarding title/dots/CTA offsets, OTP offsets, Welcome wordmark size and glass-card overlap (26px vs Figma 13px), footer position.
Notes: Verify-code button renders disabled (pale) until 6 digits are entered, so it differs from the static frame by design. Onboarding: only slide 1 exists; the scooter is a 1x crop with a baked-in light background (rounded plate in dark mode) — replace with the Figma SVG. Terms checkbox is 20px but its 44px label row is the tap target. Login/Register/Splash were not tuned further.

## Splash
Frame sheets reviewed for both themes against the GIF's stage order (outline -> car -> wordmark/trail -> glow/sheen -> tagline). Matches in sequence; exact easing/pixel match not verified.
