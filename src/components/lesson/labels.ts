/**
 * Learner-facing labels — friendlier rewrites of the chapter titles and a
 * few rail strings. The lesson-script.ts authored titles ("Hook", "Movement
 * Break", "Final Check") are accurate but read as adult labels; this map
 * is the one place we soften them for the child UI.
 *
 * Per `architecture-optimization.md` § *Tutor Rail*:
 *   > Replace internal labels with learner-facing language.
 */
import type { LessonStage } from "@lesson-script";

export const LEARNER_CHAPTER_LABEL: Record<LessonStage, string> = {
  hook: "A Story",
  exploration: "Explore",
  formal: "Patterns",
  break: "Stretch",
  check: "Show What You Know",
  celebration: "You Did It!",
};

export const LEARNER_CHAPTER_SUBTITLE: Record<LessonStage, string> = {
  hook: "A story to start",
  exploration: "Play with the blocks",
  formal: "Spot the patterns",
  break: "A quick movement break",
  check: "A few quick questions",
  celebration: "Way to go!",
};
