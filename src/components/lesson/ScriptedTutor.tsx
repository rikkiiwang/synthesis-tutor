"use client";

import { useState } from "react";
import { useLesson } from "./LessonProvider";
import styles from "./ScriptedTutor.module.css";

/**
 * ScriptedTutor — the scripted lesson area of the Tutor Rail. Renders the
 * current step's prompt, the matching answer controls, and the feedback
 * message, all driven by the lesson engine via `useLesson()`.
 */
export function ScriptedTutor() {
  const { currentStep, feedback } = useLesson();

  return (
    <section
      className={styles.scriptedTutor}
      data-testid="scripted-tutor"
      aria-label="Scripted tutor"
    >
      <div className={styles.prompt} data-testid="tutor-prompt">
        {currentStep.prompt}
      </div>
      <div
        className={styles.choiceButtons}
        data-testid="choice-buttons"
        aria-label="Answer choices"
      >
        <InteractionControls key={currentStep.id} />
      </div>
      <div className={styles.feedback} data-testid="feedback-message">
        {feedback ?? ""}
      </div>
    </section>
  );
}

/** Renders the answer controls for the current step's interaction kind. */
function InteractionControls() {
  const { currentStep, submitAnswer } = useLesson();
  const interaction = currentStep.interaction;

  switch (interaction.kind) {
    case "none":
      return (
        <button
          type="button"
          className={styles.choice}
          onClick={() => submitAnswer({ kind: "continue" })}
        >
          Continue
        </button>
      );

    case "choice":
      return (
        <>
          {interaction.options.map((option) => (
            <button
              key={option.id}
              type="button"
              className={styles.choice}
              onClick={() =>
                submitAnswer({ kind: "choice", optionId: option.id })
              }
            >
              {option.label}
            </button>
          ))}
        </>
      );

    case "multi_choice":
      return <MultiChoiceControl options={interaction.options} />;

    case "numeric_input":
      return <NumericControl placeholder={interaction.placeholder} />;

    case "fraction_input":
      return <FractionControl placeholder={interaction.placeholder} />;

    case "workspace_only":
    case "workspace_then_confirm":
      return <WorkspacePlaceholder />;
  }
}

function MultiChoiceControl({
  options,
}: {
  options: { id: string; label: string }[];
}) {
  const { submitAnswer } = useLesson();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={
            selected.has(option.id)
              ? `${styles.choice} ${styles.choiceSelected}`
              : styles.choice
          }
          aria-pressed={selected.has(option.id)}
          onClick={() => toggle(option.id)}
        >
          {option.label}
        </button>
      ))}
      <button
        type="button"
        className={styles.submit}
        onClick={() =>
          submitAnswer({ kind: "multi_choice", optionIds: [...selected] })
        }
      >
        Submit
      </button>
    </>
  );
}

function NumericControl({ placeholder }: { placeholder?: string }) {
  const { submitAnswer } = useLesson();
  const [value, setValue] = useState("");

  const submit = () => {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && value.trim() !== "") {
      submitAnswer({ kind: "numeric", value: parsed });
    }
  };

  return (
    <div className={styles.inputRow}>
      <input
        className={styles.input}
        type="number"
        inputMode="numeric"
        aria-label="Numeric answer"
        placeholder={placeholder ?? "Your answer"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button type="button" className={styles.submit} onClick={submit}>
        Submit
      </button>
    </div>
  );
}

function FractionControl({ placeholder }: { placeholder?: string }) {
  const { submitAnswer } = useLesson();
  const [numerator, setNumerator] = useState("");
  const [denominator, setDenominator] = useState("");

  const submit = () => {
    const n = Number(numerator);
    const d = Number(denominator);
    if (
      Number.isFinite(n) &&
      Number.isFinite(d) &&
      numerator.trim() !== "" &&
      denominator.trim() !== ""
    ) {
      submitAnswer({ kind: "fraction", numerator: n, denominator: d });
    }
  };

  return (
    <div className={styles.inputRow}>
      <input
        className={styles.fractionInput}
        type="number"
        inputMode="numeric"
        aria-label="Numerator"
        placeholder={placeholder ? placeholder.split("/")[0]?.trim() : "top"}
        value={numerator}
        onChange={(e) => setNumerator(e.target.value)}
      />
      <span className={styles.fractionSlash}>/</span>
      <input
        className={styles.fractionInput}
        type="number"
        inputMode="numeric"
        aria-label="Denominator"
        placeholder="bottom"
        value={denominator}
        onChange={(e) => setDenominator(e.target.value)}
      />
      <button type="button" className={styles.submit} onClick={submit}>
        Submit
      </button>
    </div>
  );
}

/**
 * Workspace-step rail UI. The Fraction World drives `workspaceSatisfied`
 * via real placement; this component just exposes the right rail control
 * for each workspace interaction kind:
 *   - non-check `workspace_only` → Continue, disabled until satisfied;
 *   - check `workspace_only` (check_q4) → Submit (one-shot, always
 *     available — an unsatisfied state scores wrong but still advances);
 *   - `workspace_then_confirm` → the confirm option buttons, each disabled
 *     until satisfied.
 */
function WorkspacePlaceholder() {
  const {
    currentStep,
    workspaceSatisfied,
    confirmWorkspaceStep,
    submitCheckWorkspace,
    submitAnswer,
  } = useLesson();
  const interaction = currentStep.interaction;
  const isCheckWorkspace = currentStep.stage === "check";

  return (
    <div className={styles.workspaceNote} data-testid="workspace-pending">
      <p>Arrange the fraction blocks in the workspace to continue.</p>

      {interaction.kind === "workspace_only" && isCheckWorkspace && (
        <button
          type="button"
          className={styles.submit}
          data-testid="workspace-submit"
          onClick={() => submitCheckWorkspace()}
        >
          Submit
        </button>
      )}

      {interaction.kind === "workspace_only" && !isCheckWorkspace && (
        <button
          type="button"
          className={styles.submit}
          data-testid="workspace-continue"
          disabled={!workspaceSatisfied}
          onClick={() => confirmWorkspaceStep()}
        >
          Continue
        </button>
      )}

      {interaction.kind === "workspace_then_confirm" &&
        interaction.options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={styles.choice}
            data-testid={`workspace-confirm-${option.id}`}
            disabled={!workspaceSatisfied}
            onClick={() =>
              submitAnswer({ kind: "choice", optionId: option.id })
            }
          >
            {option.label}
          </button>
        ))}
    </div>
  );
}
