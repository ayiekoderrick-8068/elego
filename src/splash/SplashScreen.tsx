import { useEffect, useState } from "react";
import { AnimatedLogo } from "./ElegoLogo";
import { SPLASH_TIMING, prefersReducedMotion } from "./launch";
import "./splash.css";

/**
 * Animated launch splash (overlay). Calls `onDone` once the animation has finished AND `ready` is true
 * (session restore complete) — or after SPLASH_TIMING.maxWait — then crossfades out. It renders above
 * the already-routed destination, so the crossfade never flashes or shifts layout.
 */
export function SplashScreen({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [reduced] = useState(prefersReducedMotion);
  const [elapsed, setElapsed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const minMs = reduced ? SPLASH_TIMING.reducedHold : SPLASH_TIMING.total;

  useEffect(() => {
    const t = setTimeout(() => setElapsed(true), minMs);
    return () => clearTimeout(t);
  }, [minMs]);

  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), SPLASH_TIMING.maxWait);
    return () => clearTimeout(t);
  }, []);

  const go = elapsed && (ready || timedOut);
  useEffect(() => {
    if (!go) return;
    setLeaving(true);
    const t = setTimeout(onDone, reduced ? 200 : SPLASH_TIMING.crossfade);
    return () => clearTimeout(t);
  }, [go, onDone, reduced]);

  return (
    <div className={`sp${reduced ? " sp--reduced" : ""}${leaving ? " sp--leaving" : ""}`} role="img" aria-label="Elego. Clean rides ahead." data-testid="splash">
      <div className="sp__stage"><AnimatedLogo /></div>
      <p className="sp__tag" aria-hidden="true">Clean Rides Ahead.</p>
    </div>
  );
}
