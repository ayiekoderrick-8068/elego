/** Light haptic tick where the Vibration API exists (Android Chrome / WebView). No-op elsewhere. */
export function tap(ms = 8) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
  } catch {
    /* unsupported */
  }
}
