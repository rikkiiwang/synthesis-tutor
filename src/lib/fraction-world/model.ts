/**
 * Fraction World model — the data shapes for the manipulative plus pure,
 * exact-rational fraction arithmetic. All fraction math is integer-based
 * (no floating point) so split-derived denominators (e.g. 1/12) compare
 * exactly.
 */

export interface Fraction {
  numerator: number;
  denominator: number;
}

/**
 * The rational helpers do their arithmetic in `BigInt` so intermediate
 * products never overflow JavaScript's safe-integer range — the result is
 * genuinely exact for any integer fraction. Inputs/outputs stay `number`
 * (every reduced value in this app's domain fits comfortably).
 */

/** Greatest common divisor (positive), BigInt. */
function bigGcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    [x, y] = [y, x % y];
  }
  return x || 1n;
}

/** Reduce a BigInt fraction to a lowest-terms `Fraction` (positive denom). */
function normalize(numerator: bigint, denominator: bigint): Fraction {
  const g = bigGcd(numerator, denominator);
  let n = numerator / g;
  let d = denominator / g;
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  return { numerator: Number(n), denominator: Number(d) };
}

/** Reduce a fraction to lowest terms with a positive denominator. */
export function reduce(f: Fraction): Fraction {
  return normalize(BigInt(f.numerator), BigInt(f.denominator));
}

/** Sum a list of fractions exactly, returning a reduced fraction. */
export function addFractions(fractions: Fraction[]): Fraction {
  let numerator = 0n;
  let denominator = 1n;
  for (const f of fractions) {
    const fn = BigInt(f.numerator);
    const fd = BigInt(f.denominator);
    numerator = numerator * fd + fn * denominator;
    denominator *= fd;
    // Reduce as we go so the BigInts stay compact.
    const g = bigGcd(numerator, denominator);
    numerator /= g;
    denominator /= g;
  }
  return normalize(numerator, denominator);
}

/** Exact equality of two fractions (cross-multiplication in BigInt). */
export function fractionsEqual(a: Fraction, b: Fraction): boolean {
  return (
    BigInt(a.numerator) * BigInt(b.denominator) ===
    BigInt(b.numerator) * BigInt(a.denominator)
  );
}

/** Parse an `"a/b"` string into a Fraction, or null if invalid. */
export function parseFraction(text: string): Fraction | null {
  const match = text.trim().match(/^(-?\d+)\s*\/\s*(-?\d+)$/);
  if (!match) return null;
  const denominator = Number(match[2]);
  if (denominator === 0) return null;
  return { numerator: Number(match[1]), denominator };
}

export type BlockZone = "tray" | "stage" | "comparison";
export type ComparisonLane = "a" | "b";

/** A fraction block placed in the workspace. */
export interface FractionBlock {
  id: string;
  numerator: number;
  denominator: number;
  label: string;
  selected: boolean;
  zone: BlockZone;
  /** Set only when `zone === "comparison"`. */
  lane?: ComparisonLane;
  /**
   * Horizontal position in the stage as a fraction of stage width (0..1),
   * pointing at the bar's left edge. Set only when `zone === "stage"` and
   * the block was placed via drag; tap-placed blocks omit it and render
   * left-flush. Compare lanes ignore this entirely — bars there always
   * flow flush-left so the equivalence proof reads correctly.
   */
  x?: number;
  /**
   * Row index (0..MAX_ROWS-1) within the stage. Set only when `zone ===
   * "stage"` and the block was placed via drag. Tap-placed blocks omit it
   * and use the legacy single-row flow layout. Compare lanes ignore this.
   */
  row?: number;
}

/** The full manipulative state. */
export interface WorkspaceState {
  blocks: FractionBlock[];
  locked: boolean;
  /** Monotonic counter used to mint unique block ids. */
  seq: number;
}

/** Format a fraction as a human label ("1 whole", "1/4", "3/8"). */
export function fractionLabel(numerator: number, denominator: number): string {
  const r = reduce({ numerator, denominator });
  if (r.denominator === 1) {
    return r.numerator === 1 ? "1 whole" : `${r.numerator} wholes`;
  }
  return `${r.numerator}/${r.denominator}`;
}

/** A reusable tray block type (the palette; never consumed). */
export interface TrayBlockType {
  numerator: number;
  denominator: number;
  label: string;
}

/** The six block types offered in the tray. */
export const TRAY_BLOCK_TYPES: TrayBlockType[] = [
  { numerator: 1, denominator: 1, label: "1 whole" },
  { numerator: 1, denominator: 2, label: "1/2" },
  { numerator: 1, denominator: 4, label: "1/4" },
  { numerator: 1, denominator: 6, label: "1/6" },
  { numerator: 1, denominator: 8, label: "1/8" },
  { numerator: 1, denominator: 10, label: "1/10" },
];

/** The fraction value of a block. */
export function blockValue(block: FractionBlock): Fraction {
  return { numerator: block.numerator, denominator: block.denominator };
}

/** Exact sum of every block in a zone. */
export function zoneSum(blocks: FractionBlock[], zone: BlockZone): Fraction {
  return addFractions(
    blocks.filter((b) => b.zone === zone).map(blockValue),
  );
}

/** Exact sum of every block in a comparison lane. */
export function laneSum(
  blocks: FractionBlock[],
  lane: ComparisonLane,
): Fraction {
  return addFractions(
    blocks
      .filter((b) => b.zone === "comparison" && b.lane === lane)
      .map(blockValue),
  );
}

/** A fresh, empty workspace. */
export function emptyWorkspace(): WorkspaceState {
  return { blocks: [], locked: false, seq: 0 };
}
