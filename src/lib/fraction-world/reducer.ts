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
  | { type: "place_in_stage"; blockType: TrayBlockType }
  | { type: "place_in_comparison"; blockType: TrayBlockType; lane: ComparisonLane }
  | { type: "select"; blockId: string }
  | { type: "split" }
  | { type: "combine" }
  | { type: "reset" };

/** Mint a fresh block from a tray type into a zone. */
function makeBlock(
  state: WorkspaceState,
  type: TrayBlockType,
  zone: "stage" | "comparison",
  lane?: ComparisonLane,
): FractionBlock {
  return {
    id: `block-${state.seq}`,
    numerator: type.numerator,
    denominator: type.denominator,
    label: type.label,
    selected: false,
    zone,
    lane,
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
      const block = makeBlock(state, action.blockType, "stage");
      return { ...state, blocks: [...state.blocks, block], seq: state.seq + 1 };
    }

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
      // Each selected block becomes two blocks of half its value, in place.
      let seq = state.seq;
      const blocks: FractionBlock[] = [];
      for (const b of state.blocks) {
        if (!b.selected) {
          blocks.push(b);
          continue;
        }
        const halfDen = b.denominator * 2;
        for (let i = 0; i < 2; i += 1) {
          blocks.push({
            id: `block-${seq}`,
            numerator: b.numerator,
            denominator: halfDen,
            label: fractionLabel(b.numerator, halfDen),
            selected: false,
            zone: b.zone,
            lane: b.lane,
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

      const sumNum = a.numerator * b.denominator + b.numerator * a.denominator;
      const sumDen = a.denominator * b.denominator;
      const merged = reduce({ numerator: sumNum, denominator: sumDen });
      const combined: FractionBlock = {
        id: `block-${state.seq}`,
        numerator: merged.numerator,
        denominator: merged.denominator,
        label: fractionLabel(merged.numerator, merged.denominator),
        selected: false,
        zone: a.zone,
        lane: a.lane,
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

    case "reset":
      return { ...state, blocks: [] };

    default:
      return state;
  }
}
