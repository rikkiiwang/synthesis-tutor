import styles from "./ChapterNavigator.module.css";

/**
 * ChapterNavigator — the lesson workflow navigator in the Tutor Rail.
 * Placeholder for now; KR2 task 9 wires it to the lesson engine for
 * student/admin chapter navigation.
 */
export function ChapterNavigator() {
  return (
    <nav
      className={styles.navigator}
      data-testid="chapter-navigator"
      aria-label="Chapter navigator"
    >
      <span className={styles.label}>Lesson</span>
      <span className={styles.navTitle}>Different Names, Same Amount</span>
      <span className={styles.chapterChip}>Explore ▾</span>
    </nav>
  );
}
