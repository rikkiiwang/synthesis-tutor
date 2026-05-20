"use client";

import { useState } from "react";
import { useLesson } from "./LessonProvider";
import { NumberPad } from "./NumberPad";
import { renderPromptText } from "../Fraction";
import { useTutorAudio } from "@/lib/audio/use-tutor-audio";
import styles from "./ScriptedTutor.module.css";

/**
 * Derive a "question N of 5" counter for the numbered formal + check
 * questions. Returns null on non-numbered steps (intros, transitions,
 * exploration, hook, celebration), so the pill only shows where it
 * actually adds information.
 */
function questionCounter(
  stepId: string,
): { index: number; total: number } | null {
  const m = /^(formal|check)_q(\d)$/.exec(stepId);
  if (!m) return null;
  return { index: Number(m[2]), total: 5 };
}

/**
 * ScriptedTutor — the scripted lesson area of the Tutor Rail. Renders the
 * current step's prompt, the matching answer controls, and the feedback
 * message, all driven by the lesson engine via `useLesson()`.
 */
export function ScriptedTutor() {
  const { currentStep, feedback, nudge, chapterTransitionPending } = useLesson();
  // Auto-play the per-step ElevenLabs mp3 on every step change. The mp3s
  // are produced offline by `npm run generate-audio`; missing files fail
  // silent (no error UI, just no voice). While a chapter transition is
  // pending (the StageCard overlay is up), defer playback so the next
  // prompt doesn't start speaking under the card.
  const { muted, toggleMuted } = useTutorAudio(currentStep.id, {
    paused: chapterTransitionPending !== null,
  });

  const counter = questionCounter(currentStep.id);

  return (
    <section
      className={styles.scriptedTutor}
      data-testid="scripted-tutor"
      aria-label="Scripted tutor"
    >
      <div className={styles.promptHeader}>
        {counter ? (
          <span
            className={styles.counterPill}
            data-testid="question-counter"
            aria-label={`Question ${counter.index} of ${counter.total}`}
          >
            Step {counter.index} of {counter.total}
          </span>
        ) : (
          <span aria-hidden="true" />
        )}
        <button
          type="button"
          className={styles.voiceToggle}
          data-testid="tutor-voice-toggle"
          aria-pressed={!muted}
          aria-label={muted ? "Turn on tutor voice" : "Turn off tutor voice"}
          title={muted ? "Tutor voice off" : "Tutor voice on"}
          onClick={toggleMuted}
        >
          {muted ? "🔇" : "🔊"}
        </button>
      </div>
      <div className={styles.prompt} data-testid="tutor-prompt">
        {renderPromptText(currentStep.prompt)}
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
      {nudge ? (
        <div
          className={styles.nudge}
          data-testid="idle-nudge"
          aria-live="polite"
        >
          {nudge}
        </div>
      ) : null}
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
      // Celebration is terminal — its onCorrect self-loops, so a normal
      // choice render would leave the buttons looking unresponsive. Hand
      // off to a dedicated control that swaps in a closing message.
      if (currentStep.id === "celebration") {
        return <CelebrationChoice options={interaction.options} />;
      }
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

function NumericControl({ placeholder: _placeholder }: { placeholder?: string }) {
  const { submitAnswer } = useLesson();
  return (
    <NumberPad
      mode="numeric"
      onSubmit={((value: number) =>
        submitAnswer({ kind: "numeric", value })) as (value: number) => void}
    />
  );
}

function FractionControl({ placeholder: _placeholder }: { placeholder?: string }) {
  const { submitAnswer } = useLesson();
  return (
    <NumberPad
      mode="fraction"
      onSubmit={((n: number, d: number) =>
        submitAnswer({
          kind: "fraction",
          numerator: n,
          denominator: d,
        })) as (n: number, d: number) => void}
    />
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

  // Surface a small gentle nudge while the workspace isn't yet satisfied
  // so the disabled state is explained, not just dimmed.
  const hint = !workspaceSatisfied ? (
    <p className={styles.workspaceHint} aria-live="polite">
      The button lights up when the blocks match the goal.
    </p>
  ) : null;

  return (
    <div className={styles.workspaceNote} data-testid="workspace-pending">
      <p>
        Build it with the blocks on the right. This button turns on when
        it&rsquo;s ready.
      </p>
      {hint}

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

/**
 * Celebration choice — the lesson's terminal step. Its `onCorrect`
 * self-loops, so a regular choice button would leave the user tapping
 * with no visible response. Instead, this control records the tap
 * locally and swaps the buttons for a short farewell keyed to which
 * option was chosen. The engine still receives the submit (so xp /
 * concept tally don't silently miss it) but the visible UI is owned
 * by this component.
 */
function CelebrationChoice({
  options,
}: {
  options: { id: string; label: string }[];
}) {
  const { submitAnswer, enterCelebrationFreePlay } = useLesson();
  const [chosen, setChosen] = useState<string | null>(null);

  if (chosen !== null) {
    const message =
      chosen === "more"
        ? "The blocks on the right are yours now — split, combine, build any fraction you can think of. The Tutor is right here in the chat below if you want to ask anything."
        : "Great work today! You learned that the same amount can wear different names. See you next time! 🎉";
    return (
      <div
        className={styles.celebrationFarewell}
        data-testid="celebration-farewell"
        data-choice={chosen}
        role="status"
        aria-live="polite"
      >
        {message}
      </div>
    );
  }

  return (
    <>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={styles.choice}
          data-testid={`celebration-option-${option.id}`}
          onClick={() => {
            setChosen(option.id);
            submitAnswer({ kind: "choice", optionId: option.id });
            if (option.id === "more") {
              // Unlock the right-panel workspace so the farewell copy
              // actually delivers on the "blocks on the right are yours"
              // promise. Done as a UI-only override; the engine stays
              // parked at celebration.
              enterCelebrationFreePlay();
            }
          }}
        >
          {option.label}
        </button>
      ))}
    </>
  );
}
