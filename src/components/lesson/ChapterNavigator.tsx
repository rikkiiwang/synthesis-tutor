"use client";

import { LESSON_CHAPTERS, LESSON_TITLE } from "@lesson-script";
import { useLesson } from "./LessonProvider";
import styles from "./ChapterNavigator.module.css";

/**
 * ChapterNavigator — the lesson workflow navigator in the Tutor Rail. Lists
 * the lesson chapters, highlights the current one, and supports a
 * student/admin mode toggle. Student mode locks chapters the learner has not
 * reached; admin mode unlocks every chapter for short demos.
 */
export function ChapterNavigator() {
  const { currentChapter, mode, setMode, goToChapter, canNavigateTo } =
    useLesson();

  return (
    <nav
      className={styles.navigator}
      data-testid="chapter-navigator"
      aria-label="Chapter navigator"
    >
      <div className={styles.header}>
        <span className={styles.label}>Lesson</span>
        <button
          type="button"
          className={styles.modeToggle}
          data-testid="mode-toggle"
          onClick={() => setMode(mode === "student" ? "admin" : "student")}
        >
          {mode === "admin" ? "Admin" : "Student"}
        </button>
      </div>

      <span className={styles.navTitle}>{LESSON_TITLE}</span>

      <ul className={styles.chapterList}>
        {LESSON_CHAPTERS.map((chapter) => {
          const isCurrent = chapter.id === currentChapter;
          const allowed = canNavigateTo(chapter.id);
          return (
            <li key={chapter.id}>
              <button
                type="button"
                data-testid={`chapter-${chapter.id}`}
                className={
                  isCurrent
                    ? `${styles.chapter} ${styles.chapterCurrent}`
                    : styles.chapter
                }
                disabled={!allowed}
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => goToChapter(chapter.id)}
              >
                {chapter.title}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
