"use client";

import { useState } from "react";
import { Fraction } from "../Fraction";
import styles from "./NumberPad.module.css";

/**
 * NumberPad — a 3×4 on-rail numeric keypad. Replaces the iOS keyboard,
 * which would otherwise pop over the workspace on iPad for any numeric
 * or fraction input step.
 *
 * Two variants, switched by the `mode` prop:
 *   - `numeric`  — single integer answer (e.g. "How many eighths?").
 *   - `fraction` — two stacked input boxes (numerator over denominator).
 *
 * Submission is always explicit — the "OK" key calls `onSubmit` with the
 * current value(s). The pad never auto-advances on its own.
 */
type Field = "num" | "den";

export function NumberPad({
  mode,
  onSubmit,
  initialNumerator = "",
  initialDenominator = "",
  initialValue = "",
}: {
  mode: "numeric" | "fraction";
  onSubmit:
    | ((numerator: number, denominator: number) => void)
    | ((value: number) => void);
  initialNumerator?: string;
  initialDenominator?: string;
  initialValue?: string;
}) {
  const [numerator, setNumerator] = useState(initialNumerator);
  const [denominator, setDenominator] = useState(initialDenominator);
  const [value, setValue] = useState(initialValue);
  const [activeField, setActiveField] = useState<Field>("num");

  const press = (key: string) => {
    if (mode === "numeric") {
      if (key === "clr") setValue("");
      else if (key === "ok") {
        const n = Number(value);
        if (Number.isFinite(n) && value !== "") {
          (onSubmit as (v: number) => void)(n);
        }
      } else {
        setValue((prev) => (prev + key).slice(0, 4));
      }
      return;
    }

    if (key === "clr") {
      if (activeField === "num") setNumerator("");
      else setDenominator("");
      return;
    }
    if (key === "ok") {
      const n = Number(numerator);
      const d = Number(denominator);
      if (
        Number.isFinite(n) &&
        Number.isFinite(d) &&
        numerator !== "" &&
        denominator !== ""
      ) {
        (onSubmit as (n: number, d: number) => void)(n, d);
      }
      return;
    }
    // Digit input.
    if (activeField === "num") {
      setNumerator((prev) => {
        const next = (prev + key).slice(0, 3);
        return next;
      });
    } else {
      setDenominator((prev) => (prev + key).slice(0, 3));
    }
  };

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clr", "0", "ok"];

  return (
    <div className={styles.pad} data-testid="number-pad" data-mode={mode}>
      {mode === "numeric" ? (
        <div className={styles.displayRow}>
          <span
            className={styles.numericDisplay}
            data-testid="numpad-display"
            aria-label="Your answer"
          >
            {value || <span className={styles.placeholder}>—</span>}
          </span>
        </div>
      ) : (
        <div className={styles.fractionDisplay}>
          <button
            type="button"
            className={
              activeField === "num"
                ? `${styles.fractionField} ${styles.fractionFieldActive}`
                : styles.fractionField
            }
            data-testid="numpad-num"
            onClick={() => setActiveField("num")}
            aria-label="Numerator"
            aria-pressed={activeField === "num"}
          >
            {numerator || <span className={styles.placeholder}>—</span>}
          </button>
          <span className={styles.fractionBar} aria-hidden="true" />
          <button
            type="button"
            className={
              activeField === "den"
                ? `${styles.fractionField} ${styles.fractionFieldActive}`
                : styles.fractionField
            }
            data-testid="numpad-den"
            onClick={() => setActiveField("den")}
            aria-label="Denominator"
            aria-pressed={activeField === "den"}
          >
            {denominator || <span className={styles.placeholder}>—</span>}
          </button>
        </div>
      )}

      {mode === "fraction" &&
        numerator !== "" &&
        denominator !== "" ? (
        <div className={styles.preview} aria-hidden="true">
          <Fraction n={Number(numerator)} d={Number(denominator)} size="md" />
        </div>
      ) : null}

      <div className={styles.grid}>
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            data-testid={`numpad-key-${k}`}
            className={
              k === "ok"
                ? `${styles.key} ${styles.keyOk}`
                : k === "clr"
                  ? `${styles.key} ${styles.keyClear}`
                  : styles.key
            }
            onClick={() => press(k)}
          >
            {k === "ok" ? "OK" : k === "clr" ? "CLR" : k}
          </button>
        ))}
      </div>
    </div>
  );
}
