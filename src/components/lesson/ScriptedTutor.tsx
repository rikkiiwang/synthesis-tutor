import styles from "./ScriptedTutor.module.css";

/**
 * ScriptedTutor — the scripted lesson area of the Tutor Rail: the tutor's
 * prompt, the answer/action controls, and the feedback message. Placeholder
 * for now; KR2 task 8 wires it to the lesson engine.
 */
export function ScriptedTutor() {
  return (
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
  );
}
