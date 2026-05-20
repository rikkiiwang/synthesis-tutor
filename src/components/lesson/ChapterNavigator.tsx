"use client";

import { useEffect, useRef, useState } from "react";
import { LESSON_CHAPTERS, LESSON_TITLE } from "@lesson-script";
import { useLesson } from "./LessonProvider";
import { LEARNER_CHAPTER_LABEL } from "./labels";
import styles from "./ChapterNavigator.module.css";

/**
 * ChapterNavigator — the lesson workflow indicator in the Tutor Rail.
 *
 * Shows (in this order):
 *   - A progress ribbon (one dot per chapter) — tappable. Each dot is a
 *     button: tap one to open an inline chapter-name menu that lets the
 *     student jump to any unlocked chapter.
 *   - The lesson title and current chapter heading.
 *   - A discreet "Presenter" gear button.
 *
 * The standalone chapter list that previously sat under the title is gone
 * — the user found the always-visible list noisy, so chapter navigation
 * now lives behind the ribbon. Same testids stay on the chapter buttons
 * (which are now inside the popover) so the e2e suite and admin smoke
 * tests keep working.
 *
 * Admin / presenter mode is reachable two ways:
 *   - `?mode=admin` in the URL (read once on mount), or
 *   - triple-tap on the lesson title (works on iPad without URL bar).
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
  // The chapter menu is collapsed by default — tapping any dot opens it,
  // tapping a chapter (or the dot again) closes it. Auto-collapse on
  // navigation so the menu doesn't linger.
  const [menuOpen, setMenuOpen] = useState<boolean>(false);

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

      {/* Progress ribbon — one dot per chapter, each a button that toggles
          the inline chapter menu. Past chapters get a filled dot, current
          is large + warm, future are dim. */}
      <ul
        className={styles.ribbon}
        data-testid="progress-ribbon"
        aria-label="Chapter progress"
      >
        {LESSON_CHAPTERS.map((chapter, idx) => {
          const isCurrent = chapter.id === currentChapter;
          const isPast =
            completedChapters.includes(chapter.id) || idx < currentIdx;
          return (
            <li key={chapter.id} className={styles.dotItem}>
              <button
                type="button"
                className={
                  isCurrent
                    ? `${styles.dot} ${styles.dotCurrent}`
                    : isPast
                      ? `${styles.dot} ${styles.dotPast}`
                      : styles.dot
                }
                aria-label={`${chapter.title} — tap to open chapter menu`}
                aria-current={isCurrent ? "step" : undefined}
                aria-expanded={menuOpen}
                data-testid={`ribbon-dot-${chapter.id}`}
                onClick={() => setMenuOpen((open) => !open)}
              />
            </li>
          );
        })}
      </ul>

      {/* Chapter title sits immediately under the dots. The chapter
          count + a tiny "chapters ▾" affordance share the row so the
          student knows the dots are interactive. */}
      <div className={styles.titleBlock}>
        <span className={styles.chapterTitle}>{currentTitle}</span>
        <button
          type="button"
          className={styles.chapterCount}
          data-testid="chapter-menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="chapter-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          Chapter {currentIdx + 1} of {LESSON_CHAPTERS.length}{" "}
          <span aria-hidden="true">{menuOpen ? "▴" : "▾"}</span>
        </button>
      </div>

      {/* Inline chapter menu — only visible when the student opens it.
          Each button gates on canNavigateTo so student mode keeps future
          chapters disabled. Auto-collapses on navigation. */}
      {menuOpen ? (
        <ul
          id="chapter-menu"
          className={styles.chapterList}
          data-testid="chapter-menu"
          role="menu"
        >
          {LESSON_CHAPTERS.map((chapter) => {
            const isCurrent = chapter.id === currentChapter;
            const allowed = canNavigateTo(chapter.id);
            return (
              <li key={chapter.id} role="none">
                <button
                  type="button"
                  data-testid={`chapter-${chapter.id}`}
                  role="menuitem"
                  className={
                    isCurrent
                      ? `${styles.chapter} ${styles.chapterCurrent}`
                      : styles.chapter
                  }
                  disabled={!allowed}
                  aria-current={isCurrent ? "step" : undefined}
                  onClick={() => {
                    goToChapter(chapter.id);
                    setMenuOpen(false);
                  }}
                >
                  {LEARNER_CHAPTER_LABEL[chapter.id] ?? chapter.title}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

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
