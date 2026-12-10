import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { SplashScreen } from "./SplashScreen";
import { hasSeenOnboarding, launchDestination, markSplashPlayed, shouldPlaySplash } from "./launch";

/** Route element for "/" and "/splash": routes by auth state once the session check has finished. */
export function LaunchRedirect() {
  const { role, ready } = useAuth();
  if (!ready) return <div style={{ minHeight: "100dvh", background: "var(--sp-launch-bg, var(--bg))" }} />;
  return <Navigate to={launchDestination(role, hasSeenOnboarding())} replace />;
}

/** Plays the splash once per cold launch, over whatever route is showing. Never on later navigation. */
export function LaunchOverlay() {
  const { ready } = useAuth();
  const [show, setShow] = useState(shouldPlaySplash);
  useEffect(() => { if (show) markSplashPlayed(); }, [show]);
  const done = useCallback(() => {
    setShow(false);
    document.documentElement.dataset.launched = "1";
    const dark = document.documentElement.dataset.theme === "dark";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#092C20" : "#F5F8F5");
  }, []);
  if (!show) return null;
  return <SplashScreen ready={ready} onDone={done} />;
}
