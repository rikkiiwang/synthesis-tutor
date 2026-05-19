/**
 * Check-stage state machine — scoring and remediation routing for the
 * final check chapter. Pure decision module: it tallies check answers and,
 * at each stage boundary, decides what happens next. The coordinator
 * (LessonProvider) sequences the engine through the actual questions.
 *
 * Routing (resolves a `lesson-script.ts` gap — a logged engine decision):
 *   1. score >= requiredCorrect (4)  -> celebration (lesson passed).
 *   2. initial pass failed           -> remediation round (per failed q).
 *   3. remediation still failed      -> one formal-chapter loop.
 *   4. formal loop still failed      -> terminal `checkFailed`, NOT passed.
 *
 * Step 4 respects the script's 4/5 completion bar: the lesson is not marked
 * passed below it. But the student is not trapped in an infinite loop either.
 */
import { CHECK_CONFIG, type CheckConfig } from "@lesson-script";
import { getChapterSteps, getChapter } from "./script-index";

export type CheckPhase = "initial" | "remediation" | "formal-loop" | "resolved";
export type CheckOutcome = "celebration" | "checkFailed";

/** One failed check question and where to remediate it. */
export interface RemediationItem {
  retakeCheckId: string;
  remediationStepId: string;
}

/** What the coordinator should do after a batch of checks is presented. */
export type CheckDirective =
  | { kind: "finish"; outcome: CheckOutcome }
  | { kind: "remediate-round"; items: RemediationItem[] }
  | { kind: "formal-loop"; formalFirstStepId: string };

export class CheckMachine {
  private phase: CheckPhase = "initial";
  private readonly answered = new Map<string, boolean>();
  private formalLoopConsumed = false;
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

  get isFormalLoopConsumed(): boolean {
    return this.formalLoopConsumed;
  }

  get finalOutcome(): CheckOutcome | null {
    return this.outcome;
  }

  /** True only when the check was passed at the 4/5 bar. */
  get passed(): boolean {
    return this.outcome === "celebration";
  }

  /**
   * Record (or update, on a retake) one check question's result. No-op once
   * the check is resolved, so a stale/late result cannot move the final
   * `score` after completion.
   */
  recordResult(checkId: string, correct: boolean): void {
    if (this.phase === "resolved") return;
    if (!this.checkIds.has(checkId)) return; // ignore ids outside the check chapter
    this.answered.set(checkId, correct);
  }

  /** Check step ids that are currently recorded as failed, in script order. */
  private failedChecks(): string[] {
    return getChapterSteps("check")
      .map((s) => s.id)
      .filter((id) => this.answered.get(id) === false);
  }

  /**
   * Decide routing after the current batch of checks has been presented.
   * Call once per stage boundary (after the initial 5, after the retakes,
   * after the formal-loop re-run).
   */
  resolveStage(): CheckDirective {
    // `resolved` is terminal — never re-evaluate a settled outcome, so a
    // stale or late `recordResult` cannot flip celebration ⇄ checkFailed.
    if (this.phase === "resolved" && this.outcome) {
      return { kind: "finish", outcome: this.outcome };
    }

    if (this.score >= this.config.requiredCorrect) {
      this.phase = "resolved";
      this.outcome = "celebration";
      return { kind: "finish", outcome: "celebration" };
    }

    if (this.phase === "initial") {
      this.phase = "remediation";
      const items: RemediationItem[] = this.failedChecks().map((id) => ({
        retakeCheckId: id,
        remediationStepId: this.config.remediationMap?.[id] ?? id,
      }));
      return { kind: "remediate-round", items };
    }

    if (this.phase === "remediation") {
      this.phase = "formal-loop";
      this.formalLoopConsumed = true;
      // Fresh tally for the formal-loop re-run of all five checks.
      this.answered.clear();
      const formalFirstStepId = getChapter("formal")?.firstStepId ?? "formal_q1";
      return { kind: "formal-loop", formalFirstStepId };
    }

    // phase === "formal-loop": the one allowed loop is spent and still failing.
    this.phase = "resolved";
    this.outcome = "checkFailed";
    return { kind: "finish", outcome: "checkFailed" };
  }
}
