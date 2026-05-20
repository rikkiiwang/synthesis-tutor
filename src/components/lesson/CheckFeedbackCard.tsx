"use client";

import { useLesson } from "./LessonProvider";
import styles from "./CheckFeedbackCard.module.css";

/**
 * CheckFeedbackCard — brief ✓ / ✘ overlay that appears for ~1.2s after
 * each check-chapter answer. Auto-dismisses; the LessonProvider owns
 * the timer. Trust-building per-question feedback that addresses the
 * "I'm sure I got that right" confusion when the retake card pops at
 * the end of a five-question check pass.
 *
 * Deliberately content-free — just right or wrong + a short word. No
 * leaking of the correct answer, no remediation hint here (the check
 * machine handles the retake path).
 */
export function CheckFeedbackCard() {
  const { checkFeedback } = useLesson();
  if (!checkFeedback) return null;
  const { correct } = checkFeedback;

  return (
    <div
      className={
        correct
          ? `${styles.card} ${styles.cardCorrect}`
          : `${styles.card} ${styles.cardIncorrect}`
      }
      data-testid="check-feedback-card"
      data-correct={correct ? "true" : "false"}
      role="status"
      aria-live="polite"
    >
      <span className={styles.icon} aria-hidden="true">
        {correct ? "✓" : "✘"}
      </span>
      <span className={styles.label}>
        {correct ? "Correct!" : "Not this time"}
      </span>
    </div>
  );
}
