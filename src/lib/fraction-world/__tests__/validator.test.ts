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
