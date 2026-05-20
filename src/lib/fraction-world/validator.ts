/**
 * Workspace validator — decides whether the manipulative state satisfies a
 * lesson step's `WorkspaceExpectation`. Pure and exact-rational; for the
 * comparison zone it additionally requires the two lanes to be a genuine
 * equivalence proof (both non-empty and equal).
 */
import type { WorkspaceExpectation } from "@lesson-script";
import {
  type WorkspaceState,
  type BlockZone,
  type FractionBlock,
  type Fraction,
  reduce,
  blockValue,
  zoneSum,
  laneSum,
  fractionsEqual,
  parseFraction,
  addFractions,
} from "./model";

/** Multiset key for a block / required-block, by reduced fraction. */
function fractionKey(numerator: number, denominator: number): string {
  const r = reduce({ numerator, denominator });
  return `${r.numerator}/${r.denominator}`;
}

/**
 * Whether the workspace satisfies a step's expectation. A constraint-free,
 * non-comparison expectation is never "satisfied" (nothing to verify).
 */
export function isWorkspaceSatisfied(
  state: WorkspaceState,
  expected: WorkspaceExpectation,
): boolean {
  const zone: BlockZone = expected.zone ?? "stage";
  const inZone = state.blocks.filter((b) => b.zone === zone);

  let checkedSomething = false;

  // requiredBlocks — exact reduced-fraction multiset in the zone.
  if (expected.requiredBlocks) {
    checkedSomething = true;
    const want = new Map<string, number>();
    for (const rb of expected.requiredBlocks) {
      const key = fractionKey(rb.numerator, rb.denominator);
      want.set(key, (want.get(key) ?? 0) + rb.count);
    }
    const have = new Map<string, number>();
    for (const b of inZone) {
      const key = fractionKey(b.numerator, b.denominator);
      have.set(key, (have.get(key) ?? 0) + 1);
    }
    if (want.size !== have.size) return false;
    for (const [key, count] of want) {
      if (have.get(key) !== count) return false;
    }
  }

  // mustEqualFraction — the zone sum equals the target fraction, OR (for
  // the stage zone) any single row's blocks sum to the target. The "any
  // row" branch is what lets an explore step's "build a whole bar in 3
  // different ways" prompt actually be satisfiable — without it, three
  // wholes laid out on three rows fail validation because the zone sum is
  // 3, not 1. The comparison zone keeps strict zone-sum semantics: lanes
  // model equivalence proofs, not multi-row exploration.
  if (expected.mustEqualFraction) {
    checkedSomething = true;
    const target = parseFraction(expected.mustEqualFraction);
    if (!target) return false;
    const zoneMatches = fractionsEqual(zoneSum(state.blocks, zone), target);
    const anyRowMatches =
      zone === "stage" && anyStageRowEquals(inZone, target);
    if (!zoneMatches && !anyRowMatches) return false;
  }

  // Comparison zone — both lanes must be a non-empty, equal proof.
  if (zone === "comparison") {
    checkedSomething = true;
    const a = laneSum(state.blocks, "a");
    const b = laneSum(state.blocks, "b");
    if (a.numerator === 0 || b.numerator === 0) return false;
    if (!fractionsEqual(a, b)) return false;
  }

  return checkedSomething;
}

/**
 * True if any non-empty row of stage blocks sums exactly to `target`.
 * Unpositioned blocks (no `row` set) fold into row 0, matching the
 * collision-detector's convention in `FractionWorld.tsx`.
 */
function anyStageRowEquals(
  stageBlocks: FractionBlock[],
  target: Fraction,
): boolean {
  const byRow = new Map<number, FractionBlock[]>();
  for (const b of stageBlocks) {
    const r = b.row ?? 0;
    const arr = byRow.get(r) ?? [];
    arr.push(b);
    byRow.set(r, arr);
  }
  for (const blocks of byRow.values()) {
    if (blocks.length === 0) continue;
    const sum = addFractions(blocks.map(blockValue));
    if (fractionsEqual(sum, target)) return true;
  }
  return false;
}
