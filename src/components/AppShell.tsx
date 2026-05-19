import styles from "./AppShell.module.css";
import { TutorRail } from "./TutorRail";
import { FractionWorld } from "./FractionWorld";

/**
 * AppShell — the full-screen, iPad-landscape two-pane layout.
 *
 * Left: the Tutor Rail (scripted tutor + AI helper). Right: the Fraction
 * World (interactive manipulative). Later key results fill the placeholder
 * regions inside each pane.
 */
export function AppShell() {
  return (
    <div className={styles.shell} data-testid="app-shell">
      <TutorRail />
      <FractionWorld />
    </div>
  );
}
