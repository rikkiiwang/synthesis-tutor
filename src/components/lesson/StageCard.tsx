"use client";

import { useEffect, useRef, useState } from "react";
import type { LessonStage } from "@lesson-script";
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
 * Mounting strategy: watches `currentChapter` for changes. The first
 * render after mount is suppressed (no banner for the chapter the lesson
 * starts in). After that, every chapter change pops the card.
 *
 * Tap-to-continue: the card requires an explicit tap. No auto-dismiss.
 */
export function StageCard() {
  const { currentChapter } = useLesson();
  const seenChapter = useRef<LessonStage | null>(null);
  const [pendingChapter, setPendingChapter] = useState<LessonStage | null>(
    null,
  );

  useEffect(() => {
    if (seenChapter.current === null) {
      // Initial mount — record but do not show the card.
      seenChapter.current = currentChapter;
      return;
    }
    if (seenChapter.current !== currentChapter) {
      seenChapter.current = currentChapter;
      setPendingChapter(currentChapter);
    }
  }, [currentChapter]);

  if (!pendingChapter) return null;

  return (
    <button
      type="button"
      className={styles.card}
      data-testid="stage-card"
      data-chapter={pendingChapter}
      aria-label={`Starting ${LEARNER_CHAPTER_LABEL[pendingChapter]}. Tap to continue.`}
      onClick={() => setPendingChapter(null)}
    >
      <span className={styles.label}>{LEARNER_CHAPTER_LABEL[pendingChapter]}</span>
      <span className={styles.subtitle}>
        {LEARNER_CHAPTER_SUBTITLE[pendingChapter]}
      </span>
      <span className={styles.hint}>Tap to continue</span>
    </button>
  );
}
