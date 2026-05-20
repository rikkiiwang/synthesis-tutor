import { describe, it, expect } from "vitest";
import { CHECK_CONFIG } from "@lesson-script";
import {
  DEMO_MASTERY_POLICY,
  PRODUCTION_MASTERY_POLICY,
  applyMasteryPolicy,
} from "@/lib/mastery";
import { LessonEngine } from "@/lib/lesson-engine/engine";

describe("MasteryPolicy", () => {
  it("demo policy keeps the script's 4-of-5 bar", () => {
    const out = applyMasteryPolicy(DEMO_MASTERY_POLICY, CHECK_CONFIG);
    expect(out.requiredCorrect).toBe(4);
  });

  it("production policy raises the bar by accuracy ratio", () => {
    const out = applyMasteryPolicy(PRODUCTION_MASTERY_POLICY, CHECK_CONFIG);
    // ceil(5 * 0.9) = 5
    expect(out.requiredCorrect).toBe(5);
  });

  it("a custom strict policy can demand all questions correct", () => {
    const out = applyMasteryPolicy(
      { requiredAccuracy: 1, immediateRemediation: true },
      CHECK_CONFIG,
    );
    expect(out.requiredCorrect).toBe(CHECK_CONFIG.totalQuestions);
  });

  it("LessonEngine accepts a policy and exposes it", () => {
    const e = new LessonEngine(undefined, PRODUCTION_MASTERY_POLICY);
    expect(e.getMasteryPolicy().requiredAccuracy).toBe(0.9);
  });

  it("LessonEngine defaults to the demo policy when none is supplied", () => {
    const e = new LessonEngine();
    expect(e.getMasteryPolicy()).toEqual(DEMO_MASTERY_POLICY);
  });
});
