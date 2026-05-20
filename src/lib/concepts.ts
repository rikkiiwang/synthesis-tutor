/**
 * Concept-tag vocabulary for the fraction-equivalence lesson.
 *
 * One tag per lesson step. Tags are stable enough to power per-concept
 * mastery records, session summaries, and event-log aggregation without
 * forcing the script to be re-authored — the mapping lives here, not on
 * the lesson-script's `LessonStep` shape.
 *
 * Defined as a single canonical list so:
 *   - Anywhere we emit a `lesson_event`, the `concept_tag` field is
 *     non-junk (the gap.md item 3.1).
 *   - A future `ConceptMastery` table can index per-concept results.
 *   - The session-summary on celebration can group by tag.
 *
 * Source: `architecture-prep/architecture-optimization.md` §
 * *Concept Tag Vocabulary*.
 */

export type ConceptTag =
  | "whole_partitioning"
  | "fraction_naming"
  | "equivalence_concrete"
  | "equivalence_pattern"
  | "equivalence_numeric"
  | "equivalence_reasoning"
  | "equivalence_open";

/**
 * Step → tag mapping for every step in `lesson-script.ts`. Kept exhaustive
 * so a freshly-added step that isn't tagged here will fail the type check
 * after `tagFor` is updated.
 *
 * Rationale per tag (from architecture-optimization.md):
 *   - explore stage → `whole_partitioning` / `fraction_naming`
 *   - formal Q1, Q2, check_q4 → `equivalence_concrete`
 *   - formal Q3, check_q2, check_q3 → `equivalence_pattern`
 *   - formal Q4, check_q1 → `equivalence_numeric`
 *   - formal Q5 → `equivalence_reasoning`
 *   - check_q5 → `equivalence_open`
 * Hook / break / celebration steps don't carry concept assessment; they
 * fall to `whole_partitioning` as the most-generic ground tag, but the
 * engine should treat them as non-graded contributors (the engine's
 * existing `graded` flag handles this).
 */
export const STEP_CONCEPT_TAGS: Record<string, ConceptTag> = {
  // Hook (non-graded)
  hook_story: "whole_partitioning",
  hook_setup: "whole_partitioning",

  // Exploration
  explore_free_play: "whole_partitioning",
  explore_notice_halves: "fraction_naming",
  explore_noticing_question: "fraction_naming",

  // Formal (the "ladder")
  formal_q1: "equivalence_concrete",
  formal_q2: "equivalence_concrete",
  formal_q3: "equivalence_pattern",
  formal_q4: "equivalence_numeric",
  formal_q5: "equivalence_reasoning",

  // Break (non-graded)
  break_movement: "whole_partitioning",

  // Check
  check_q1: "equivalence_numeric",
  check_q2: "equivalence_pattern",
  check_q3: "equivalence_pattern",
  check_q4: "equivalence_concrete",
  check_q5: "equivalence_open",

  // Celebration (non-graded)
  celebration: "whole_partitioning",
};

/** Resolve a step id to its concept tag, with a safe fallback. */
export function tagFor(stepId: string): ConceptTag {
  return STEP_CONCEPT_TAGS[stepId] ?? "whole_partitioning";
}

/** Human-readable label for each concept — used by the session summary. */
export const CONCEPT_LABEL: Record<ConceptTag, string> = {
  whole_partitioning: "Partitioning a whole",
  fraction_naming: "Naming fractions",
  equivalence_concrete: "Concrete equivalence",
  equivalence_pattern: "Equivalence patterns",
  equivalence_numeric: "Numeric equivalence",
  equivalence_reasoning: "Reasoning about equivalence",
  equivalence_open: "Open-form equivalence",
};
