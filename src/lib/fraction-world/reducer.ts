/**
 * Workspace reducer — pure state transitions for the Fraction World
 * manipulative. The tray is a reusable palette: placement clones a fresh
 * block instance; split and combine operate only within a single zone (and,
 * for the comparison zone, a single lane).
 */
import {
  type WorkspaceState,
  type FractionBlock,
  type TrayBlockType,
  type ComparisonLane,
  reduce,
  fractionLabel,
} from "./model";

export type WorkspaceAction =
  | { type: "place_in_stage"; blockType: TrayBlockType; x?: number; row?: number }
  | { type: "place_in_comparison"; blockType: TrayBlockType; lane: ComparisonLane }
  | { type: "select"; blockId: string }
  | { type: "move_in_stage"; blockId: string; x: number; row: number }
  | { type: "split" }
  | { type: "combine" }
  | { type: "undo" }
  | { type: "reset" };

/** Mint a fresh block from a tray type into a zone. */
function makeBlock(
  state: WorkspaceState,
  type: TrayBlockType,
  zone: "stage" | "comparison",
  lane?: ComparisonLane,
  x?: number,
  row?: number,
): FractionBlock {
  return {
    id: `block-${state.seq}`,
    numerator: type.numerator,
    denominator: type.denominator,
    label: type.label,
    selected: false,
    zone,
    lane,
    ...(x !== undefined ? { x } : {}),
    ...(row !== undefined ? { row } : {}),
  };
}

const selected = (s: WorkspaceState): FractionBlock[] =>
  s.blocks.filter((b) => b.selected);

export function workspaceReducer(
  state: WorkspaceState,
  action: WorkspaceAction,
): WorkspaceState {
  switch (action.type) {
    case "place_in_stage": {
      const block = makeBlock(
        state,
        action.blockType,
        "stage",
        undefined,
        action.x,
        action.row,
      );
      return { ...state, blocks: [...state.blocks, block], seq: state.seq + 1 };
    }

    case "move_in_stage":
      return {
        ...state,
        blocks: state.blocks.map((b) =>
          b.id === action.blockId && b.zone === "stage"
            ? { ...b, x: action.x, row: action.row }
            : b,
        ),
      };

    case "place_in_comparison": {
      const block = makeBlock(
        state,
        action.blockType,
        "comparison",
        action.lane,
      );
      return { ...state, blocks: [...state.blocks, block], seq: state.seq + 1 };
    }

    case "select":
      return {
        ...state,
        blocks: state.blocks.map((b) =>
          b.id === action.blockId ? { ...b, selected: !b.selected } : b,
        ),
      };

    case "split": {
      // Each selected block becomes two blocks of half its value, side-by-
      // side at the parent's row. Without preserving x and row, the
      // children would fall back to flow layout and visually stack on
      // separate rows — the lesson reads "1 whole split into 2 halves"
      // most clearly when the halves sit flush at the parent's position.
      let seq = state.seq;
      const blocks: FractionBlock[] = [];
      for (const b of state.blocks) {
        if (!b.selected) {
          blocks.push(b);
          continue;
        }
        const halfDen = b.denominator * 2;
        // Each child's width as a 0..1 fraction of stage width.
        const childWidth = b.numerator / halfDen;
        const parentX = b.x;
        const parentRow = b.row;
        for (let i = 0; i < 2; i += 1) {
          blocks.push({
            id: `block-${seq}`,
            numerator: b.numerator,
            denominator: halfDen,
            label: fractionLabel(b.numerator, halfDen),
            selected: false,
            zone: b.zone,
            lane: b.lane,
            // Only propagate position when the parent had one (stage drag-
            // /tap-placed). Compare-lane parents have no x; their children
            // stay flow-laid in the lane row.
            ...(parentX !== undefined
              ? { x: parentX + i * childWidth }
              : {}),
            ...(parentRow !== undefined ? { row: parentRow } : {}),
          });
          seq += 1;
        }
      }
      return { ...state, blocks, seq };
    }

    case "combine": {
      const picked = selected(state);
      // Exactly two equal blocks, in the same zone and comparison lane.
      if (picked.length !== 2) return state;
      const [a, b] = picked;
      const sameZone = a.zone === b.zone && a.lane === b.lane;
      const equal =
        a.numerator * b.denominator === b.numerator * a.denominator;
      if (!sameZone || !equal) return state;

      // For positioned stage blocks, also require that the two picks are
      // on the same row and adjacent (one's right edge matches the
      // other's left edge within a sub-pixel tolerance). Combining two
      // bars from different rows would otherwise let the result
      // "teleport" into a row it can overlap. Comparison-lane combines
      // skip this — lane blocks are flow-laid, so adjacency is implicit.
      if (a.zone === "stage" && a.x !== undefined && b.x !== undefined) {
        if (a.row !== b.row) return state;
        const aw = a.numerator / a.denominator;
        const bw = b.numerator / b.denominator;
        const aRight = a.x + aw;
        const bRight = b.x + bw;
        const ADJ_EPS = 1 / 240; // matches the FractionWorld grid resolution
        const adjacent =
          Math.abs(aRight - b.x) < ADJ_EPS ||
          Math.abs(bRight - a.x) < ADJ_EPS;
        if (!adjacent) return state;
      }

      const sumNum = a.numerator * b.denominator + b.numerator * a.denominator;
      const sumDen = a.denominator * b.denominator;
      const merged = reduce({ numerator: sumNum, denominator: sumDen });
      // Combined block inherits the leftmost parent's x and the (shared)
      // row, so the result lands where the two halves used to sit instead
      // of falling back to flow layout. Without this the combined block
      // is invisible to the collision detector and a subsequent drop can
      // overlap it (Codex flagged P2).
      const combinedX =
        a.x !== undefined && b.x !== undefined
          ? Math.min(a.x, b.x)
          : (a.x ?? b.x);
      const combinedRow = a.row ?? b.row;
      const combined: FractionBlock = {
        id: `block-${state.seq}`,
        numerator: merged.numerator,
        denominator: merged.denominator,
        label: fractionLabel(merged.numerator, merged.denominator),
        selected: false,
        zone: a.zone,
        lane: a.lane,
        ...(combinedX !== undefined ? { x: combinedX } : {}),
        ...(combinedRow !== undefined ? { row: combinedRow } : {}),
      };
      const remaining = state.blocks.filter(
        (x) => x.id !== a.id && x.id !== b.id,
      );
      return {
        ...state,
        blocks: [...remaining, combined],
        seq: state.seq + 1,
      };
    }

    case "undo": {
      // Remove the most-recently-added block. Placements always push to the
      // end of `blocks`, so popping the last entry reverses the latest
      // place_in_stage / place_in_comparison. After a split this removes
      // one of the two child halves — that matches the architecture-
      // optimization doc's "reverse the last single block placement"
      // semantics without needing a separate history stack.
      if (state.blocks.length === 0) return state;
      return { ...state, blocks: state.blocks.slice(0, -1) };
    }

    case "reset":
      return { ...state, blocks: [] };

    default:
      return state;
  }
}
