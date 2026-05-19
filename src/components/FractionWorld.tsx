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
 * state, renders the tray / stage / comparison lanes, and gates every
 * interaction by the current lesson step's `enabledActions`.
 *
 * Interaction is two-tap: tap a tray block to "arm" it, then tap a drop
 * target to place it. Placed bars are tap-to-select; Split / Combine / Reset
 * act on the selection.
 */
export function FractionWorld() {
  const [workspace, dispatch] = useReducer(
    workspaceReducer,
    undefined,
    emptyWorkspace,
  );
  const [armed, setArmed] = useState<TrayBlockType | null>(null);

  const {
    currentStep,
    navCount,
    enabledActions,
    workspaceSatisfied,
    setWorkspaceSatisfied,
  } = useLesson();

  const can = (action: string) => enabledActions.includes(action as never);
  const canPlace = can("place_in_stage") || can("place_in_comparison");

  // Clear the workspace (and any armed block) on every lesson move.
  useEffect(() => {
    dispatch({ type: "reset" });
    setArmed(null);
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

  const placeInStage = () => {
    if (!armed || !can("place_in_stage")) return;
    dispatch({ type: "place_in_stage", blockType: armed });
    setArmed(null);
  };
  const placeInLane = (lane: "a" | "b") => {
    if (!armed || !can("place_in_comparison")) return;
    dispatch({ type: "place_in_comparison", blockType: armed, lane });
    setArmed(null);
  };
  const selectBlock = (id: string) => {
    if (!can("select")) return;
    dispatch({ type: "select", blockId: id });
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
              disabled={!canPlace}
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

        {/*
          The drop targets are plain containers (they hold interactive Bar
          controls, so nesting a <button> would be invalid HTML). Pointer
          users can tap the whole region; the dedicated "Place here" button
          is the keyboard-accessible path and is a sibling of the bar row.
        */}
        <DropZone
          testId="fraction-stage"
          label="Stage"
          ariaLabel="Stage — tap to place an armed block"
          canPlace={canPlace && can("place_in_stage")}
          onPlace={placeInStage}
          big
        >
          {stageBlocks.map((b) => (
            <Bar key={b.id} block={b} onSelect={selectBlock} />
          ))}
        </DropZone>

        <section className={styles.comparison} aria-label="Comparison zone">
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
      </div>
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
  children,
}: {
  testId: string;
  label: string;
  ariaLabel: string;
  canPlace: boolean;
  onPlace: () => void;
  big?: boolean;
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
      <div className={styles.blockRow}>{children}</div>
    </div>
  );
}

/** A fraction block rendered as a proportionally-sized, selectable bar. */
function Bar({
  block,
  onSelect,
}: {
  block: FractionBlock;
  onSelect: (id: string) => void;
}) {
  const value = block.numerator / block.denominator;
  return (
    <span
      role="button"
      tabIndex={0}
      data-testid="ws-block"
      className={
        block.selected ? `${styles.bar} ${styles.barSelected}` : styles.bar
      }
      style={{ width: `${Math.min(value, 1) * 100}%` }}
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
      {block.label}
    </span>
  );
}
