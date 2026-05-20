"use client";

import { useLesson } from "./LessonProvider";
import {
  LEARNER_CHAPTER_LABEL,
  LEARNER_CHAPTER_SUBTITLE,
} from "./labels";
import styles from "./StageCard.module.css";

/**
 * StageCard — a tap-to-continue overlay that appears when the lesson
 * crosses a chapter boundary. Keeps a kid from feeling rushed between
 * "Hook → Exploration → Patterns → Check → Celebrate" — they get a small
 * breath before the next chapter's first prompt.
 *
 * The pending / dismissed state is owned by `LessonProvider` so the
 * tutor-audio hook can see it synchronously (we don't want the new
 * chapter's prompt to start speaking before the student dismisses the
 * card). Tap-to-continue: no auto-dismiss.
 */
export function StageCard() {
  const { chapterTransitionPending, dismissChapterTransition } = useLesson();
  if (!chapterTransitionPending) return null;
  const chapter = chapterTransitionPending;

  return (
    <button
      type="button"
      className={styles.card}
      data-testid="stage-card"
      data-chapter={chapter}
      aria-label={`Starting ${LEARNER_CHAPTER_LABEL[chapter]}. Tap to continue.`}
      onClick={dismissChapterTransition}
    >
      <span className={styles.label}>{LEARNER_CHAPTER_LABEL[chapter]}</span>
      <span className={styles.subtitle}>
        {LEARNER_CHAPTER_SUBTITLE[chapter]}
      </span>
      <span className={styles.hint}>Tap to continue</span>
    </button>
  );
}
