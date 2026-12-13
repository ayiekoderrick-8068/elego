import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Native shell for the web app. The app is bundled into the binary (webDir) and served from the
 * device; there is deliberately NO `server.url` (no remote/live-reload content, no cleartext traffic).
 *
 * PROVISIONAL: appId and appName are placeholders. Replace with the real, store-registered
 * identifiers BEFORE the first store submission (changing appId later creates a different app).
 */
const config: CapacitorConfig = {
  appId: "com.elego.mobility",
  appName: "Elego",
  webDir: "dist",
  android: { allowMixedContent: false },
  ios: { contentInset: "never" },
  backgroundColor: "#FDF6E5", // matches the launch background so there is no flash before the web splash paints
};

export default config;
