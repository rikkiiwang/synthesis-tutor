import { describe, it, expect } from "vitest";
import { cannedReply, CHIP_IDS } from "@/lib/ai-helper/canned";

describe("cannedReply", () => {
  it("returns a non-empty reply for every chip and stage", () => {
    const stages = [
      "hook",
      "exploration",
      "formal",
      "break",
      "check",
      "celebration",
    ] as const;
    for (const stage of stages) {
      for (const chip of CHIP_IDS) {
        expect(cannedReply(chip, stage).length).toBeGreaterThan(0);
      }
    }
  });

  it("never contains digits or '/' in check-stage replies (no leaking answers)", () => {
    for (const chip of CHIP_IDS) {
      const text = cannedReply(chip, "check");
      expect(text).not.toMatch(/[0-9]/);
      expect(text).not.toContain("/");
    }
  });

  it("uses different text for check vs other stages", () => {
    for (const chip of CHIP_IDS) {
      expect(cannedReply(chip, "check")).not.toBe(
        cannedReply(chip, "formal"),
      );
    }
  });
});
