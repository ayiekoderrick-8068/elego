import type { Role } from "../auth/service";

/** Timeline (ms) of the animated splash. Keep in sync with splash.css keyframe delays. */
export const SPLASH_TIMING = {
  outline: [0, 400],
  carIn: [400, 900],
  wordmark: [900, 1400],
  glow: [1400, 1900],
  tagline: [1900, 2400],
  total: 2400,
  crossfade: 300,
  reducedHold: 900,
  /** If session restore is slower than this after the animation, stop waiting and treat as signed out. */
  maxWait: 4000,
} as const;

export const ONBOARDED_KEY = "elego.onboarded";
export const hasSeenOnboarding = () => {
  try { return localStorage.getItem(ONBOARDED_KEY) === "1"; } catch { return false; }
};
export const markOnboarded = () => {
  try { localStorage.setItem(ONBOARDED_KEY, "1"); } catch { /* session only */ }
};

/** Where a cold launch lands: new user -> onboarding, signed out -> login, otherwise the role's home. */
export function launchDestination(role: Role | null, seenOnboarding: boolean): string {
  if (role === "driver") return "/driver";
  if (role === "passenger") return "/home";
  return seenOnboarding ? "/login" : "/onboarding";
}

/* The splash plays once per page load (cold launch) — never on in-app navigation. */
let played = false;
export const shouldPlaySplash = () => !played;
export const markSplashPlayed = () => { played = true; };
/** Test hook. */
export const resetSplashForTests = (value = false) => { played = value; };

export const prefersReducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
