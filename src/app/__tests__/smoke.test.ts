import { describe, it, expect } from "vitest";

/**
 * Smoke test — confirms the Vitest harness is wired up and the unit suite is
 * non-empty and green. Real tests live alongside the components they cover.
 */
describe("test harness smoke test", () => {
  it("runs and evaluates a basic expectation", () => {
    expect(1 + 1).toBe(2);
  });
});
