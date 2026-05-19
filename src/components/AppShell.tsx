import styles from "./AppShell.module.css";
import { TutorRail } from "./TutorRail";
import { FractionWorld } from "./FractionWorld";
import { LessonProvider } from "./lesson/LessonProvider";

/**
 * AppShell — the full-screen, iPad-landscape two-pane layout.
 *
 * The whole shell is wrapped in `LessonProvider` so both the Tutor Rail
 * (scripted tutor + AI helper) and the Fraction World (manipulative) read
 * from one shared lesson engine.
 */
export function AppShell() {
  return (
    <LessonProvider>
      <div className={styles.shell} data-testid="app-shell">
        <TutorRail />
        <FractionWorld />
      </div>
    </LessonProvider>
  );
}
