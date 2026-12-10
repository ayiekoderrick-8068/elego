import { useId } from "react";
import { LOGO_PATH, LOGO_VIEWBOX } from "./logoPath";

/** Static, reusable Elego logo (vector). Colour follows `currentColor`. */
export function ElegoLogo({ className, title = "Elego" }: { className?: string; title?: string }) {
  return (
    <svg className={className} viewBox={LOGO_VIEWBOX} role="img" aria-label={title} fill="currentColor">
      <path d={LOGO_PATH} fillRule="evenodd" />
    </svg>
  );
}

/**
 * Animated logo: layers are split by clip regions of the SAME traced path (car vs wordmark), so the
 * artwork is never redrawn. Animation is CSS (see splash.css); only transform/opacity are animated
 * apart from the 400ms outline draw.
 */
export function AnimatedLogo() {
  const uid = useId().replace(/:/g, "");
  const id = (s: string) => `${s}-${uid}`;
  return (
    <svg className="sp-logo" viewBox={LOGO_VIEWBOX} aria-hidden="true" focusable="false">
      <defs>
        <path id={id("lp")} d={LOGO_PATH} fillRule="evenodd" />
        {/* car = right of the "l", above the wordmark line (notched around the g); wordmark = the rest */}
        <clipPath id={id("car")}><path d="M360 340H840V562H640V527H506V562H360Z" /></clipPath>
        <clipPath id={id("word")}><path d="M170 340H360V562H506V527H640V562H840V780H170Z" /></clipPath>
        <clipPath id={id("bolt")}><rect x="572" y="436" width="82" height="76" /></clipPath>
        <clipPath id={id("whole")}><use href={`#${id("lp")}`} clipRule="evenodd" /></clipPath>
        <linearGradient id={id("trail")} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--sp-glow)" stopOpacity="0" />
          <stop offset="0.45" stopColor="var(--sp-glow)" stopOpacity="1" />
          <stop offset="1" stopColor="var(--sp-glow)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("sheen")} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* emerald glow halo (static blur, animated opacity) */}
      <g className="sp-halo"><use href={`#${id("lp")}`} fill="var(--sp-glow)" /></g>

      {/* stage 3-4: energy trail */}
      <g className="sp-trail">
        <path className="sp-trail__glow" d="M236 738 Q505 786 786 728" stroke={`url(#${id("trail")})`} />
        <path className="sp-trail__line" d="M236 738 Q505 786 786 728" stroke={`url(#${id("trail")})`} />
      </g>

      {/* stage 3: wordmark */}
      <g className="sp-word" clipPath={`url(#${id("word")})`}>
        <use href={`#${id("lp")}`} fill="var(--sp-ink)" />
      </g>

      {/* stage 1-2: car */}
      <g className="sp-car">
        <g clipPath={`url(#${id("car")})`}>
          <use className="sp-car__outline" href={`#${id("lp")}`} fill="none" stroke="var(--sp-ink)" strokeWidth="3" pathLength={1} />
          <use className="sp-car__fill" href={`#${id("lp")}`} fill="var(--sp-ink)" />
          <g clipPath={`url(#${id("bolt")})`}>
            <use className="sp-bolt" href={`#${id("lp")}`} fill="var(--sp-bolt)" />
          </g>
        </g>
      </g>

      {/* stage 4: glass reflection, clipped to the logo shape */}
      <g clipPath={`url(#${id("whole")})`}>
        <rect className="sp-sheen" x="150" y="350" width="110" height="420" fill={`url(#${id("sheen")})`} />
      </g>
    </svg>
  );
}
