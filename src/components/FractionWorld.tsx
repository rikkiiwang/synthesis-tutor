"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import {
  emptyWorkspace,
  TRAY_BLOCK_TYPES,
  type FractionBlock,
  type TrayBlockType,
} from "@/lib/fraction-world/model";
import { workspaceReducer } from "@/lib/fraction-world/reducer";
import { isWorkspaceSatisfied } from "@/lib/fraction-world/validator";
import { useLesson } from "./lesson/LessonProvider";
import { Fraction } from "./Fraction";
import { playSfx } from "@/lib/audio/sfx";
import styles from "./FractionWorld.module.css";

/**
 * Per-denominator color palette. Each fraction family gets a distinct
 * warm-toned chalk color so kids can recognise sizes by hue (1/4 = mint,
 * 1/8 = lavender, etc.) before they parse the label. Defaults to cream
 * for anything outside the canonical tray set (e.g. split-derived 1/12).
 */
const BLOCK_PALETTE: Record<number, string> = {
  1: "var(--block-whole)",
  2: "var(--block-half)",
  4: "var(--block-fourth)",
  6: "var(--block-sixth)",
  8: "var(--block-eighth)",
  10: "var(--block-tenth)",
};
function blockColor(denominator: number): string {
  // Split-derived denominators (e.g. 12 from splitting a 1/6) take the
  // palette of their parent family by halving until we hit a known size.
  let d = denominator;
  while (d > 10 && !BLOCK_PALETTE[d]) d = d / 2;
  return BLOCK_PALETTE[d] ?? "var(--block-whole)";
}

/**
 * Tray layout as a "fraction wall": three rows whose widths share the
 * same reference unit as the stage below it. Every tile's width is the
 * exact percentage of its fraction value (1 whole = 100%, 1/4 = 25%, …),
 * so a tile in the tray matches the physical width of the same tile
 * placed on the stage.
 *
 *   row 1:  1
 *   row 2:  1/2  1/4
 *   row 3:  1/6  1/8  1/10
 *
 * The smallest tile (1/10) is still ~76px wide at the 760px max-width
 * container — comfortably tappable on iPad. Picking the rows by hand
 * (rather than letting flex-wrap make the decision) keeps the layout
 * looking like a textbook fraction wall instead of a scramble.
 */
const TRAY_LAYOUT: TrayBlockType[][] = [
  [TRAY_BLOCK_TYPES[0]],
  [TRAY_BLOCK_TYPES[1], TRAY_BLOCK_TYPES[2]],
  [TRAY_BLOCK_TYPES[3], TRAY_BLOCK_TYPES[4], TRAY_BLOCK_TYPES[5]],
];

function trayBlockWidthPct(type: TrayBlockType): string {
  return `${((type.numerator / type.denominator) * 100).toFixed(4)}%`;
}

/**
 * FractionWorld — the interactive manipulative pane. Holds the workspace
 * state, renders the tray / stage / comparison lanes, and gates every
 * interaction by the current lesson step's `enabledActions`.
 *
 * Two interaction modes coexist:
 * - **Drag** (pointer events) — drag from the tray onto a zone. Dropping
 *   in the Stage records the x offset so a bar can start anywhere on the
 *   stage. Lanes A/B ignore x (the equivalence proof needs flush-left).
 * - **Two-tap** — tap a tray block to "arm" it, tap a zone (or the
 *   accessible "Place here" button) to drop it. Kept for keyboard /
 *   reduced-motion users and as the path the test suite exercises.
 *
 * Placed bars are tap-to-select; Split / Combine / Reset act on the
 * selection. Stage bars can also be dragged to reposition.
 */
type DragKind =
  | { source: "tray"; blockType: TrayBlockType }
  | { source: "stage"; blockId: string; offsetFrac: number };

interface DragState {
  kind: DragKind;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
}

const DRAG_THRESHOLD_PX = 5;

/** Fallback grid resolution when the stage is empty. 12 covers /2, /3, /4, /6. */
const DEFAULT_GRID_DEN = 12;
/** Cap so a runaway split chain doesn't push the LCM into uselessly-fine territory. */
const MAX_GRID_DEN = 120;
/** Pixel height of one stage row. Matches the .stageRowBand CSS. */
const STAGE_ROW_HEIGHT_PX = 44;
/** Vertical padding before the first row inside the stage canvas. */
const STAGE_ROW_TOP_PAD_PX = 8;
/** How many rows the stage will use before refusing a placement. */
const MAX_ROWS = 6;
/** Sub-grid epsilon used by the overlap test (matches MAX_GRID_DEN resolution). */
const OVERLAP_EPS = 1 / (MAX_GRID_DEN * 2);

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    [x, y] = [y, x % y];
  }
  return x || 1;
}
function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}
/**
 * Snap a 0..1 coordinate to the nearest multiple of 1/grid, where `grid`
 * is the LCM of the supplied denominators (clamped to MAX_GRID_DEN). With
 * an empty list we fall back to DEFAULT_GRID_DEN so the very first drop
 * still snaps to a sensible 12th.
 */
function snapXToGrid(x: number, denominators: number[]): number {
  let g = DEFAULT_GRID_DEN;
  for (const d of denominators) {
    g = lcm(g, d);
    if (g > MAX_GRID_DEN) {
      g = MAX_GRID_DEN;
      break;
    }
  }
  return Math.round(x * g) / g;
}

interface StageSpan {
  start: number;
  end: number;
  row: number;
}

/**
 * Resolve a desired (x, row) to one that does not overlap any of the
 * supplied existing spans. The bar of width `w` is considered placed at
 * [x, x+w] on `row`. If that overlaps, we try the next row (row+1, row+2,
 * ...) at the same x. Returns null if no row up to MAX_ROWS-1 fits.
 *
 * NB: we do not slide horizontally to dodge overlaps — students wanted
 * the bar to land where they released, vertically displaced if needed.
 * Horizontal nudging would silently move bars and obscure that intent.
 */
function resolveNonOverlappingRow(
  x: number,
  w: number,
  desiredRow: number,
  spans: StageSpan[],
): number | null {
  const start = x;
  const end = x + w;
  const startRow = Math.max(0, Math.min(MAX_ROWS - 1, desiredRow));
  for (let r = startRow; r < MAX_ROWS; r += 1) {
    const rowSpans = spans.filter((s) => s.row === r);
    const overlaps = rowSpans.some(
      (s) => start < s.end - OVERLAP_EPS && end > s.start + OVERLAP_EPS,
    );
    if (!overlaps) return r;
  }
  // Fall back: try rows above the desired one before refusing.
  for (let r = startRow - 1; r >= 0; r -= 1) {
    const rowSpans = spans.filter((s) => s.row === r);
    const overlaps = rowSpans.some(
      (s) => start < s.end - OVERLAP_EPS && end > s.start + OVERLAP_EPS,
    );
    if (!overlaps) return r;
  }
  return null;
}

export function FractionWorld() {
  const [workspace, dispatch] = useReducer(
    workspaceReducer,
    undefined,
    emptyWorkspace,
  );
  const [armed, setArmed] = useState<TrayBlockType | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const {
    currentStep,
    navCount,
    enabledActions,
    workspaceSatisfied,
    setWorkspaceSatisfied,
    celebrationFreePlay,
  } = useLesson();

  /**
   * When the student picks "Show me harder fractions" on the celebration
   * screen, the LessonProvider flips `celebrationFreePlay`. We override
   * the script's enabledActions for that case so every workspace action
   * is available, turning the right panel into a sandbox.
   */
  const FREE_PLAY_ACTIONS = [
    "select",
    "place_in_stage",
    "place_in_comparison",
    "split",
    "combine",
    "reset",
  ] as const;
  const effectiveActions =
    celebrationFreePlay && currentStep.stage === "celebration"
      ? (FREE_PLAY_ACTIONS as readonly string[])
      : (enabledActions as readonly string[]);

  const can = (action: string) => effectiveActions.includes(action);
  const canPlace = can("place_in_stage") || can("place_in_comparison");

  // Clear the workspace (and any armed block / in-flight drag) on every
  // lesson move.
  useEffect(() => {
    dispatch({ type: "reset" });
    setArmed(null);
    setDrag(null);
  }, [navCount]);

  // Report workspace satisfaction to the lesson engine. Only pushes a changed
  // value, so this cannot loop.
  useEffect(() => {
    const expected = currentStep.expectedWorkspaceState;
    const satisfied = expected
      ? isWorkspaceSatisfied(workspace, expected)
      : false;
    if (satisfied !== workspaceSatisfied) {
      setWorkspaceSatisfied(satisfied);
    }
  }, [workspace, currentStep, workspaceSatisfied, setWorkspaceSatisfied]);

  // --- Drag plumbing ---
  // While dragging, document-level pointermove + pointerup listeners keep
  // updating the ghost and finalise the drop, so the gesture isn't lost
  // even if the pointer briefly leaves the dragged element.
  useEffect(() => {
    if (!drag) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      const moved =
        drag.moved ||
        Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) >
          DRAG_THRESHOLD_PX;
      setDrag({ ...drag, x: e.clientX, y: e.clientY, moved });
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      finishDrag(e.clientX, e.clientY, drag);
      setDrag(null);
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
    };
    // The effect re-subscribes whenever drag changes — fine because drag
    // moves through (start) → (moves) → null. finishDrag closes over the
    // current workspace/enabledActions and is intentionally re-created
    // each render; we want the latest closure at pointerup time, so it
    // is correct to leave it out of the dep array.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag]);

  /** Resolve which zone (if any) the given clientX/Y is over. */
  function hitZone(
    cx: number,
    cy: number,
  ): "stage" | "lane-a" | "lane-b" | null {
    const el = document.elementFromPoint(cx, cy) as HTMLElement | null;
    if (!el) return null;
    const stageHit = el.closest('[data-testid="fraction-stage"]');
    if (stageHit) return "stage";
    if (el.closest('[data-testid="comparison-lane-a"]')) return "lane-a";
    if (el.closest('[data-testid="comparison-lane-b"]')) return "lane-b";
    return null;
  }

  /**
   * Compute the bar's left edge as a 0..1 fraction of the stage width.
   * The pointer position is interpreted as the bar's center, then the
   * result is clamped to keep the bar inside the stage, and finally
   * snapped to the LCM grid of denominators currently on the stage
   * (plus the new bar's own denominator). The snap eliminates accidental
   * sub-pixel overlaps and gaps that would muddy the fraction reading.
   */
  function stageXFraction(clientX: number, blockType: TrayBlockType): number {
    const stage = stageRef.current;
    if (!stage) return 0;
    const rect = stage.getBoundingClientRect();
    const raw = (clientX - rect.left) / rect.width;
    const w = blockType.numerator / blockType.denominator;
    const left = raw - w / 2;
    const clamped = Math.max(0, Math.min(1 - w, left));
    const dens = workspace.blocks
      .filter((b) => b.zone === "stage")
      .map((b) => b.denominator);
    dens.push(blockType.denominator);
    return snapXToGrid(clamped, dens);
  }

  /** Translate a pointer Y into a stage row index, clamped to [0, MAX_ROWS-1]. */
  function stageRowFromY(clientY: number): number {
    const stage = stageRef.current;
    if (!stage) return 0;
    const rect = stage.getBoundingClientRect();
    const relY = clientY - rect.top - STAGE_ROW_TOP_PAD_PX;
    const idx = Math.floor(relY / STAGE_ROW_HEIGHT_PX);
    return Math.max(0, Math.min(MAX_ROWS - 1, idx));
  }

  /**
   * Snapshot of [start, end] spans for every stage bar, optionally
   * excluding the bar we're moving so it doesn't collide with itself.
   * Unpositioned blocks (e.g. a combine result that didn't carry x/row,
   * or any legacy tap-placed block) are folded in at (x=0, row=0) so
   * they still occupy space — without this the collision detector would
   * silently ignore them and let a new placement overlap.
   */
  function stageSpans(excludeId?: string): StageSpan[] {
    return workspace.blocks
      .filter((b) => b.zone === "stage" && b.id !== excludeId)
      .map((b) => {
        const w = b.numerator / b.denominator;
        const x = b.x ?? 0;
        return { start: x, end: x + w, row: b.row ?? 0 };
      });
  }

  function finishDrag(cx: number, cy: number, d: DragState) {
    const kind = d.kind;
    // No movement → treat as a tap on the tray block (arm it). Stage-bar
    // drags don't have a "select" intent on no-movement; they just no-op.
    if (!d.moved) {
      if (kind.source === "tray") setArmed(kind.blockType);
      return;
    }

    const zone = hitZone(cx, cy);

    if (kind.source === "tray") {
      if (zone === "stage" && can("place_in_stage")) {
        const x = stageXFraction(cx, kind.blockType);
        const w = kind.blockType.numerator / kind.blockType.denominator;
        const desiredRow = stageRowFromY(cy);
        const row = resolveNonOverlappingRow(x, w, desiredRow, stageSpans());
        if (row === null) {
          // Stage is full at MAX_ROWS — refuse silently. The bar stays in
          // the tray; users see the ghost disappear with no placement.
          setArmed(null);
          return;
        }
        dispatch({
          type: "place_in_stage",
          blockType: kind.blockType,
          x,
          row,
        });
        playSfx("block_place");
        setArmed(null);
      } else if (zone === "lane-a" && can("place_in_comparison")) {
        dispatch({
          type: "place_in_comparison",
          blockType: kind.blockType,
          lane: "a",
        });
        playSfx("block_place");
        setArmed(null);
      } else if (zone === "lane-b" && can("place_in_comparison")) {
        dispatch({
          type: "place_in_comparison",
          blockType: kind.blockType,
          lane: "b",
        });
        playSfx("block_place");
        setArmed(null);
      }
      // Else: dropped outside any zone — drag discarded.
      return;
    }

    // Source is an already-placed stage bar: reposition it.
    if (zone === "stage" && can("place_in_stage")) {
      const block = workspace.blocks.find((b) => b.id === kind.blockId);
      if (!block || block.zone !== "stage") return;
      const w = block.numerator / block.denominator;
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const raw = (cx - rect.left) / rect.width;
      const left = raw - kind.offsetFrac;
      const clamped = Math.max(0, Math.min(1 - w, left));
      const dens = workspace.blocks
        .filter((b) => b.zone === "stage")
        .map((b) => b.denominator);
      const x = snapXToGrid(clamped, dens);
      const desiredRow = stageRowFromY(cy);
      // Exclude this bar's own span so it doesn't collide with itself.
      const row = resolveNonOverlappingRow(
        x,
        w,
        desiredRow,
        stageSpans(kind.blockId),
      );
      if (row === null) return; // refuse silently
      dispatch({ type: "move_in_stage", blockId: kind.blockId, x, row });
    }
  }

  /**
   * Leftmost free (x, row) where a bar of width `w` fits on the stage,
   * scanning row 0 → MAX_ROWS-1. Returns null if every row is full.
   * Used by the tap-to-place path so the bar lands somewhere visible
   * instead of stacking onto bars already at x=0.
   */
  function findFreeStagePosition(
    w: number,
  ): { x: number; row: number } | null {
    const spans = stageSpans();
    for (let r = 0; r < MAX_ROWS; r += 1) {
      const rowSpans = spans
        .filter((s) => s.row === r)
        .sort((a, b) => a.start - b.start);
      let cursor = 0;
      for (const s of rowSpans) {
        if (s.start - cursor >= w - OVERLAP_EPS) {
          return { x: cursor, row: r };
        }
        cursor = Math.max(cursor, s.end);
      }
      if (1 - cursor >= w - OVERLAP_EPS) {
        return { x: cursor, row: r };
      }
    }
    return null;
  }

  // --- Two-tap interaction (now also collision-aware) ---
  const placeInStage = () => {
    if (!armed || !can("place_in_stage")) return;
    const w = armed.numerator / armed.denominator;
    const slot = findFreeStagePosition(w);
    if (!slot) {
      setArmed(null);
      return;
    }
    dispatch({
      type: "place_in_stage",
      blockType: armed,
      x: slot.x,
      row: slot.row,
    });
    playSfx("block_place");
    setArmed(null);
  };
  const placeInLane = (lane: "a" | "b") => {
    if (!armed || !can("place_in_comparison")) return;
    dispatch({ type: "place_in_comparison", blockType: armed, lane });
    playSfx("block_place");
    setArmed(null);
  };
  const selectBlock = (id: string) => {
    if (!can("select")) return;
    dispatch({ type: "select", blockId: id });
  };

  // --- Pointer-down handlers (entry points to drag) ---
  function onTrayPointerDown(e: React.PointerEvent, type: TrayBlockType) {
    if (!canPlace) return;
    // Don't capture — we listen at the document level instead so the gesture
    // survives leaving the source element.
    setDrag({
      kind: { source: "tray", blockType: type },
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    });
  }

  function onStageBarPointerDown(e: React.PointerEvent, block: FractionBlock) {
    if (!can("place_in_stage")) return;
    // Where on the bar did the pointer land, as a fraction of stage width?
    // We need this so reposition keeps the grab-point under the pointer.
    const stage = stageRef.current;
    if (!stage) return;
    const stageRect = stage.getBoundingClientRect();
    const barLeftFrac = block.x ?? 0;
    const grabFrac = (e.clientX - stageRect.left) / stageRect.width;
    const offsetFrac = grabFrac - barLeftFrac;
    setDrag({
      kind: { source: "stage", blockId: block.id, offsetFrac },
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    });
  }

  const stageBlocks = workspace.blocks.filter((b) => b.zone === "stage");
  const laneA = workspace.blocks.filter(
    (b) => b.zone === "comparison" && b.lane === "a",
  );
  const laneB = workspace.blocks.filter(
    (b) => b.zone === "comparison" && b.lane === "b",
  );

  // Stage canvas grows with usage: show at least 3 rows of headroom from
  // the start so kids see they have room to stack, and expand as bars fill
  // higher rows.
  const maxRowInUse = stageBlocks.reduce(
    (m, b) => Math.max(m, b.row ?? 0),
    -1,
  );
  const rowsToShow = Math.min(MAX_ROWS, Math.max(3, maxRowInUse + 2));
  const stageCanvasHeight =
    rowsToShow * STAGE_ROW_HEIGHT_PX + STAGE_ROW_TOP_PAD_PX * 2;

  // What the drag ghost should look like (rendered as a fixed overlay).
  const ghost = (() => {
    if (!drag || !drag.moved) return null;
    const kind = drag.kind;
    if (kind.source === "tray") {
      return {
        n: kind.blockType.numerator,
        d: kind.blockType.denominator,
        color: blockColor(kind.blockType.denominator),
      };
    }
    const block = workspace.blocks.find((b) => b.id === kind.blockId);
    return block
      ? {
          n: block.numerator,
          d: block.denominator,
          color: blockColor(block.denominator),
        }
      : null;
  })();

  /**
   * Three-state workspace classification for the visual indicator. This is
   * derived from the step contract — no extra state needed.
   *   active  — the workspace IS the answer (any place_* or workspace-only)
   *   locked  — no workspace actions available; answer comes from the rail
   *   normal  — workspace is a thinking tool (default)
   */
  const workspaceState: "active" | "locked" | "normal" = (() => {
    // Free-play override after celebration — the workspace IS the
    // activity now, not just a thinking tool, so the active treatment
    // (warm glow + lit zones) is the right read.
    if (celebrationFreePlay && currentStep.stage === "celebration") {
      return "active";
    }
    const interactionKind = currentStep.interaction.kind;
    if (
      interactionKind === "workspace_only" ||
      interactionKind === "workspace_then_confirm"
    ) {
      return "active";
    }
    if (!canPlace && !can("split") && !can("combine") && !can("reset")) {
      return "locked";
    }
    return "normal";
  })();

  // The "your turn" affordance must point at the right drop zone. On
  // formal_q1 only `place_in_comparison` is enabled, so the Stage is
  // effectively read-only — flagging it as active misleads the student
  // into trying to drop there. These two flags route the glow class to
  // whichever zone actually accepts placements.
  const stageActive = workspaceState === "active" && can("place_in_stage");
  const lanesActive =
    workspaceState === "active" && can("place_in_comparison");

  // Decide which zones to render. A zone is shown when:
  //   - the current step enables placements there, OR
  //   - blocks already live there (don't lose state mid-flight), OR
  //   - it's the locked-state fallback (the Stage stands in as the
  //     "playground" preview so the right pane isn't empty).
  const showStage =
    can("place_in_stage") ||
    can("split") ||
    can("combine") ||
    stageBlocks.length > 0 ||
    workspaceState === "locked" ||
    workspaceState === "normal";
  const showCompare =
    can("place_in_comparison") || laneA.length > 0 || laneB.length > 0;
  // When the Compare zone is the *only* active region, it takes Stage's
  // prominent (flex: 1, tall) position instead of sitting under it.
  const compareSolo = showCompare && !showStage;

  const worldClass = [
    styles.world,
    stageActive ? styles.worldStageActive : "",
    lanesActive ? styles.worldLanesActive : "",
    workspaceState === "locked" ? styles.worldLocked : "",
    workspaceSatisfied ? styles.satisfiedPulse : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <main
      className={worldClass}
      data-testid="fraction-world"
      aria-label="Fraction world"
      data-workspace-state={workspaceState}
    >
      {workspaceState === "locked" ? (
        <div className={styles.lockBadge} aria-live="polite">
          <span aria-hidden="true">🔒</span>
          <span>Answer in the panel on the left</span>
        </div>
      ) : null}
      <div className={styles.board}>
        <section
          className={styles.tray}
          data-testid="tray"
          aria-label="Fraction block tray"
        >
          {TRAY_LAYOUT.map((row, rowIdx) => (
            <div className={styles.trayRow} key={rowIdx}>
              {row.map((type) => (
                <button
                  key={type.denominator}
                  type="button"
                  data-testid={`tray-block-${type.denominator}`}
                  disabled={!canPlace}
                  className={
                    armed?.denominator === type.denominator
                      ? `${styles.trayBlock} ${styles.trayBlockArmed}`
                      : styles.trayBlock
                  }
                  style={{
                    background: blockColor(type.denominator),
                    width: trayBlockWidthPct(type),
                  }}
                  onClick={() => setArmed(type)}
                  onPointerDown={(e) => onTrayPointerDown(e, type)}
                >
                  {type.denominator === 1 ? (
                    <span className={styles.trayLabel}>1</span>
                  ) : (
                    <Fraction
                      n={type.numerator}
                      d={type.denominator}
                      size="sm"
                      tone="inverse"
                    />
                  )}
                </button>
              ))}
            </div>
          ))}
        </section>

        <section
          className={styles.actions}
          data-testid="actions"
          aria-label="Workspace actions"
        >
          <button
            type="button"
            data-testid="action-split"
            disabled={!can("split")}
            className={styles.actionButton}
            onClick={() => dispatch({ type: "split" })}
          >
            Split
          </button>
          <button
            type="button"
            data-testid="action-combine"
            disabled={!can("combine")}
            className={styles.actionButton}
            onClick={() => dispatch({ type: "combine" })}
          >
            Combine
          </button>
          <button
            type="button"
            data-testid="action-undo"
            // Undo is always available whenever any other workspace action
            // is — it shares the gate with reset. The reducer no-ops when
            // there's nothing to undo, so an extra tap is safe.
            disabled={
              !(can("reset") || can("place_in_stage") || can("place_in_comparison"))
            }
            className={styles.actionButton}
            onClick={() => {
              dispatch({ type: "undo" });
              setArmed(null);
            }}
            aria-label="Undo last placement"
            title="Undo"
          >
            Undo
          </button>
          <button
            type="button"
            data-testid="reset-workspace"
            disabled={!can("reset")}
            className={styles.resetButton}
            onClick={() => {
              dispatch({ type: "reset" });
              setArmed(null);
            }}
          >
            Reset
          </button>
        </section>

        {/* Stage is positioned so absolute bars (with x) lay over it.
            blockRow uses absolute positioning when bars have an x; bars
            without x fall back to left-flush layout via .stageRow. Only
            rendered when the current step uses it (or already has blocks
            in it), so a compare-only step's right pane isn't half-empty. */}
        {showStage ? (
          <DropZone
            testId="fraction-stage"
            label="Stage"
            ariaLabel="Stage — drag a block here, or tap to place"
            canPlace={canPlace && can("place_in_stage")}
            onPlace={placeInStage}
            rowClass={styles.stageRow}
            big
            rowRef={stageRef}
            rowStyle={{ height: `${stageCanvasHeight}px` }}
          >
            {stageBlocks.map((b) => (
              <Bar
                key={b.id}
                block={b}
                onSelect={selectBlock}
                onPointerDown={(e) => onStageBarPointerDown(e, b)}
                positioned={b.x !== undefined}
              />
            ))}
          </DropZone>
        ) : null}

        {showCompare ? (
          <section
            className={
              compareSolo
                ? `${styles.comparison} ${styles.comparisonSolo}`
                : styles.comparison
            }
            aria-label="Comparison zone"
          >
            <span className={styles.zoneLabel}>Compare</span>
            <DropZone
              testId="comparison-lane-a"
              label="Lane A"
              ariaLabel="Comparison lane A"
              canPlace={can("place_in_comparison")}
              onPlace={() => placeInLane("a")}
            >
              {laneA.map((b) => (
                <Bar key={b.id} block={b} onSelect={selectBlock} />
              ))}
            </DropZone>
            <DropZone
              testId="comparison-lane-b"
              label="Lane B"
              ariaLabel="Comparison lane B"
              canPlace={can("place_in_comparison")}
              onPlace={() => placeInLane("b")}
            >
              {laneB.map((b) => (
                <Bar key={b.id} block={b} onSelect={selectBlock} />
              ))}
            </DropZone>
          </section>
        ) : null}
      </div>

      {ghost ? (
        <div
          className={styles.ghost}
          data-testid="drag-ghost"
          style={{
            left: drag!.x + 12,
            top: drag!.y + 12,
            background: ghost.color,
          }}
        >
          {ghost.d === 1 ? (
            <span style={{ fontWeight: 800 }}>{ghost.n}</span>
          ) : (
            <Fraction n={ghost.n} d={ghost.d} size="sm" tone="inverse" />
          )}
        </div>
      ) : null}
    </main>
  );
}

/**
 * A placement drop zone — a non-interactive container (so it may hold
 * interactive Bar controls) with a tap-anywhere pointer affordance and a
 * dedicated, keyboard-accessible "Place here" button.
 */
function DropZone({
  testId,
  label,
  ariaLabel,
  canPlace,
  onPlace,
  big,
  rowClass,
  rowRef,
  rowStyle,
  children,
}: {
  testId: string;
  label: string;
  ariaLabel: string;
  canPlace: boolean;
  onPlace: () => void;
  big?: boolean;
  rowClass?: string;
  rowRef?: React.RefObject<HTMLDivElement | null>;
  rowStyle?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <div
      className={big ? `${styles.lane} ${styles.stageZone}` : styles.lane}
      data-testid={testId}
      aria-label={ariaLabel}
      onClick={onPlace}
    >
      <div className={styles.zoneHeader}>
        <span className={styles.zoneLabel}>{label}</span>
        <button
          type="button"
          data-testid={`place-${testId}`}
          className={styles.placeButton}
          disabled={!canPlace}
          onClick={(e) => {
            e.stopPropagation();
            onPlace();
          }}
        >
          Place here
        </button>
      </div>
      <div
        ref={rowRef}
        className={rowClass ?? styles.blockRow}
        style={rowStyle}
      >
        {children}
      </div>
    </div>
  );
}

/** A fraction block rendered as a proportionally-sized, selectable bar. */
function Bar({
  block,
  onSelect,
  onPointerDown,
  positioned,
}: {
  block: FractionBlock;
  onSelect: (id: string) => void;
  onPointerDown?: (e: React.PointerEvent) => void;
  positioned?: boolean;
}) {
  const value = block.numerator / block.denominator;
  const widthPct = Math.min(value, 1) * 100;
  // When a stage bar carries an explicit x, render it absolutely positioned
  // so the student-chosen offset is visible. Flow-laid bars (compare lanes,
  // tap-placed stage bars) keep the existing flex layout.
  //
  // `minWidth: 0` is the important detail for positioned bars: the .bar
  // CSS rule sets `min-width: 2.5rem` so labels stay readable in the
  // narrow lane rows, but on the stage that would inflate small-denominator
  // bars past their true fraction width and cause overlaps with neighbors.
  // Positioned bars opt out so pixel width matches the fraction exactly.
  const style: React.CSSProperties = positioned
    ? {
        position: "absolute",
        left: `${(block.x ?? 0) * 100}%`,
        top: `${(block.row ?? 0) * STAGE_ROW_HEIGHT_PX + STAGE_ROW_TOP_PAD_PX}px`,
        width: `${widthPct}%`,
        minWidth: 0,
        background: blockColor(block.denominator),
        overflow: "hidden",
      }
    : { width: `${widthPct}%`, background: blockColor(block.denominator) };
  return (
    <span
      role="button"
      tabIndex={0}
      data-testid="ws-block"
      className={
        block.selected ? `${styles.bar} ${styles.barSelected}` : styles.bar
      }
      style={style}
      onPointerDown={(e) => {
        // Don't preempt the document click → onSelect path used by tests
        // and keyboard users. Just register the drag intent.
        onPointerDown?.(e);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(block.id);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onSelect(block.id);
        }
      }}
    >
      {block.denominator === 1 ? (
        <span className={styles.barLabel}>{block.numerator}</span>
      ) : (
        <Fraction
          n={block.numerator}
          d={block.denominator}
          size="sm"
          tone="inverse"
        />
      )}
    </span>
  );
}
