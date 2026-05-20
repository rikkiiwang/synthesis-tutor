"use client";

import { useEffect, useRef } from "react";
import { LESSON_CHAPTERS, LESSON_TITLE } from "@lesson-script";
import { useLesson } from "./LessonProvider";
import { LEARNER_CHAPTER_LABEL } from "./labels";
import styles from "./ChapterNavigator.module.css";

/**
 * ChapterNavigator — the lesson workflow indicator in the Tutor Rail.
 *
 * Shows (in this order):
 *   - A progress ribbon (one dot per chapter) — quiet learner-facing UI.
 *   - The lesson title and current chapter heading.
 *   - The chapter list with student-mode locking (same gating as before).
 *   - A "Presenter" exit button — only when admin mode is active.
 *
 * Admin / presenter mode is reachable two ways:
 *   - `?mode=admin` in the URL (read once on mount), or
 *   - triple-tap on the lesson title (works on iPad without URL bar).
 *
 * The Student↔Admin toggle button is no longer shown to a student; entering
 * admin requires intent.
 */
export function ChapterNavigator() {
  const {
    currentChapter,
    completedChapters,
    mode,
    setMode,
    goToChapter,
    canNavigateTo,
  } = useLesson();

  // Read ?mode=admin on first mount so a presenter can land in admin mode
  // without poking through the UI.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "admin" && mode !== "admin") {
      setMode("admin");
    }
    // Only at mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Triple-tap on the lesson title escalates to admin. Useful when there's
  // no URL bar available on iPad in the demo.
  const tapTimes = useRef<number[]>([]);
  const onTitleClick = () => {
    const now = Date.now();
    tapTimes.current = [...tapTimes.current, now].filter((t) => now - t < 800);
    if (tapTimes.current.length >= 3) {
      tapTimes.current = [];
      setMode(mode === "admin" ? "student" : "admin");
    }
  };

  const currentIdx = LESSON_CHAPTERS.findIndex((c) => c.id === currentChapter);
  const currentTitle =
    LEARNER_CHAPTER_LABEL[currentChapter] ??
    LESSON_CHAPTERS[currentIdx]?.title ??
    "";

  return (
    <nav
      className={styles.navigator}
      data-testid="chapter-navigator"
      aria-label="Lesson progress"
    >
      {/* Lesson title strip — small, above the ribbon. Triple-tap escalates
          to admin mode, same as before; keeps test surface unchanged. */}
      <button
        type="button"
        className={styles.lessonTitle}
        onClick={onTitleClick}
        aria-label="Lesson title"
        data-testid="lesson-title"
      >
        {LESSON_TITLE}
      </button>

      {/* Progress ribbon — one dot per chapter. Past chapters get a filled
          dot, current is large + warm, future are dim. */}
      <ol
        className={styles.ribbon}
        data-testid="progress-ribbon"
        aria-label="Chapter progress"
      >
        {LESSON_CHAPTERS.map((chapter, idx) => {
          const isCurrent = chapter.id === currentChapter;
          const isPast =
            completedChapters.includes(chapter.id) || idx < currentIdx;
          return (
            <li
              key={chapter.id}
              className={
                isCurrent
                  ? `${styles.dot} ${styles.dotCurrent}`
                  : isPast
                    ? `${styles.dot} ${styles.dotPast}`
                    : styles.dot
              }
              aria-label={chapter.title}
              aria-current={isCurrent ? "step" : undefined}
              data-testid={`ribbon-dot-${chapter.id}`}
            />
          );
        })}
      </ol>

      {/* Chapter title sits immediately under the dots — the previous
          layout placed the lesson title between them, which created two
          rows of visual distance between the progress ribbon and "where
          am I right now?". */}
      <div className={styles.titleBlock}>
        <span className={styles.chapterTitle}>{currentTitle}</span>
        <span className={styles.chapterCount}>
          Chapter {currentIdx + 1} of {LESSON_CHAPTERS.length}
        </span>
      </div>

      {/* Chapter list — always present. Buttons gate on canNavigateTo so
          student mode keeps future chapters disabled. */}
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
                {LEARNER_CHAPTER_LABEL[chapter.id] ?? chapter.title}
              </button>
            </li>
          );
        })}
      </ul>

      {/* Presenter toggle — always present, but visually quiet in student
          mode (no Admin / Student label shouting at the learner). Triggers
          a state-only flip; the unlocked chapters become tappable above. */}
      <div
        className={
          mode === "admin"
            ? `${styles.presenter} ${styles.presenterActive}`
            : styles.presenter
        }
      >
        <span className={styles.presenterLabel}>
          {mode === "admin" ? "Presenter mode" : ""}
        </span>
        <button
          type="button"
          className={
            mode === "admin"
              ? `${styles.modeToggle} ${styles.modeToggleActive}`
              : styles.modeToggle
          }
          data-testid="mode-toggle"
          onClick={() => setMode(mode === "admin" ? "student" : "admin")}
          aria-label={
            mode === "admin" ? "Exit presenter mode" : "Open presenter mode"
          }
          title={
            mode === "admin" ? "Exit presenter mode" : "Open presenter mode"
          }
        >
          {mode === "admin" ? "Exit" : "⚙"}
        </button>
      </div>
    </nav>
  );
}
