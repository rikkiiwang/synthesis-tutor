import { describe, it, expect } from "vitest";
import { LESSON_STEPS } from "@lesson-script";
import { STEP_CONCEPT_TAGS, tagFor, CONCEPT_LABEL } from "@/lib/concepts";

describe("concept tag map", () => {
  it("covers every lesson step", () => {
    const missing = LESSON_STEPS.filter((s) => !(s.id in STEP_CONCEPT_TAGS));
    expect(missing.map((s) => s.id)).toEqual([]);
  });

  it("only uses tags that have a human label", () => {
    for (const tag of Object.values(STEP_CONCEPT_TAGS)) {
      expect(CONCEPT_LABEL[tag]).toBeTruthy();
    }
  });

  it("falls back gracefully on an unknown step id", () => {
    expect(tagFor("not-a-real-step")).toBe("whole_partitioning");
  });
});
