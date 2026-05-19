import styles from "./FractionWorld.module.css";

/**
 * FractionWorld — the right pane, the largest and most visually important
 * part of the app. Holds the interactive fraction-bar manipulative. For now
 * it is a chalkboard-styled placeholder; the manipulative arrives in a later
 * key result.
 */
export function FractionWorld() {
  return (
    <main
      className={styles.world}
      data-testid="fraction-world"
      aria-label="Fraction world"
    >
      <div className={styles.placeholder} data-testid="fraction-stage">
        <p className={styles.placeholderTitle}>Fraction World</p>
        <p className={styles.placeholderText}>
          The interactive fraction bars will appear here.
        </p>
      </div>
    </main>
  );
}
