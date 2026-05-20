/**
 * Check-stage state machine — scoring + retake routing for the final
 * check chapter. Pure decision module; LessonProvider drives the engine
 * through the actual questions.
 *
 * Flow:
 *   1. Tally the five answers via `recordResult`.
 *   2. At the stage boundary (after answering the last check question)
 *      the coordinator calls `resolveStage`:
 *      - score >= requiredCorrect (4)  → `finish` with `celebration`.
 *      - score below the bar           → `retake-check`. The score is
 *        cleared so the student starts a fresh run from check_q1.
 *
 * There is no terminal "checkFailed" outcome — the student can retake
 * the check as many times as they need to. The expectation is that the
 * RetakeCheckCard overlay explains what's happening between attempts.
 */
import { CHECK_CONFIG, type CheckConfig } from "@lesson-script";
import { getChapterSteps } from "./script-index";

export type CheckPhase = "active" | "resolved";
export type CheckOutcome = "celebration";

/** What the coordinator should do after the check stage finishes. */
export type CheckDirective =
  | { kind: "finish"; outcome: CheckOutcome }
  | { kind: "retake-check" };

export class CheckMachine {
  private phase: CheckPhase = "active";
  private readonly answered = new Map<string, boolean>();
  private outcome: CheckOutcome | null = null;
  private readonly config: CheckConfig;
  /** The valid check step ids — only these may be scored. */
  private readonly checkIds: Set<string>;

  constructor(config: CheckConfig = CHECK_CONFIG) {
    this.config = config;
    this.checkIds = new Set(getChapterSteps("check").map((s) => s.id));
  }

  get currentPhase(): CheckPhase {
    return this.phase;
  }

  /** Number of check questions currently recorded as correct. */
  get score(): number {
    let n = 0;
    for (const correct of this.answered.values()) if (correct) n += 1;
    return n;
  }

  get finalOutcome(): CheckOutcome | null {
    return this.outcome;
  }

  /** True only when the check was passed at the 4/5 bar. */
  get passed(): boolean {
    return this.outcome === "celebration";
  }

  /**
   * Record (or update, on a retake attempt) one check question's result.
   * No-op once the check is resolved, so a stale/late result cannot move
   * the final `score` after completion.
   */
  recordResult(checkId: string, correct: boolean): void {
    if (this.phase === "resolved") return;
    if (!this.checkIds.has(checkId)) return; // ignore ids outside the check chapter
    this.answered.set(checkId, correct);
  }

  /**
   * Decide routing after a full check pass has been recorded. Pass the
   * bar → celebration (terminal). Below the bar → `retake-check`, with
   * the score wiped so the next round starts clean.
   */
  resolveStage(): CheckDirective {
    // `resolved` is terminal — never re-evaluate a settled celebration.
    if (this.phase === "resolved" && this.outcome) {
      return { kind: "finish", outcome: this.outcome };
    }

    if (this.score >= this.config.requiredCorrect) {
      this.phase = "resolved";
      this.outcome = "celebration";
      return { kind: "finish", outcome: "celebration" };
    }

    // Below the bar — retake from check_q1. Clear the tally so the next
    // round scores fresh; phase stays "active".
    this.answered.clear();
    return { kind: "retake-check" };
  }
}
