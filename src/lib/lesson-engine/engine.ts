/**
 * Lesson engine — the scripted state machine. It is the source of truth for
 * lesson progression: it tracks the current step, evaluates answers, and
 * branches. Check-stage scoring/remediation (Task 4) and chapter navigation
 * (Task 5) build on this core.
 */
import {
  LESSON_STEPS,
  LESSON_CHAPTERS,
  CHECK_CONFIG,
  type LessonStep,
  type LessonStage,
  type FractionAction,
} from "@lesson-script";
import { getStep, getChapter, classifyTransition } from "./script-index";
import {
  evaluateChoice,
  evaluateMultiChoice,
  evaluateNumeric,
  evaluateFraction,
  type AnswerResult,
} from "./evaluators";
import { CheckMachine } from "./check-machine";
import {
  DEMO_MASTERY_POLICY,
  applyMasteryPolicy,
  type MasteryPolicy,
} from "@/lib/mastery";

/** The terminal step id; reaching it completes the lesson. */
export const CELEBRATION_STEP_ID = "celebration";

/** Chapter ids in script order, used for ordering and lock logic. */
const CHAPTER_ORDER: LessonStage[] = LESSON_CHAPTERS.map((c) => c.id);

/** Position of a chapter in script order (-1 if unknown). */
function chapterIndex(stage: LessonStage): number {
  return CHAPTER_ORDER.indexOf(stage);
}

/** Lesson navigation mode — students are locked to unlocked chapters. */
export type LessonMode = "student" | "admin";

/** A student's answer to a non-workspace step. */
export type StudentAnswer =
  | { kind: "choice"; optionId: string }
  | { kind: "multi_choice"; optionIds: string[] }
  | { kind: "numeric"; value: number }
  | { kind: "fraction"; numerator: number; denominator: number }
  | { kind: "continue" };

/**
 * Which `StudentAnswer.kind` a given step interaction accepts. `submitAnswer`
 * rejects mismatched answers so a stale UI event cannot skip a graded step.
 */
const ANSWER_KIND_FOR_INTERACTION: Record<string, StudentAnswer["kind"]> = {
  none: "continue",
  choice: "choice",
  multi_choice: "multi_choice",
  numeric_input: "numeric",
  fraction_input: "fraction",
  workspace_then_confirm: "choice",
};

/** The set of option ids a step offers, if it offers options. */
function stepOptionIds(step: LessonStep): Set<string> {
  const it = step.interaction;
  if (
    it.kind === "choice" ||
    it.kind === "multi_choice" ||
    it.kind === "workspace_then_confirm"
  ) {
    return new Set(it.options.map((o) => o.id));
  }
  return new Set();
}

export interface LessonEngineState {
  currentStepId: string;
  history: string[];
  /** Feedback text to show the student, or null. */
  feedback: string | null;
  /** True once the lesson reaches the celebration step. */
  complete: boolean;
}

export class LessonEngine {
  private state: LessonEngineState;
  private workspaceSatisfied = false;
  private readonly completedChapterIds = new Set<LessonStage>();
  /** Furthest chapter (by script order) the student has progressed into. */
  private highestChapterIndexReached: number;
  /**
   * Mastery policy in effect for this engine instance. Defaults to the
   * demo bar (4 of 5); a future production caller can pass
   * `PRODUCTION_MASTERY_POLICY` to raise the threshold without script
   * edits. See `src/lib/mastery.ts`.
   */
  private readonly masteryPolicy: MasteryPolicy;
  /** The check-stage machine; replaced on chapter jumps so it starts fresh. */
  private checkMachine: CheckMachine;

  constructor(
    startStepId: string = LESSON_STEPS[0].id,
    masteryPolicy: MasteryPolicy = DEMO_MASTERY_POLICY,
  ) {
    this.state = {
      currentStepId: startStepId,
      history: [startStepId],
      feedback: null,
      complete: startStepId === CELEBRATION_STEP_ID,
    };
    const startStage = getStep(startStepId)?.stage;
    this.highestChapterIndexReached = startStage ? chapterIndex(startStage) : 0;
    this.masteryPolicy = masteryPolicy;
    this.checkMachine = new CheckMachine(
      applyMasteryPolicy(masteryPolicy, CHECK_CONFIG),
    );
  }

  /** Read the active mastery policy (immutable for the life of the engine). */
  getMasteryPolicy(): MasteryPolicy {
    return this.masteryPolicy;
  }

  /** A snapshot of engine state. */
  getState(): Readonly<LessonEngineState> {
    return { ...this.state, history: [...this.state.history] };
  }

  /** The current step object. */
  get currentStep(): LessonStep {
    const step = getStep(this.state.currentStepId);
    if (!step) {
      throw new Error(`Engine at unknown step "${this.state.currentStepId}".`);
    }
    return step;
  }

  /** Fraction-world actions enabled for the current step (workspace contract). */
  get enabledActions(): FractionAction[] {
    return this.currentStep.enabledActions;
  }

  /** The workspace state the current step expects, if any (workspace contract). */
  get expectedWorkspaceState() {
    return this.currentStep.expectedWorkspaceState;
  }

  /** The Fraction World reports whether its workspace matches expectations. */
  setWorkspaceSatisfied(value: boolean): void {
    this.workspaceSatisfied = value;
  }

  isWorkspaceSatisfied(): boolean {
    return this.workspaceSatisfied;
  }

  /**
   * Submit an answer to a non-workspace step. For `workspace_then_confirm`
   * the answer is gated: it is ignored (returns null) until the workspace is
   * satisfied. Returns the `AnswerResult`, or null when the answer could not
   * be applied.
   */
  submitAnswer(answer: StudentAnswer): AnswerResult | null {
    const step = this.currentStep;
    const kind = step.interaction.kind;

    if (kind === "workspace_only") {
      return null; // use confirmWorkspaceStep / submitCheckWorkspace
    }
    if (kind === "workspace_then_confirm" && !this.workspaceSatisfied) {
      return null; // gated until the workspace is satisfied
    }
    // Reject an answer whose shape does not match the current step, so a
    // stale or unintended event cannot bypass a graded question.
    if (ANSWER_KIND_FOR_INTERACTION[kind] !== answer.kind) {
      return null;
    }
    // Reject option ids that do not belong to the current step.
    if (answer.kind === "choice" && !stepOptionIds(step).has(answer.optionId)) {
      return null;
    }
    if (answer.kind === "multi_choice") {
      const ids = stepOptionIds(step);
      if (!answer.optionIds.every((id) => ids.has(id))) {
        return null;
      }
    }

    const result = this.evaluate(step, answer);
    this.applyResult(step, result);
    return result;
  }

  /**
   * Advance a non-check `workspace_only` step once its workspace is
   * satisfied. No-op (returns false) while unsatisfied. Check-stage
   * `workspace_only` steps are rejected here — they are one-shot and must go
   * through `submitCheckWorkspace` so their result is scored.
   */
  confirmWorkspaceStep(): boolean {
    const step = this.currentStep;
    if (step.interaction.kind !== "workspace_only") return false;
    if (step.stage === "check") return false;
    if (!this.workspaceSatisfied) {
      // Surface the script's authored guidance for an unsatisfied workspace.
      const onIncorrect = step.onIncorrect;
      if (onIncorrect && classifyTransition(onIncorrect) === "feedback") {
        this.state.feedback = onIncorrect;
      }
      return false;
    }
    this.applyResult(step, { correct: true, graded: false });
    return true;
  }

  /**
   * Submit a one-shot workspace check step (`check_q4`). The check is scored
   * `correct = workspaceSatisfied` and the lesson advances regardless, so a
   * failed workspace check counts wrong without trapping the student.
   *
   * Guarded to check-stage `workspace_only` steps — calling it elsewhere is a
   * misuse and returns null without transitioning (other `workspace_only`
   * steps must go through `confirmWorkspaceStep`).
   */
  submitCheckWorkspace(): AnswerResult | null {
    const step = this.currentStep;
    if (step.stage !== "check" || step.interaction.kind !== "workspace_only") {
      return null;
    }
    const result: AnswerResult = {
      correct: this.workspaceSatisfied,
      graded: true,
    };
    // check_q4's onCorrect and onIncorrect both point to check_q5.
    const next = result.correct
      ? step.onCorrect
      : (step.onIncorrect ?? step.onCorrect);
    this.transitionTo(next);
    this.state.feedback = null;
    return result;
  }

  /** Map a StudentAnswer to the matching evaluator. */
  private evaluate(step: LessonStep, answer: StudentAnswer): AnswerResult {
    switch (answer.kind) {
      case "choice":
        return evaluateChoice(step, answer.optionId);
      case "multi_choice":
        return evaluateMultiChoice(step, answer.optionIds);
      case "numeric":
        return evaluateNumeric(step, answer.value);
      case "fraction":
        return evaluateFraction(step, answer.numerator, answer.denominator);
      case "continue":
        // A `none`-interaction / continue step always advances.
        return { correct: true, graded: false };
    }
  }

  /** Apply an evaluated result: advance, branch, or stay with feedback. */
  private applyResult(step: LessonStep, result: AnswerResult): void {
    const advancing = !result.graded || result.correct;

    if (advancing) {
      // transitionTo() clears feedback; we intentionally do NOT carry the
      // option's `feedback` string onto the next step. The previous step's
      // "Exactly!" / "Nice work!" affirmation bleeding into a new prompt
      // reads as confusing context for the new question.
      this.transitionTo(step.onCorrect);
      return;
    }

    // Graded and incorrect — resolve onIncorrect.
    const onIncorrect = step.onIncorrect;
    if (onIncorrect && classifyTransition(onIncorrect) === "step") {
      // Branched to a remediation step. Same rule — don't bleed the
      // wrong-answer message onto a different step.
      this.transitionTo(onIncorrect);
    } else {
      // Stay on the current step; surface feedback text so the student
      // sees why the answer didn't pass.
      this.state.feedback = result.optionFeedback ?? onIncorrect ?? null;
    }
  }

  /** Move to a step, recording history, chapter completion, and completion. */
  private transitionTo(stepId: string): void {
    const prevStage = this.currentStep.stage;
    const nextStage = getStep(stepId)?.stage;

    this.state.currentStepId = stepId;
    this.state.history.push(stepId);
    this.workspaceSatisfied = false;
    // Feedback always belongs to the step it was authored for — clear
    // it on every move so a prior step's affirmation / correction doesn't
    // ghost-render on the next prompt.
    this.state.feedback = null;

    // Advancing forward into a later chapter completes the prior chapter.
    if (
      nextStage &&
      nextStage !== prevStage &&
      chapterIndex(nextStage) > chapterIndex(prevStage)
    ) {
      this.completedChapterIds.add(prevStage);
    }
    if (nextStage) {
      this.highestChapterIndexReached = Math.max(
        this.highestChapterIndexReached,
        chapterIndex(nextStage),
      );
    }

    if (stepId === CELEBRATION_STEP_ID) {
      this.state.complete = true;
    }
  }

  /** The chapter (stage) the current step belongs to. */
  get currentChapter(): LessonStage {
    return this.currentStep.stage;
  }

  /** Chapters the student has finished, in script order. */
  get completedChapters(): LessonStage[] {
    return CHAPTER_ORDER.filter((c) => this.completedChapterIds.has(c));
  }

  /** The check-stage machine for the current run. */
  getCheckMachine(): CheckMachine {
    return this.checkMachine;
  }

  /**
   * Whether navigation to a chapter is allowed. `admin` may go anywhere;
   * `student` is limited to every chapter up to and including the furthest
   * one they have reached (so revisiting an earlier chapter never locks the
   * in-progress one), plus the current chapter.
   */
  canNavigateTo(chapterId: LessonStage, mode: LessonMode): boolean {
    const index = chapterIndex(chapterId);
    if (index < 0) return false;
    if (mode === "admin") return true;
    return (
      chapterId === this.currentChapter ||
      index <= this.highestChapterIndexReached
    );
  }

  /**
   * Jump to a chapter's first step. A manual navigation jump resets transient
   * state (feedback, workspace, and the check machine — a fresh instance) so
   * it never starts from stale data; `completedChapters` (progress) is
   * preserved. Returns whether navigation happened.
   *
   * `preserveCheckMachine` is used by the check-stage's own formal-loop
   * routing: that automated re-entry into the formal chapter must keep the
   * existing `CheckMachine` (its `formalLoopConsumed` flag enforces the
   * one-loop cap), unlike a manual jump.
   */
  goToChapter(
    chapterId: LessonStage,
    mode: LessonMode,
    options: { preserveCheckMachine?: boolean } = {},
  ): boolean {
    if (!this.canNavigateTo(chapterId, mode)) return false;
    const chapter = getChapter(chapterId);
    if (!chapter) return false;

    this.state.currentStepId = chapter.firstStepId;
    this.state.history.push(chapter.firstStepId);
    this.state.feedback = null;
    this.state.complete = chapter.firstStepId === CELEBRATION_STEP_ID;
    this.workspaceSatisfied = false;
    if (!options.preserveCheckMachine) {
      this.checkMachine = new CheckMachine(
        applyMasteryPolicy(this.masteryPolicy, CHECK_CONFIG),
      );
    }
    return true;
  }
}
