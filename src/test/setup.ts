import "@testing-library/jest-dom/vitest";

// jsdom has no matchMedia
if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

// Async queries (findBy*, waitFor) wait up to 1s by default, which is tight when the whole suite runs in parallel.
import { configure } from "@testing-library/react";
configure({ asyncUtilTimeout: 4000 });
