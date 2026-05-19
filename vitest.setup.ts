import "@testing-library/jest-dom/vitest";
import { beforeEach } from "vitest";

// Clear localStorage between tests so the persistence layer never leaks
// hydrated state from a prior test into the LessonProvider's initializer.
beforeEach(() => {
  try {
    window.localStorage.clear();
  } catch {
    /* jsdom not available in this environment — ignore */
  }
});
