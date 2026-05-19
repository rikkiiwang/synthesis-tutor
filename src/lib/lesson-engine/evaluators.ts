/**
 * Answer evaluators — pure functions that score a student's answer against a
 * lesson step. No engine state, no DOM. The transition engine consumes the
 * `AnswerResult` to decide branching.
 */
import type { LessonStep, LessonOption } from "@lesson-script";

export interface AnswerResult {
  /** Whether the answer was correct. Meaningful only when `graded` is true. */
  correct: boolean;
  /**
   * Whether the step is graded. `false` for pure-advance steps
   * (`advanceRegardless`, or a step with no correct option at all) — the
   * transition engine then advances without consulting `correct`.
   */
  graded: boolean;
  /** Per-option feedback from the script, when the chosen option carries it. */
  optionFeedback?: string;
}

/** A choice/workspace_then_confirm step exposes selectable options. */
function getOptions(step: LessonStep): LessonOption[] {
  const interaction = step.interaction;
  if (
    interaction.kind === "choice" ||
    interaction.kind === "multi_choice" ||
    interaction.kind === "workspace_then_confirm"
  ) {
    return interaction.options;
  }
  return [];
}

/** A step is graded when at least one of its options is marked correct. */
function hasCorrectOption(options: LessonOption[]): boolean {
  return options.some((o) => o.isCorrect === true);
}

/**
 * Evaluate a single-select `choice` step.
 *
 * A step with `advanceRegardless`, or with no correct option defined at all
 * (a pure continuation step such as `hook_setup`), is ungraded and always
 * advances. Otherwise only an option marked `isCorrect` is correct — unlabeled
 * distractors count wrong.
 */
export function evaluateChoice(
  step: LessonStep,
  selectedOptionId: string,
): AnswerResult {
  const options = getOptions(step);
  const selected = options.find((o) => o.id === selectedOptionId);
  const optionFeedback = selected?.feedback;

  const advanceRegardless =
    step.interaction.kind === "choice" &&
    step.interaction.advanceRegardless === true;

  if (advanceRegardless || !hasCorrectOption(options)) {
    return { correct: true, graded: false, optionFeedback };
  }

  return {
    correct: selected?.isCorrect === true,
    graded: true,
    optionFeedback,
  };
}

/**
 * Evaluate a `multi_choice` step: correct iff the selected set is exactly the
 * set of options marked `isCorrect`.
 */
export function evaluateMultiChoice(
  step: LessonStep,
  selectedOptionIds: string[],
): AnswerResult {
  const options = getOptions(step);
  const correctIds = new Set(
    options.filter((o) => o.isCorrect === true).map((o) => o.id),
  );
  const selectedIds = new Set(selectedOptionIds);

  const sameSize = correctIds.size === selectedIds.size;
  const allMatch = [...selectedIds].every((id) => correctIds.has(id));

  return { correct: sameSize && allMatch, graded: true };
}

/** Evaluate a `numeric_input` step: correct iff the value matches exactly. */
export function evaluateNumeric(
  step: LessonStep,
  value: number,
): AnswerResult {
  if (step.interaction.kind !== "numeric_input") {
    return { correct: false, graded: true };
  }
  return {
    correct: value === step.interaction.expectedValue,
    graded: true,
  };
}

/**
 * Evaluate a `fraction_input` step: correct iff the entered fraction is
 * equivalent to the target (cross-multiplication). A zero denominator is
 * invalid.
 */
export function evaluateFraction(
  step: LessonStep,
  numerator: number,
  denominator: number,
): AnswerResult {
  if (step.interaction.kind !== "fraction_input") {
    return { correct: false, graded: true };
  }
  if (denominator === 0 || !Number.isFinite(numerator) || !Number.isFinite(denominator)) {
    return { correct: false, graded: true };
  }
  const target = step.interaction.expectedEquivalentTo;
  // a/b == c/d  <=>  a*d == c*b
  const correct = numerator * target.denominator === target.numerator * denominator;
  return { correct, graded: true };
}
