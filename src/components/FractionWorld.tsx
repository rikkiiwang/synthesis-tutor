"use client";

import { useEffect, useReducer, useState } from "react";
import {
  emptyWorkspace,
  TRAY_BLOCK_TYPES,
  type FractionBlock,
  type TrayBlockType,
} from "@/lib/fraction-world/model";
import { workspaceReducer } from "@/lib/fraction-world/reducer";
import { isWorkspaceSatisfied } from "@/lib/fraction-world/validator";
import { useLesson } from "./lesson/LessonProvider";
import styles from "./FractionWorld.module.css";

/**
 * FractionWorld — the interactive manipulative pane. Holds the workspace
 * state and renders the tray, the stage, and the two comparison lanes.
 *
 * Interaction is two-tap: tap a tray block to "arm" it, then tap a drop
 * target (stage or a comparison lane) to place it. Action controls and
 * `enabledActions` gating arrive in later tasks.
 */
export function FractionWorld() {
  const [workspace, dispatch] = useReducer(
    workspaceReducer,
    undefined,
    emptyWorkspace,
  );
  const [armed, setArmed] = useState<TrayBlockType | null>(null);

  const { currentStep, navCount, workspaceSatisfied, setWorkspaceSatisfied } =
    useLesson();

  // Clear the workspace (and any armed tray block) on every lesson move, so
  // each workspace task starts from a blank slate — a leftover block would
  // make the next step's target unreachable when the UI only adds blocks.
  // Keyed on `navCount` (not the step id) so a re-navigation back to the
  // same step still resets.
  useEffect(() => {
    dispatch({ type: "reset" });
    setArmed(null);
  }, [navCount]);

  // Report workspace satisfaction up to the lesson engine. Re-runs on every
  // workspace change and whenever the current step changes (the engine
  // resets satisfaction on transitions while this state persists locally).
  // Only pushes a changed value, so this cannot loop.
  useEffect(() => {
    const expected = currentStep.expectedWorkspaceState;
    const satisfied = expected
      ? isWorkspaceSatisfied(workspace, expected)
      : false;
    if (satisfied !== workspaceSatisfied) {
      setWorkspaceSatisfied(satisfied);
    }
  }, [workspace, currentStep, workspaceSatisfied, setWorkspaceSatisfied]);

  const placeInStage = () => {
    if (!armed) return;
    dispatch({ type: "place_in_stage", blockType: armed });
    setArmed(null);
  };
  const placeInLane = (lane: "a" | "b") => {
    if (!armed) return;
    dispatch({ type: "place_in_comparison", blockType: armed, lane });
    setArmed(null);
  };

  const stageBlocks = workspace.blocks.filter((b) => b.zone === "stage");
  const laneA = workspace.blocks.filter(
    (b) => b.zone === "comparison" && b.lane === "a",
  );
  const laneB = workspace.blocks.filter(
    (b) => b.zone === "comparison" && b.lane === "b",
  );

  return (
    <main
      className={styles.world}
      data-testid="fraction-world"
      aria-label="Fraction world"
    >
      <div className={styles.board}>
        <section
          className={styles.tray}
          data-testid="tray"
          aria-label="Fraction block tray"
        >
          {TRAY_BLOCK_TYPES.map((type) => (
            <button
              key={type.denominator}
              type="button"
              data-testid={`tray-block-${type.denominator}`}
              className={
                armed?.denominator === type.denominator
                  ? `${styles.trayBlock} ${styles.trayBlockArmed}`
                  : styles.trayBlock
              }
              onClick={() => setArmed(type)}
            >
              {type.label}
            </button>
          ))}
          <button
            type="button"
            data-testid="reset-workspace"
            className={styles.resetButton}
            onClick={() => {
              dispatch({ type: "reset" });
              setArmed(null);
            }}
          >
            Reset
          </button>
        </section>

        <button
          type="button"
          className={styles.stage}
          data-testid="fraction-stage"
          aria-label="Stage — tap to place an armed block"
          onClick={placeInStage}
        >
          <span className={styles.zoneLabel}>Stage</span>
          <div className={styles.blockRow}>
            {stageBlocks.map((b) => (
              <Bar key={b.id} block={b} />
            ))}
          </div>
        </button>

        <section className={styles.comparison} aria-label="Comparison zone">
          <span className={styles.zoneLabel}>Compare</span>
          <button
            type="button"
            className={styles.lane}
            data-testid="comparison-lane-a"
            aria-label="Comparison lane A"
            onClick={() => placeInLane("a")}
          >
            <div className={styles.blockRow}>
              {laneA.map((b) => (
                <Bar key={b.id} block={b} />
              ))}
            </div>
          </button>
          <button
            type="button"
            className={styles.lane}
            data-testid="comparison-lane-b"
            aria-label="Comparison lane B"
            onClick={() => placeInLane("b")}
          >
            <div className={styles.blockRow}>
              {laneB.map((b) => (
                <Bar key={b.id} block={b} />
              ))}
            </div>
          </button>
        </section>
      </div>
    </main>
  );
}

/** A fraction block rendered as a proportionally-sized bar. */
function Bar({ block }: { block: FractionBlock }) {
  const value = block.numerator / block.denominator;
  return (
    <span
      data-testid="ws-block"
      className={
        block.selected ? `${styles.bar} ${styles.barSelected}` : styles.bar
      }
      style={{ width: `${Math.min(value, 1) * 100}%` }}
    >
      {block.label}
    </span>
  );
}
