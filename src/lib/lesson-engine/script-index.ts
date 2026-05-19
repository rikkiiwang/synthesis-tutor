/**
 * Script index — fast lookups over the static lesson script, plus validation.
 *
 * The lesson script (`lesson-script.ts`) is the authored content. This module
 * indexes it by step id and chapter, and provides the helpers the transition
 * engine relies on — notably `classifyTransition`, since `onIncorrect` is
 * sometimes a step id (branch) and sometimes inline feedback text.
 */
import {
  LESSON_STEPS,
  LESSON_CHAPTERS,
  type LessonStep,
  type LessonChapter,
  type LessonStage,
} from "@lesson-script";

/** Every step keyed by its id. */
export const stepById: Map<string, LessonStep> = new Map(
  LESSON_STEPS.map((step) => [step.id, step]),
);

/** Steps grouped by the chapter (stage) they belong to, in script order. */
export const stepsByChapter: Map<LessonStage, LessonStep[]> = (() => {
  const map = new Map<LessonStage, LessonStep[]>();
  for (const step of LESSON_STEPS) {
    const list = map.get(step.stage) ?? [];
    list.push(step);
    map.set(step.stage, list);
  }
  return map;
})();

/** Every chapter keyed by its id. */
export const chapterById: Map<LessonStage, LessonChapter> = new Map(
  LESSON_CHAPTERS.map((chapter) => [chapter.id, chapter]),
);

/** Look up a step by id. */
export function getStep(id: string): LessonStep | undefined {
  return stepById.get(id);
}

/** Look up a chapter by id. */
export function getChapter(id: LessonStage): LessonChapter | undefined {
  return chapterById.get(id);
}

/** All steps in a chapter, in script order. */
export function getChapterSteps(stage: LessonStage): LessonStep[] {
  return stepsByChapter.get(stage) ?? [];
}

/** Whether a step id exists in the script. */
export function isStepId(value: string): boolean {
  return stepById.has(value);
}

/**
 * Classify a transition value. `onCorrect` is always a step id, but
 * `onIncorrect` is overloaded in the script: a value that resolves to a real
 * step id is a branch target; anything else is inline feedback text shown
 * while the student stays on the current step.
 */
export function classifyTransition(value: string): "step" | "feedback" {
  return stepById.has(value) ? "step" : "feedback";
}

/** Result of validating a lesson script. */
export interface ScriptValidationResult {
  ok: boolean;
  errors: string[];
}

/**
 * Validate a lesson script: every step's `onCorrect` must resolve to a real
 * step id, and every chapter's `firstStepId` must exist. Parameterized so
 * tests can pass a deliberately broken script; defaults to the real script.
 */
export function validateScript(
  steps: LessonStep[] = LESSON_STEPS,
  chapters: LessonChapter[] = LESSON_CHAPTERS,
): ScriptValidationResult {
  const errors: string[] = [];
  const ids = new Set(steps.map((s) => s.id));

  for (const step of steps) {
    if (!ids.has(step.onCorrect)) {
      errors.push(
        `Step "${step.id}": onCorrect "${step.onCorrect}" is not a valid step id.`,
      );
    }
  }

  for (const chapter of chapters) {
    if (!ids.has(chapter.firstStepId)) {
      errors.push(
        `Chapter "${chapter.id}": firstStepId "${chapter.firstStepId}" is not a valid step id.`,
      );
    }
  }

  return { ok: errors.length === 0, errors };
}
