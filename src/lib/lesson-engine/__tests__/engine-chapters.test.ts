import { describe, it, expect } from "vitest";
import { LessonEngine } from "@/lib/lesson-engine/engine";

describe("LessonEngine — chapter completion", () => {
  it("marks a chapter complete when advancing into the next chapter", () => {
    const engine = new LessonEngine(); // hook_story
    expect(engine.currentChapter).toBe("hook");
    expect(engine.completedChapters).toEqual([]);

    engine.submitAnswer({ kind: "choice", optionId: "mia" }); // -> hook_setup
    expect(engine.completedChapters).toEqual([]); // still in hook

    engine.submitAnswer({ kind: "choice", optionId: "ready" }); // -> exploration
    expect(engine.currentChapter).toBe("exploration");
    expect(engine.completedChapters).toContain("hook");
  });
});

describe("LessonEngine — student-mode locking", () => {
  it("allows the current chapter and locks future chapters", () => {
    const engine = new LessonEngine(); // hook
    expect(engine.canNavigateTo("hook", "student")).toBe(true);
    expect(engine.canNavigateTo("formal", "student")).toBe(false);
    expect(engine.canNavigateTo("celebration", "student")).toBe(false);
  });

  it("allows a completed chapter to be revisited", () => {
    const engine = new LessonEngine();
    engine.submitAnswer({ kind: "choice", optionId: "mia" });
    engine.submitAnswer({ kind: "choice", optionId: "ready" }); // hook done
    expect(engine.canNavigateTo("hook", "student")).toBe(true);
  });

  it("goToChapter into a locked chapter is a no-op in student mode", () => {
    const engine = new LessonEngine();
    expect(engine.goToChapter("check", "student")).toBe(false);
    expect(engine.currentChapter).toBe("hook");
  });

  it("keeps the in-progress chapter reachable after revisiting an earlier one", () => {
    const engine = new LessonEngine();
    engine.submitAnswer({ kind: "choice", optionId: "mia" });
    engine.submitAnswer({ kind: "choice", optionId: "ready" }); // in exploration
    expect(engine.currentChapter).toBe("exploration");

    expect(engine.goToChapter("hook", "student")).toBe(true); // revisit hook
    // The previously unlocked exploration chapter must stay navigable.
    expect(engine.canNavigateTo("exploration", "student")).toBe(true);
  });
});

describe("LessonEngine — admin-mode navigation", () => {
  it("jumps to any chapter's first step", () => {
    const engine = new LessonEngine();
    expect(engine.goToChapter("formal", "admin")).toBe(true);
    expect(engine.getState().currentStepId).toBe("formal_q1");
    expect(engine.currentChapter).toBe("formal");

    expect(engine.goToChapter("celebration", "admin")).toBe(true);
    expect(engine.getState().currentStepId).toBe("celebration");
  });

  it("resets the check machine on a jump into the check chapter", () => {
    const engine = new LessonEngine();
    // Simulate prior check activity.
    engine.getCheckMachine().recordResult("check_q1", true);
    engine.getCheckMachine().recordResult("check_q2", true);
    expect(engine.getCheckMachine().score).toBe(2);

    expect(engine.goToChapter("check", "admin")).toBe(true);
    expect(engine.getCheckMachine().score).toBe(0);
    expect(engine.getCheckMachine().currentPhase).toBe("active");
    expect(engine.getState().currentStepId).toBe("check_q1");
  });

  it("preserves the check machine when rerouting for a retake", () => {
    const engine = new LessonEngine();
    const machine = engine.getCheckMachine();
    // Drive the machine into a retake state.
    ["check_q1", "check_q2", "check_q3", "check_q4", "check_q5"].forEach((id) =>
      machine.recordResult(id, false),
    );
    expect(machine.resolveStage()).toEqual({ kind: "retake-check" });

    // The retake routing must keep the same machine, not reset it — the
    // scoring history (the cleared `answered` map and the active phase)
    // must carry across the goToChapter call.
    engine.goToChapter("check", "admin", { preserveCheckMachine: true });
    expect(engine.getCheckMachine()).toBe(machine);
    expect(engine.getCheckMachine().score).toBe(0);
  });
});
