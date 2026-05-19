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
});

describe("CheckMachine — remediation round", () => {
  it("routes failed questions to their remediation steps", () => {
    const m = new CheckMachine();
    // q3 and q5 wrong → score 3 → remediation.
    recordAll(m, [true, true, false, true, false]);
    const directive = m.resolveStage();
    expect(directive.kind).toBe("remediate-round");
    if (directive.kind !== "remediate-round") throw new Error("unreachable");
    expect(directive.items.map((i) => i.retakeCheckId)).toEqual([
      "check_q3",
      "check_q5",
    ]);
    // remediationMap: check_q3 -> formal_q3, check_q5 -> formal_q4.
    expect(directive.items[0].remediationStepId).toBe("formal_q3");
    expect(directive.items[1].remediationStepId).toBe("formal_q4");
  });

  it("reaches celebration when retakes pass", () => {
    const m = new CheckMachine();
    recordAll(m, [true, true, false, true, false]);
    m.resolveStage(); // -> remediation
    m.recordResult("check_q3", true);
    m.recordResult("check_q5", true);
    expect(m.resolveStage()).toEqual({ kind: "finish", outcome: "celebration" });
    expect(m.passed).toBe(true);
  });
});

describe("CheckMachine — input validation", () => {
  it("ignores results for ids outside the check chapter", () => {
    const m = new CheckMachine();
    ["formal_q1", "hook_story", "not_a_step", "celebration"].forEach((id) =>
      m.recordResult(id, true),
    );
    expect(m.score).toBe(0);
    expect(m.resolveStage().kind).toBe("remediate-round");
  });
});

describe("CheckMachine — formal loop and terminal failure", () => {
  it("loops to the formal chapter once when remediation does not pass", () => {
    const m = new CheckMachine();
    recordAll(m, [true, true, false, true, false]);
    m.resolveStage(); // -> remediation
    // Retakes still wrong.
    m.recordResult("check_q3", false);
    m.recordResult("check_q5", false);
    const directive = m.resolveStage();
    expect(directive).toEqual({
      kind: "formal-loop",
      formalFirstStepId: "formal_q1",
    });
    expect(m.isFormalLoopConsumed).toBe(true);
  });

  it("ends in checkFailed (not passed) when the formal loop still fails", () => {
    const m = new CheckMachine();
    recordAll(m, [true, false, false, false, false]);
    m.resolveStage(); // -> remediation
    ["check_q2", "check_q3", "check_q4", "check_q5"].forEach((id) =>
      m.recordResult(id, false),
    );
    m.resolveStage(); // -> formal-loop (answered cleared)
    // Formal-loop re-run of all five, still below the bar.
    recordAll(m, [true, true, false, false, false]);
    expect(m.resolveStage()).toEqual({
      kind: "finish",
      outcome: "checkFailed",
    });
    expect(m.passed).toBe(false);
    expect(m.finalOutcome).toBe("checkFailed");
  });

  it("keeps a settled outcome stable across later resolveStage calls", () => {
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

  it("reaches celebration if the formal-loop re-run passes", () => {
    const m = new CheckMachine();
    recordAll(m, [false, false, false, false, false]);
    m.resolveStage();
    CHECK_IDS.forEach((id) => m.recordResult(id, false));
    m.resolveStage(); // -> formal-loop
    recordAll(m, [true, true, true, true, false]);
    expect(m.resolveStage()).toEqual({ kind: "finish", outcome: "celebration" });
    expect(m.passed).toBe(true);
  });
});
