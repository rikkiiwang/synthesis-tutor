import { describe, it, expect } from "vitest";
import type { LessonStep, LessonChapter } from "@lesson-script";
import {
  getStep,
  getChapter,
  getChapterSteps,
  isStepId,
  classifyTransition,
  validateScript,
} from "@/lib/lesson-engine/script-index";

describe("script-index — lookups", () => {
  it("getStep returns known steps and undefined for unknown ids", () => {
    expect(getStep("hook_story")?.id).toBe("hook_story");
    expect(getStep("celebration")?.id).toBe("celebration");
    expect(getStep("no_such_step")).toBeUndefined();
  });

  it("getChapter returns a known chapter", () => {
    expect(getChapter("hook")?.id).toBe("hook");
    expect(getChapter("check")?.firstStepId).toBe("check_q1");
  });

  it("getChapterSteps returns the steps of a stage in order", () => {
    const hookSteps = getChapterSteps("hook");
    expect(hookSteps.map((s) => s.id)).toEqual(["hook_story", "hook_setup"]);
    expect(getChapterSteps("check").length).toBe(5);
  });

  it("isStepId distinguishes real ids from prose", () => {
    expect(isStepId("formal_q1")).toBe(true);
    expect(isStepId("Almost! Try again.")).toBe(false);
  });
});

describe("script-index — classifyTransition", () => {
  it("classifies a real step id as a branch target", () => {
    expect(classifyTransition("hook_setup")).toBe("step");
  });

  it("classifies inline feedback prose as feedback", () => {
    expect(
      classifyTransition(
        "Almost! Check that your blocks add up to exactly half of the whole bar. Try again.",
      ),
    ).toBe("feedback");
  });
});

describe("script-index — validateScript", () => {
  it("passes for the real lesson script", () => {
    const result = validateScript();
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("reports a bad onCorrect target", () => {
    const brokenSteps = [
      {
        id: "a",
        stage: "hook",
        prompt: "p",
        interaction: { kind: "none" },
        enabledActions: [],
        workspaceLocked: true,
        onCorrect: "does_not_exist",
      },
    ] as unknown as LessonStep[];
    const result = validateScript(brokenSteps, []);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("does_not_exist"))).toBe(true);
  });

  it("reports a missing chapter firstStepId", () => {
    const steps = [
      {
        id: "a",
        stage: "hook",
        prompt: "p",
        interaction: { kind: "none" },
        enabledActions: [],
        workspaceLocked: true,
        onCorrect: "a",
      },
    ] as unknown as LessonStep[];
    const chapters = [
      {
        id: "hook",
        title: "Hook",
        description: "d",
        firstStepId: "missing_step",
        adminVisible: true,
      },
    ] as unknown as LessonChapter[];
    const result = validateScript(steps, chapters);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("missing_step"))).toBe(true);
  });
});
