import { describe, it, expect } from "vitest";
import { CheckMachine } from "@/lib/lesson-engine/check-machine";

const CHECK_IDS = ["check_q1", "check_q2", "check_q3", "check_q4", "check_q5"];

/** Record results for all five checks from a correctness array. */
function recordAll(machine: CheckMachine, correctness: boolean[]): void {
  CHECK_IDS.forEach((id, i) => machine.recordResult(id, correctness[i]));
}

describe("CheckMachine — pass on first try", () => {
  it("finishes at celebration with 4/5 correct", () => {
    const m = new CheckMachine();
    recordAll(m, [true, true, true, true, false]);
    expect(m.score).toBe(4);
    expect(m.resolveStage()).toEqual({ kind: "finish", outcome: "celebration" });
    expect(m.passed).toBe(true);
  });

  it("finishes at celebration with 5/5 correct", () => {
    const m = new CheckMachine();
    recordAll(m, [true, true, true, true, true]);
    expect(m.score).toBe(5);
    expect(m.resolveStage()).toEqual({ kind: "finish", outcome: "celebration" });
    expect(m.passed).toBe(true);
  });
});

describe("CheckMachine — retake on fail", () => {
  it("returns retake-check below the 4/5 bar and clears the score", () => {
    const m = new CheckMachine();
    recordAll(m, [true, true, false, true, false]);
    expect(m.score).toBe(3);
    expect(m.resolveStage()).toEqual({ kind: "retake-check" });
    // Score wiped so the next run starts fresh; phase stays active.
    expect(m.score).toBe(0);
    expect(m.passed).toBe(false);
    expect(m.finalOutcome).toBeNull();
  });

  it("accepts a fresh run after a retake and resolves to celebration", () => {
    const m = new CheckMachine();
    recordAll(m, [false, false, false, false, false]);
    expect(m.resolveStage()).toEqual({ kind: "retake-check" });
    // Retake: the student gets 4/5 this time.
    recordAll(m, [true, true, true, true, false]);
    expect(m.resolveStage()).toEqual({ kind: "finish", outcome: "celebration" });
    expect(m.passed).toBe(true);
  });

  it("allows unlimited retakes — fail again still routes to retake-check", () => {
    const m = new CheckMachine();
    recordAll(m, [false, false, false, false, false]);
    expect(m.resolveStage()).toEqual({ kind: "retake-check" });
    recordAll(m, [true, false, false, false, false]);
    expect(m.resolveStage()).toEqual({ kind: "retake-check" });
    recordAll(m, [true, true, false, false, false]);
    expect(m.resolveStage()).toEqual({ kind: "retake-check" });
    expect(m.passed).toBe(false);
  });
});

describe("CheckMachine — input validation", () => {
  it("ignores results for ids outside the check chapter", () => {
    const m = new CheckMachine();
    ["formal_q1", "hook_story", "not_a_step", "celebration"].forEach((id) =>
      m.recordResult(id, true),
    );
    expect(m.score).toBe(0);
    expect(m.resolveStage().kind).toBe("retake-check");
  });
});

describe("CheckMachine — settled outcome stability", () => {
  it("keeps a settled celebration stable across later resolveStage calls", () => {
    const m = new CheckMachine();
    recordAll(m, [true, true, true, true, true]);
    expect(m.resolveStage()).toEqual({ kind: "finish", outcome: "celebration" });
    // A stale/late answer must not flip a settled outcome or move the score.
    m.recordResult("check_q1", false);
    m.recordResult("check_q2", false);
    expect(m.resolveStage()).toEqual({ kind: "finish", outcome: "celebration" });
    expect(m.passed).toBe(true);
    expect(m.score).toBe(5);
  });
});
