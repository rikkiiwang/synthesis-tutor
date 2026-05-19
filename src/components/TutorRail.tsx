import styles from "./TutorRail.module.css";
import { ChapterNavigator } from "./lesson/ChapterNavigator";
import { ScriptedTutor } from "./lesson/ScriptedTutor";

/**
 * TutorRail — the left pane. Holds the scripted tutor (the graded core) and
 * the AI helper (secondary). The scripted-tutor and chapter-navigator regions
 * are their own components; later key results wire them to the lesson engine.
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

      <ChapterNavigator />

      <ScriptedTutor />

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
