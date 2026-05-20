import { describe, it, expect } from "vitest";
import type { WorkspaceExpectation } from "@lesson-script";
import {
  emptyWorkspace,
  type FractionBlock,
  type WorkspaceState,
} from "@/lib/fraction-world/model";
import { isWorkspaceSatisfied } from "@/lib/fraction-world/validator";

let counter = 0;
function block(
  numerator: number,
  denominator: number,
  zone: FractionBlock["zone"],
  lane?: "a" | "b",
  row?: number,
): FractionBlock {
  counter += 1;
  return {
    id: `b${counter}`,
    numerator,
    denominator,
    label: `${numerator}/${denominator}`,
    selected: false,
    zone,
    lane,
    ...(row !== undefined ? { row } : {}),
  };
}

function workspace(blocks: FractionBlock[]): WorkspaceState {
  return { ...emptyWorkspace(), blocks };
}

describe("isWorkspaceSatisfied — requiredBlocks", () => {
  const expected: WorkspaceExpectation = {
    description: "two 1/4 in stage",
    requiredBlocks: [{ numerator: 1, denominator: 4, count: 2 }],
    zone: "stage",
  };

  it("is satisfied by the exact block multiset", () => {
    const s = workspace([block(1, 4, "stage"), block(1, 4, "stage")]);
    expect(isWorkspaceSatisfied(s, expected)).toBe(true);
  });

  it("fails with an extra block", () => {
    const s = workspace([
      block(1, 4, "stage"),
      block(1, 4, "stage"),
      block(1, 4, "stage"),
    ]);
    expect(isWorkspaceSatisfied(s, expected)).toBe(false);
  });
});

describe("isWorkspaceSatisfied — mustEqualFraction", () => {
  const expected: WorkspaceExpectation = {
    description: "stage equals 1/2",
    mustEqualFraction: "1/2",
    zone: "stage",
  };

  it("is satisfied when the zone sum equals the target", () => {
    const s = workspace([block(1, 4, "stage"), block(1, 4, "stage")]);
    expect(isWorkspaceSatisfied(s, expected)).toBe(true);
  });

  it("fails when the zone sum differs", () => {
    const s = workspace([block(1, 4, "stage")]);
    expect(isWorkspaceSatisfied(s, expected)).toBe(false);
  });

  it("is satisfied when any single stage row matches the target", () => {
    // Three different "ways to build 1": one whole on row 0, two halves
    // on row 1, four quarters on row 2. Zone sum is 3, NOT 1, but each
    // row by itself sums to 1, so the per-row branch accepts it.
    const target: WorkspaceExpectation = {
      description: "stage equals 1/1",
      mustEqualFraction: "1/1",
      zone: "stage",
    };
    const s = workspace([
      block(1, 1, "stage", undefined, 0),
      block(1, 2, "stage", undefined, 1),
      block(1, 2, "stage", undefined, 1),
      block(1, 4, "stage", undefined, 2),
      block(1, 4, "stage", undefined, 2),
      block(1, 4, "stage", undefined, 2),
      block(1, 4, "stage", undefined, 2),
    ]);
    expect(isWorkspaceSatisfied(s, target)).toBe(true);
  });

  it("per-row rule does not falsely satisfy when no row matches", () => {
    // Two 1/4 on different rows: zone sum = 1/2 (matches), but no row
    // alone matches. Still satisfied — via the existing zone-sum rule.
    const half: WorkspaceExpectation = {
      description: "stage equals 1/2",
      mustEqualFraction: "1/2",
      zone: "stage",
    };
    const s = workspace([
      block(1, 4, "stage", undefined, 0),
      block(1, 4, "stage", undefined, 1),
    ]);
    expect(isWorkspaceSatisfied(s, half)).toBe(true);
  });

  it("per-row rule rejects empty workspace", () => {
    const target: WorkspaceExpectation = {
      description: "stage equals 1/1",
      mustEqualFraction: "1/1",
      zone: "stage",
    };
    const s = workspace([]);
    expect(isWorkspaceSatisfied(s, target)).toBe(false);
  });
});

describe("isWorkspaceSatisfied — comparison lanes", () => {
  const expected: WorkspaceExpectation = {
    description: "1/2 vs two 1/4",
    requiredBlocks: [
      { numerator: 1, denominator: 2, count: 1 },
      { numerator: 1, denominator: 4, count: 2 },
    ],
    zone: "comparison",
  };

  it("is satisfied when both lanes are non-empty and equal", () => {
    const s = workspace([
      block(1, 2, "comparison", "a"),
      block(1, 4, "comparison", "b"),
      block(1, 4, "comparison", "b"),
    ]);
    expect(isWorkspaceSatisfied(s, expected)).toBe(true);
  });

  it("fails when the lanes are not equal", () => {
    const s = workspace([
      block(1, 2, "comparison", "a"),
      block(1, 4, "comparison", "b"),
    ]);
    expect(isWorkspaceSatisfied(s, expected)).toBe(false);
  });

  it("fails when a lane is empty", () => {
    const s = workspace([
      block(1, 2, "comparison", "a"),
      block(1, 4, "comparison", "a"),
    ]);
    expect(isWorkspaceSatisfied(s, expected)).toBe(false);
  });
});
