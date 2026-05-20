"use client";

import { useLesson } from "./LessonProvider";
import styles from "./StageCard.module.css";

/**
 * RetakeCheckCard — overlays the rail when the student finishes the
 * check chapter below the 4/5 bar. The LessonProvider has already
 * rerouted the engine back to check_q1 by the time this renders, so
 * tapping the card just dismisses the overlay and reveals the fresh
 * first question.
 *
 * Reuses StageCard.module.css for the look. The copy is intentionally
 * warm and short — no score callout, no "you failed" framing — so a
 * young student doesn't feel walled off from celebrating their effort.
 */
export function RetakeCheckCard() {
  const { checkRetakePending, dismissCheckRetake } = useLesson();
  if (!checkRetakePending) return null;

  return (
    <button
      type="button"
      className={styles.card}
      data-testid="retake-check-card"
      aria-label="Almost there. Let's try the check again. Tap to continue."
      onClick={dismissCheckRetake}
    >
      <span className={styles.label}>Almost there!</span>
      <span className={styles.subtitle}>
        You&rsquo;re close. Let&rsquo;s try the check one more time — you can do this.
      </span>
      <span className={styles.hint}>Tap to try again</span>
    </button>
  );
}
