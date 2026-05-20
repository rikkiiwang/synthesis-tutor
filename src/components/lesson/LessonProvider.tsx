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
import { tagFor, type ConceptTag } from "@/lib/concepts";
import { playSfx } from "@/lib/audio/sfx";

/** The lesson's overall outcome, derived from the engine + check machine. */
export type LessonOutcome = "in-progress" | "passed" | "needs-review";

/** Everything the rail and fraction world need from the lesson engine. */
export interface LessonContextValue {
  currentStep: LessonStep;
  feedback: string | null;
  /**
   * Idle nudge — emitted when the student has been on the current step
   * longer than ~1.5× `maxDurationSec`. Cleared on every step change.
   */
  nudge: string | null;
  complete: boolean;
  /** Lifetime XP — +1 per correct answer + +1 per workspace satisfaction. */
  xp: number;
  /** Concept tag for the current step (per `src/lib/concepts.ts`). */
  conceptTag: ConceptTag;
  /** Set of concept tags the student has demonstrated mastery of so far. */
  conceptsMastered: ConceptTag[];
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
  /**
   * If non-null, the engine has just crossed into this chapter and is
   * waiting for the StageCard overlay to be tapped before continuing.
   * Audio playback and any other "the question is live" cues are
   * suppressed while this is non-null. Derived synchronously from a
   * dismissed-chapter ref so consumers see the pending state on the same
   * render the chapter changed — no useEffect ordering races.
   */
  chapterTransitionPending: LessonStage | null;
  /** Dismiss the current chapter-transition overlay (the StageCard tap). */
  dismissChapterTransition: () => void;
  /**
   * True when the student finished the check chapter below the 4/5 bar
   * and is being asked to retake it. The RetakeCheckCard renders an
   * overlay while this is true; the engine is already rerouted to
   * check_q1 underneath so dismissing the card reveals the fresh start.
   */
  checkRetakePending: boolean;
  /** Dismiss the retake overlay (the RetakeCheckCard tap). */
  dismissCheckRetake: () => void;
  /**
   * Per-question feedback for the check chapter — non-null briefly after
   * each check answer. The CheckFeedbackCard renders a short ✓ / ✘
   * overlay so the student sees whether each answer was right before
   * the next question takes the rail. Auto-clears after ~1.2s.
   */
  checkFeedback: { correct: boolean } | null;
  /**
   * True once the student tapped "Show me harder fractions" on the
   * celebration screen. Unlocks the right panel (workspace) into a
   * full free-play mode — every tray block, the lanes, split / combine
   * / reset are all enabled. The engine state is left untouched
   * (still sitting at celebration); this is a UI-only override.
   */
  celebrationFreePlay: boolean;
  /** Enter the free-play mode (called by CelebrationChoice on "more"). */
  enterCelebrationFreePlay: () => void;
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
  const [xp, setXp] = useState<number>(() => loadProgress()?.xp ?? 0);
  const [nudge, setNudge] = useState<string | null>(null);
  /**
   * Concept-mastery tally. A concept is added the first time its tag is
   * resolved on a *correct* graded answer. Used by the celebration card
   * (Wave B preview) and any future per-concept mastery surface.
   */
  const [conceptsMastered, setConceptsMastered] = useState<ConceptTag[]>([]);
  /**
   * The last chapter whose StageCard the student dismissed. Used to
   * derive `chapterTransitionPending` synchronously — whenever
   * `engine.currentChapter` drifts away from this value, the StageCard
   * shows.
   *
   * Initial value depends on how the lesson starts:
   *   - At the very first step (`hook_story`) — meaning the user just
   *     finished onboarding, or hit Start Over — we initialise to
   *     `null` so the hook chapter's StageCard fires too. The student
   *     should see "A Story — Tap to continue" the first time the
   *     rail mounts.
   *   - Mid-lesson resume (engine hydrated from saved progress past
   *     the first step) — we initialise to the current chapter so
   *     reloading the tab doesn't pop a "Welcome to Explore" card the
   *     student didn't ask for.
   */
  const [transitionDismissedChapter, setTransitionDismissedChapter] =
    useState<LessonStage | null>(() => {
      const eng = engineRef.current!;
      return eng.currentStep.id === "hook_story" ? null : eng.currentChapter;
    });
  /**
   * True while the check-retake overlay is up. Set when the check stage
   * resolves below the 4/5 bar; cleared by tapping the RetakeCheckCard.
   * The engine is rerouted to check_q1 at the same moment this flips
   * true, so dismissing the card reveals the fresh first question.
   */
  const [checkRetakePending, setCheckRetakePending] = useState<boolean>(false);
  /**
   * Per-question feedback for the check chapter. Set on every check
   * answer, cleared by a setTimeout in the submit handler so the
   * overlay shows for ~1.2s and then yields to the next question (or
   * the retake card, depending on the score at q5).
   */
  const [checkFeedback, setCheckFeedback] = useState<{ correct: boolean } | null>(null);
  const checkFeedbackTimerRef = useRef<number | null>(null);
  /**
   * Free-play override for the celebration screen. Off by default; flips
   * on when the student picks the "Show me harder fractions" option so
   * the right-panel workspace becomes a sandbox. Stays UI-only (the
   * engine is still parked at celebration).
   */
  const [celebrationFreePlay, setCelebrationFreePlay] = useState<boolean>(false);
  useEffect(() => {
    return () => {
      // Defensive: clear any pending feedback timer on unmount.
      if (checkFeedbackTimerRef.current !== null) {
        window.clearTimeout(checkFeedbackTimerRef.current);
        checkFeedbackTimerRef.current = null;
      }
    };
  }, []);

  // Persist lesson progress on every nav / mode / xp change.
  const navCountForPersist = engine.getState().history.length;
  useEffect(() => {
    saveProgress({
      currentStepId: engine.getState().currentStepId,
      mode,
      xp,
    });
  }, [navCountForPersist, mode, xp, engine]);

  // Idle nudge — fires once when the student has been on the current step
  // longer than 1.5× the script's authored `maxDurationSec`. Reset on
  // every lesson move. The message is stage-appropriate; the script
  // already pegs reasonable per-step budgets.
  useEffect(() => {
    setNudge(null);
    const step = engine.currentStep;
    const maxSec = step.maxDurationSec ?? 0;
    if (!maxSec) return;
    const ms = Math.round(maxSec * 1500); // 1.5× in ms
    const id = window.setTimeout(() => {
      const stage = step.stage;
      const message =
        stage === "exploration"
          ? "Try a different size block — what else could fit?"
          : stage === "formal"
            ? "Want a hint? It's okay to ask."
            : stage === "check"
              ? "Take your time. The blocks on the right can help you think."
              : "Take your time on this one.";
      setNudge(message);
    }, ms);
    return () => window.clearTimeout(id);
  }, [navCountForPersist, engine]);

  const state = engine.getState();

  /**
   * After a check answer, the engine's scripted transitions walk
   * check_q1..check_q5 and on into `celebration`. When that walk reaches
   * the end of the check stage, consult the CheckMachine:
   *
   *   - score ≥ 4/5  → leave the engine at celebration; outcome flips
   *                    to "passed" below and the lesson is done.
   *   - score < 4/5  → reroute the engine back to check_q1 and pop the
   *                    RetakeCheckCard. The student gets a fresh score
   *                    on the next pass. There is no terminal failure
   *                    outcome; retakes are unlimited.
   */
  const resolveCheckIfStageEnded = (answeredStepStage: LessonStage) => {
    if (answeredStepStage !== "check") return;
    if (engine.currentStep.id !== "celebration") return;
    const directive = engine.getCheckMachine().resolveStage();
    if (directive.kind === "retake-check") {
      setCheckRetakePending(true);
      engine.goToChapter("check", mode, { preserveCheckMachine: true });
    }
    // `finish` celebration: leave the engine; `outcome` below reflects it.
  };

  /**
   * Trigger the brief ✓ / ✘ overlay after a check answer. After ~1.2s,
   * the overlay clears and any stage-boundary resolution (retake or
   * celebration) runs. Keeping the resolution deferred means the retake
   * card doesn't pop simultaneously with the feedback for q5.
   */
  function flashCheckFeedback(correct: boolean, answeredStage: LessonStage) {
    setCheckFeedback({ correct });
    if (checkFeedbackTimerRef.current !== null) {
      window.clearTimeout(checkFeedbackTimerRef.current);
    }
    checkFeedbackTimerRef.current = window.setTimeout(() => {
      checkFeedbackTimerRef.current = null;
      setCheckFeedback(null);
      resolveCheckIfStageEnded(answeredStage);
      forceRender();
    }, 1200);
  }

  /** Add the current step's concept to the mastered set (idempotent). */
  function registerConceptMastery(stepId: string): void {
    const tag = tagFor(stepId);
    setConceptsMastered((prev) => (prev.includes(tag) ? prev : [...prev, tag]));
  }

  // CheckMachine only resolves to "celebration" — there is no terminal
  // failure outcome anymore (retakes are unlimited). The lesson is
  // "passed" once the CheckMachine resolves to celebration, OR the
  // engine sits at celebration without an unresolved check answer.
  //
  // `checkFeedback` gates the `state.complete` path so the engine's
  // brief stop at celebration between a wrong q5 answer and the
  // deferred retake routing does NOT flip outcome to "passed" for
  // 1.2s (which would also wrongly fire the lesson_complete SFX).
  const checkOutcome = engine.getCheckMachine().finalOutcome;
  const outcome: LessonOutcome =
    checkOutcome === "celebration"
      ? "passed"
      : state.complete && checkFeedback === null
        ? "passed"
        : "in-progress";

  /**
   * Synchronously derive whether a StageCard transition is pending. We
   * intentionally avoid a useEffect here — if we waited for an effect,
   * the tutor-audio hook in `ScriptedTutor` would already have fired
   * its play() for the new step by the time the pending flag flipped
   * (child effects commit before parent effects).
   */
  const chapterTransitionPending: LessonStage | null =
    engine.currentChapter !== transitionDismissedChapter
      ? engine.currentChapter
      : null;

  // Fire the lesson-complete chime once, the first time outcome flips to
  // "passed" — covers both the celebration-by-script path and the check
  // machine's celebration directive.
  const playedCompleteRef = useRef<boolean>(false);
  useEffect(() => {
    if (outcome === "passed" && !playedCompleteRef.current) {
      playedCompleteRef.current = true;
      playSfx("lesson_complete");
    }
  }, [outcome]);

  const value: LessonContextValue = {
    currentStep: engine.currentStep,
    feedback: state.feedback,
    nudge,
    complete: state.complete,
    xp,
    conceptTag: tagFor(engine.currentStep.id),
    conceptsMastered,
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
      if (result && step.stage === "check") {
        engine.getCheckMachine().recordResult(step.id, result.correct);
        // Flash the per-question feedback first; the stage-boundary
        // resolution (retake or celebration) is deferred until the
        // overlay clears so the student sees the result before any
        // re-routing happens.
        flashCheckFeedback(result.correct, step.stage);
      }
      if (result?.correct && result?.graded !== false) {
        setXp((v) => v + 1);
        registerConceptMastery(step.id);
      }
      forceRender();
    },
    confirmWorkspaceStep: () => {
      const step = engine.currentStep;
      const advanced = engine.confirmWorkspaceStep();
      if (advanced) {
        setXp((v) => v + 1);
        registerConceptMastery(step.id);
      }
      forceRender();
    },
    submitCheckWorkspace: () => {
      const step = engine.currentStep;
      const result = engine.submitCheckWorkspace();
      if (result && step.stage === "check") {
        engine.getCheckMachine().recordResult(step.id, result.correct);
        flashCheckFeedback(result.correct, step.stage);
      }
      if (result?.correct) {
        setXp((v) => v + 1);
        registerConceptMastery(step.id);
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
    chapterTransitionPending,
    dismissChapterTransition: () => {
      setTransitionDismissedChapter(engine.currentChapter);
    },
    checkRetakePending,
    dismissCheckRetake: () => setCheckRetakePending(false),
    checkFeedback,
    celebrationFreePlay,
    enterCelebrationFreePlay: () => setCelebrationFreePlay(true),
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
