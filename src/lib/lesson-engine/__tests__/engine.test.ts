import { describe, it, expect } from "vitest";
import { LessonEngine } from "@/lib/lesson-engine/engine";

describe("LessonEngine — start & advance", () => {
  it("starts at the first script step (hook_story)", () => {
    const engine = new LessonEngine();
    expect(engine.getState().currentStepId).toBe("hook_story");
    expect(engine.getState().complete).toBe(false);
  });

  it("advances an advanceRegardless step on any answer", () => {
    const engine = new LessonEngine();
    engine.submitAnswer({ kind: "choice", optionId: "mia" });
    expect(engine.getState().currentStepId).toBe("hook_setup");
  });

  it("advances a single-option continuation choice step", () => {
    // hook_setup is a choice step with one ungraded "ready" option.
    const engine = new LessonEngine("hook_setup");
    engine.submitAnswer({ kind: "choice", optionId: "ready" });
    expect(engine.getState().currentStepId).toBe("explore_free_play");
  });
});

describe("LessonEngine — graded transitions", () => {
  it("stays on the step when a wrong answer's onIncorrect is feedback text", () => {
    // formal_q4: numeric, expects 5, onIncorrect is feedback prose.
    const engine = new LessonEngine("formal_q4");
    const result = engine.submitAnswer({ kind: "numeric", value: 4 });
    expect(result?.correct).toBe(false);
    expect(engine.getState().currentStepId).toBe("formal_q4");
    expect(engine.getState().feedback).toBeTruthy();
  });

  it("advances on a correct numeric answer", () => {
    const engine = new LessonEngine("formal_q4");
    engine.submitAnswer({ kind: "numeric", value: 5 });
    expect(engine.getState().currentStepId).toBe("formal_q5");
  });

  it("branches to a step id when onIncorrect is a real step id", () => {
    // explore_noticing_question: choice, onIncorrect = "explore_notice_halves".
    const engine = new LessonEngine("explore_noticing_question");
    engine.submitAnswer({ kind: "choice", optionId: "trick" });
    expect(engine.getState().currentStepId).toBe("explore_notice_halves");
  });
});

describe("LessonEngine — workspace contract", () => {
  it("gates workspace_then_confirm until the workspace is satisfied", () => {
    // formal_q1 is workspace_then_confirm.
    const engine = new LessonEngine("formal_q1");
    expect(engine.submitAnswer({ kind: "choice", optionId: "match" })).toBeNull();
    expect(engine.getState().currentStepId).toBe("formal_q1");

    engine.setWorkspaceSatisfied(true);
    const result = engine.submitAnswer({ kind: "choice", optionId: "match" });
    expect(result?.correct).toBe(true);
    expect(engine.getState().currentStepId).toBe("formal_q2");
  });

  it("advances a workspace_only step only once satisfied", () => {
    // explore_free_play is workspace_only.
    const engine = new LessonEngine("explore_free_play");
    expect(engine.confirmWorkspaceStep()).toBe(false);
    expect(engine.getState().currentStepId).toBe("explore_free_play");

    engine.setWorkspaceSatisfied(true);
    expect(engine.confirmWorkspaceStep()).toBe(true);
    expect(engine.getState().currentStepId).toBe("explore_notice_halves");
  });

  it("exposes enabledActions for the current step", () => {
    const engine = new LessonEngine("explore_free_play");
    expect(engine.enabledActions).toContain("split");
  });

  it("scores a one-shot check workspace step and advances regardless", () => {
    // check_q4 is workspace_only; both transitions point to check_q5.
    const failed = new LessonEngine("check_q4");
    const r1 = failed.submitCheckWorkspace();
    expect(r1?.correct).toBe(false);
    expect(failed.getState().currentStepId).toBe("check_q5");

    const passed = new LessonEngine("check_q4");
    passed.setWorkspaceSatisfied(true);
    const r2 = passed.submitCheckWorkspace();
    expect(r2?.correct).toBe(true);
    expect(passed.getState().currentStepId).toBe("check_q5");
  });

  it("submitCheckWorkspace is a guarded no-op on a non-check workspace step", () => {
    // explore_free_play is workspace_only but not in the check stage.
    const engine = new LessonEngine("explore_free_play");
    expect(engine.submitCheckWorkspace()).toBeNull();
    expect(engine.getState().currentStepId).toBe("explore_free_play");
  });

  it("confirmWorkspaceStep refuses a check-stage workspace step", () => {
    // check_q4 is one-shot; it must go through submitCheckWorkspace only.
    const engine = new LessonEngine("check_q4");
    engine.setWorkspaceSatisfied(true);
    expect(engine.confirmWorkspaceStep()).toBe(false);
    expect(engine.getState().currentStepId).toBe("check_q4");
  });

  it("surfaces authored guidance when a workspace_only confirm fails", () => {
    // explore_notice_halves has onIncorrect feedback prose.
    const engine = new LessonEngine("explore_notice_halves");
    expect(engine.confirmWorkspaceStep()).toBe(false);
    expect(engine.getState().feedback).toBeTruthy();
  });

  it("rejects an option id that is not on the current step", () => {
    const engine = new LessonEngine("explore_noticing_question");
    expect(
      engine.submitAnswer({ kind: "choice", optionId: "not_an_option" }),
    ).toBeNull();
    expect(engine.getState().currentStepId).toBe("explore_noticing_question");
  });
});

describe("LessonEngine — answer-kind validation", () => {
  it("rejects an answer whose kind does not match the step", () => {
    // formal_q4 is numeric_input; a stray choice answer must not advance it.
    const engine = new LessonEngine("formal_q4");
    expect(engine.submitAnswer({ kind: "choice", optionId: "anything" })).toBeNull();
    expect(engine.getState().currentStepId).toBe("formal_q4");
  });
});

describe("LessonEngine — terminal", () => {
  it("is complete at the celebration step", () => {
    const engine = new LessonEngine("celebration");
    expect(engine.getState().complete).toBe(true);
  });
});
