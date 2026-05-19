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
  reduce,
  blockValue,
  zoneSum,
  laneSum,
  fractionsEqual,
  parseFraction,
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

  // mustEqualFraction — the zone sum equals the target fraction.
  if (expected.mustEqualFraction) {
    checkedSomething = true;
    const target = parseFraction(expected.mustEqualFraction);
    if (!target) return false;
    if (!fractionsEqual(zoneSum(state.blocks, zone), target)) return false;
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
