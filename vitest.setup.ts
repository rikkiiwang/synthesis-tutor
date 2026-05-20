import "@testing-library/jest-dom/vitest";
import { beforeEach } from "vitest";

// JSDom doesn't implement HTMLMediaElement.play/pause/load — stub them
// so components that mount the tutor's `<audio>` element don't blow up
// the suite when they call .play()/.pause() in an effect.
if (typeof window !== "undefined" && window.HTMLMediaElement) {
  Object.defineProperty(window.HTMLMediaElement.prototype, "play", {
    configurable: true,
    value: () => Promise.resolve(),
  });
  Object.defineProperty(window.HTMLMediaElement.prototype, "pause", {
    configurable: true,
    value: () => {},
  });
  Object.defineProperty(window.HTMLMediaElement.prototype, "load", {
    configurable: true,
    value: () => {},
  });
}

// Clear localStorage between tests so the persistence layer never leaks
// hydrated state from a prior test into the LessonProvider's initializer.
beforeEach(() => {
  try {
    window.localStorage.clear();
  } catch {
    /* jsdom not available in this environment — ignore */
  }
});
