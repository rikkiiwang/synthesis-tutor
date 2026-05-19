"use client";

import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { LessonStep, LessonStage } from "@lesson-script";
import {
  LessonEngine,
  type StudentAnswer,
  type LessonMode,
} from "@/lib/lesson-engine/engine";
import type { CheckMachine } from "@/lib/lesson-engine/check-machine";
import {
  loadProgress,
  saveProgress,
} from "@/lib/persistence/local-store";

/** The lesson's overall outcome, derived from the engine + check machine. */
export type LessonOutcome = "in-progress" | "passed" | "needs-review";

/** Everything the rail and fraction world need from the lesson engine. */
export interface LessonContextValue {
  currentStep: LessonStep;
  feedback: string | null;
  complete: boolean;
  /**
   * Overall outcome. `passed` only when the check stage was cleared at the
   * 4/5 bar (or the lesson reached celebration directly); `needs-review` when
   * the check stage ended below the bar.
   */
  outcome: LessonOutcome;
  currentChapter: LessonStage;
  completedChapters: LessonStage[];
  /**
   * Increments on every lesson move — a transition or a (re-)navigation,
   * even back to the same step. Consumers key "reset on step change" effects
   * on this so a same-step re-navigation still resets.
   */
  navCount: number;
  mode: LessonMode;
  setMode: (mode: LessonMode) => void;
  enabledActions: LessonStep["enabledActions"];
  /** Whether the Fraction World workspace currently meets the step's goal. */
  workspaceSatisfied: boolean;
  submitAnswer: (answer: StudentAnswer) => void;
  confirmWorkspaceStep: () => void;
  submitCheckWorkspace: () => void;
  setWorkspaceSatisfied: (value: boolean) => void;
  goToChapter: (chapterId: LessonStage) => void;
  canNavigateTo: (chapterId: LessonStage) => boolean;
  checkMachine: CheckMachine;
}

const LessonContext = createContext<LessonContextValue | null>(null);

/**
 * LessonProvider — holds the in-memory `LessonEngine` and exposes it to the
 * component tree. The engine is mutable, so it lives in a ref and the
 * provider force-renders after each action.
 */
export function LessonProvider({ children }: { children: ReactNode }) {
  const engineRef = useRef<LessonEngine | null>(null);
  if (engineRef.current === null) {
    // Hydrate from localStorage progress when present; otherwise the
    // engine starts at the first script step.
    const saved = loadProgress();
    engineRef.current = new LessonEngine(saved?.currentStepId);
  }
  const engine = engineRef.current;

  const [, forceRender] = useReducer((n: number) => n + 1, 0);
  const [mode, setMode] = useState<LessonMode>(
    () => loadProgress()?.mode ?? "student",
  );

  // Persist lesson progress on every nav / mode change.
  const navCountForPersist = engine.getState().history.length;
  useEffect(() => {
    saveProgress({
      currentStepId: engine.getState().currentStepId,
      mode,
    });
  }, [navCountForPersist, mode, engine]);

  const state = engine.getState();

  /**
   * After a check answer, the engine's scripted transitions walk
   * check_q1..check_q5 and on into `celebration`. When that walk reaches the
   * end of the check stage, consult the CheckMachine: below the pass bar it
   * routes back through the formal chapter (remediation / one formal loop)
   * rather than letting the lesson falsely complete.
   *
   * Simplification (logged decision): both `remediate-round` and
   * `formal-loop` directives replay the formal chapter; the per-question
   * `remediationMap` routing is collapsed into a formal-chapter replay. The
   * CheckMachine still enforces scoring, the one-loop cap, and the
   * celebration / checkFailed outcomes.
   */
  const resolveCheckIfStageEnded = (answeredStepStage: LessonStage) => {
    if (answeredStepStage !== "check") return;
    if (engine.currentStep.id !== "celebration") return;
    const directive = engine.getCheckMachine().resolveStage();
    if (directive.kind === "remediate-round" || directive.kind === "formal-loop") {
      engine.goToChapter("formal", mode, { preserveCheckMachine: true });
    }
    // `finish` (celebration / checkFailed): leave the engine; `outcome` below
    // reflects the result.
  };

  const checkOutcome = engine.getCheckMachine().finalOutcome;
  const outcome: LessonOutcome =
    checkOutcome === "checkFailed"
      ? "needs-review"
      : checkOutcome === "celebration" || state.complete
        ? "passed"
        : "in-progress";

  const value: LessonContextValue = {
    currentStep: engine.currentStep,
    feedback: state.feedback,
    complete: state.complete,
    outcome,
    currentChapter: engine.currentChapter,
    completedChapters: engine.completedChapters,
    navCount: state.history.length,
    mode,
    setMode,
    enabledActions: engine.enabledActions,
    workspaceSatisfied: engine.isWorkspaceSatisfied(),
    submitAnswer: (answer) => {
      const step = engine.currentStep;
      const result = engine.submitAnswer(answer);
      // Tally check-stage answers so the 4/5 pass bar and remediation work.
      if (result && step.stage === "check") {
        engine.getCheckMachine().recordResult(step.id, result.correct);
        resolveCheckIfStageEnded(step.stage);
      }
      forceRender();
    },
    confirmWorkspaceStep: () => {
      engine.confirmWorkspaceStep();
      forceRender();
    },
    submitCheckWorkspace: () => {
      const step = engine.currentStep;
      const result = engine.submitCheckWorkspace();
      if (result && step.stage === "check") {
        engine.getCheckMachine().recordResult(step.id, result.correct);
        resolveCheckIfStageEnded(step.stage);
      }
      forceRender();
    },
    setWorkspaceSatisfied: (satisfied) => {
      engine.setWorkspaceSatisfied(satisfied);
      forceRender();
    },
    goToChapter: (chapterId) => {
      engine.goToChapter(chapterId, mode);
      forceRender();
    },
    canNavigateTo: (chapterId) => engine.canNavigateTo(chapterId, mode),
    checkMachine: engine.getCheckMachine(),
  };

  return (
    <LessonContext.Provider value={value}>{children}</LessonContext.Provider>
  );
}

/** Access the lesson context. Throws if used outside a `LessonProvider`. */
export function useLesson(): LessonContextValue {
  const ctx = useContext(LessonContext);
  if (ctx === null) {
    throw new Error("useLesson must be used within a LessonProvider.");
  }
  return ctx;
}
