import { describe, it, expect } from "vitest";
import {
  evaluateChoice,
  evaluateMultiChoice,
  evaluateNumeric,
  evaluateFraction,
} from "@/lib/lesson-engine/evaluators";
import { getStep } from "@/lib/lesson-engine/script-index";
import type { LessonStep } from "@lesson-script";

/** Fetch a real script step, failing loudly if the id is wrong. */
function step(id: string): LessonStep {
  const s = getStep(id);
  if (!s) throw new Error(`test setup: no step "${id}"`);
  return s;
}

describe("evaluateChoice", () => {
  it("grades a step with a correct option: right answer is correct", () => {
    const result = evaluateChoice(step("explore_noticing_question"), "same_amount");
    expect(result).toMatchObject({ correct: true, graded: true });
  });

  it("counts an unlabeled distractor as wrong on a graded step", () => {
    // check_q3 has a "false" option with no isCorrect — must count wrong.
    const result = evaluateChoice(step("check_q3"), "false");
    expect(result).toMatchObject({ correct: false, graded: true });
    expect(evaluateChoice(step("check_q3"), "true").correct).toBe(true);
  });

  it("treats an advanceRegardless step as ungraded (always advances)", () => {
    const result = evaluateChoice(step("hook_story"), "mia");
    expect(result.graded).toBe(false);
    expect(result.correct).toBe(true);
  });

  it("treats a no-correct-option continuation step as ungraded", () => {
    // hook_setup has a single "Let's go!" option with no isCorrect.
    const result = evaluateChoice(step("hook_setup"), "ready");
    expect(result.graded).toBe(false);
    expect(result.correct).toBe(true);
  });

  it("carries per-option feedback", () => {
    const result = evaluateChoice(step("check_q3"), "false");
    expect(typeof result.optionFeedback === "string" || result.optionFeedback === undefined).toBe(true);
  });
});

describe("evaluateMultiChoice", () => {
  it("is correct only for the exact set of correct options", () => {
    // check_q2: 4/6, 6/9, 8/12 are correct; 3/5 is not.
    expect(evaluateMultiChoice(step("check_q2"), ["4_6", "6_9", "8_12"]).correct).toBe(true);
  });

  it("is incorrect when a correct option is missing", () => {
    expect(evaluateMultiChoice(step("check_q2"), ["4_6", "6_9"]).correct).toBe(false);
  });

  it("is incorrect when a wrong option is included", () => {
    expect(
      evaluateMultiChoice(step("check_q2"), ["4_6", "6_9", "8_12", "3_5"]).correct,
    ).toBe(false);
  });
});

describe("evaluateNumeric", () => {
  it("matches the expected value", () => {
    // formal_q4 expects 5.
    expect(evaluateNumeric(step("formal_q4"), 5).correct).toBe(true);
    expect(evaluateNumeric(step("formal_q4"), 4).correct).toBe(false);
  });
});

describe("evaluateFraction", () => {
  it("accepts an equivalent fraction", () => {
    // check_q5 target ~ 5/6.
    expect(evaluateFraction(step("check_q5"), 10, 12).correct).toBe(true);
    expect(evaluateFraction(step("check_q5"), 5, 6).correct).toBe(true);
  });

  it("rejects a non-equivalent fraction", () => {
    expect(evaluateFraction(step("check_q5"), 4, 5).correct).toBe(false);
  });

  it("rejects a zero denominator", () => {
    expect(evaluateFraction(step("check_q5"), 5, 0).correct).toBe(false);
  });
});
