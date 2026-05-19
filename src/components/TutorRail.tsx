import styles from "./TutorRail.module.css";

/**
 * TutorRail — the left pane. Holds the scripted tutor (the graded core) and
 * the AI helper (secondary). Every part architecture.md assigns to the rail
 * is present here as a placeholder region; later key results add the logic.
 */
export function TutorRail() {
  return (
    <aside
      className={styles.rail}
      data-testid="tutor-rail"
      aria-label="Tutor rail"
    >
      <header
        className={styles.topBar}
        data-testid="rail-top-bar"
        aria-label="Lesson controls"
      >
        <button type="button" className={styles.iconButton} aria-label="Close lesson">
          ×
        </button>
        <div className={styles.profile} data-testid="student-profile">
          <span className={styles.avatar} aria-hidden="true">
            J
          </span>
          <span className={styles.profileName}>Janine</span>
        </div>
        <button type="button" className={styles.iconButton} aria-label="Pause lesson">
          ‖
        </button>
      </header>

      <nav
        className={styles.navigator}
        data-testid="chapter-navigator"
        aria-label="Chapter navigator"
      >
        <span className={styles.label}>Lesson</span>
        <span className={styles.navTitle}>Different Names, Same Amount</span>
        <span className={styles.chapterChip}>Explore ▾</span>
      </nav>

      <section
        className={styles.scriptedTutor}
        data-testid="scripted-tutor"
        aria-label="Scripted tutor"
      >
        <div className={styles.prompt} data-testid="tutor-prompt">
          The tutor&apos;s question will appear here.
        </div>
        <div
          className={styles.choiceButtons}
          data-testid="choice-buttons"
          aria-label="Answer choices"
        >
          <button type="button" className={styles.choice} disabled>
            Answer option
          </button>
        </div>
        <div className={styles.feedback} data-testid="feedback-message">
          Encouraging feedback will appear here.
        </div>
      </section>

      <section
        className={styles.aiHelper}
        data-testid="ai-helper"
        aria-label="AI helper"
      >
        <span className={styles.label}>Ask the Tutor</span>
        <div className={styles.chips}>
          <button type="button" className={styles.chip} disabled>
            Tell me more
          </button>
          <button type="button" className={styles.chip} disabled>
            Give me a hint
          </button>
          <button type="button" className={styles.chip} disabled>
            More practice
          </button>
        </div>
      </section>
    </aside>
  );
}
