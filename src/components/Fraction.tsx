import styles from "./Fraction.module.css";

/**
 * Stacked fraction notation — numerator over a thin rule over denominator.
 * Render-only (no interaction). Inline-aligned so it sits cleanly inside
 * prose. Used in the bar labels on the fraction world and in lesson prompts
 * where a fraction was previously typed as plain "1/2".
 */
export function Fraction({
  n,
  d,
  size = "md",
  tone = "default",
}: {
  n: number;
  d: number;
  /** Visual scale. `sm` for inside a bar label, `md` for prompt prose,
   *  `lg` for headlines. */
  size?: "sm" | "md" | "lg";
  /** `default` uses the surrounding color; `inverse` flips to dark text
   *  for use on light-block backgrounds. */
  tone?: "default" | "inverse";
}) {
  return (
    <span
      className={`${styles.fraction} ${styles[size]} ${styles[tone]}`}
      aria-label={`${n} over ${d}`}
      role="math"
    >
      <span className={styles.num}>{n}</span>
      <span className={styles.bar} aria-hidden="true" />
      <span className={styles.den}>{d}</span>
    </span>
  );
}

/**
 * Render a prompt string with any "a/b" substrings replaced by a Fraction
 * component. Whole-number prefixes like "1 1/2" are preserved as text.
 *
 * Keeps a strict regex on `\d+/\d+` — anything not matching that pattern
 * stays as the original text (so "iPad-landscape" or "and/or" aren't
 * accidentally rendered as math).
 */
export function renderPromptText(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const re = /(\d+)\s*\/\s*(\d+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      parts.push(text.slice(last, m.index));
    }
    parts.push(
      <Fraction key={`f-${idx}`} n={Number(m[1])} d={Number(m[2])} size="md" />,
    );
    last = m.index + m[0].length;
    idx += 1;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
