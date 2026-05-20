import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LessonProvider, useLesson } from "@/components/lesson/LessonProvider";
import { ScriptedTutor } from "@/components/lesson/ScriptedTutor";

/** A control to drive admin navigation in tests. */
function AdminNav() {
  const { setMode, goToChapter, mode } = useLesson();
  return (
    <div>
      <button data-testid="set-admin" onClick={() => setMode("admin")}>
        admin
      </button>
      <button
        data-testid="go-check"
        onClick={() => goToChapter("check")}
        disabled={mode !== "admin"}
      >
        check
      </button>
      <button
        data-testid="go-celebration"
        onClick={() => goToChapter("celebration")}
        disabled={mode !== "admin"}
      >
        celebrate
      </button>
    </div>
  );
}

function renderTutor() {
  return render(
    <LessonProvider>
      <AdminNav />
      <ScriptedTutor />
    </LessonProvider>,
  );
}

describe("ScriptedTutor — choice rendering", () => {
  it("renders the current prompt and one button per choice option", () => {
    renderTutor();
    expect(screen.getByTestId("tutor-prompt").textContent).toContain(
      "chocolate bar",
    );
    expect(screen.getByRole("button", { name: "Mia ate more" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leo ate more" })).toBeInTheDocument();
  });

  it("advances the step and clears the previous step's feedback on the new prompt", () => {
    renderTutor();
    fireEvent.click(screen.getByRole("button", { name: "Mia ate more" }));
    // hook_story (advanceRegardless) -> hook_setup
    expect(screen.getByTestId("tutor-prompt").textContent).toContain(
      "fraction blocks",
    );
    // After a transition, the previous step's option feedback must NOT
    // bleed onto the new step — the new prompt should render with an
    // empty feedback slot.
    expect(screen.getByTestId("feedback-message").textContent).toBe("");
  });
});

describe("ScriptedTutor — celebration", () => {
  it("swaps the celebration choices for a farewell after a tap", () => {
    renderTutor();
    fireEvent.click(screen.getByTestId("set-admin"));
    fireEvent.click(screen.getByTestId("go-celebration"));
    // Both option buttons render initially.
    expect(screen.getByTestId("celebration-option-done")).toBeInTheDocument();
    expect(screen.getByTestId("celebration-option-more")).toBeInTheDocument();
    // Tap "done" — buttons disappear, farewell replaces them.
    fireEvent.click(screen.getByTestId("celebration-option-done"));
    expect(screen.queryByTestId("celebration-option-done")).toBeNull();
    expect(screen.queryByTestId("celebration-option-more")).toBeNull();
    const farewell = screen.getByTestId("celebration-farewell");
    expect(farewell).toHaveAttribute("data-choice", "done");
    expect(farewell.textContent ?? "").toContain("Great work today");
  });

  it("uses a free-play farewell + flips the workspace flag when 'more' is tapped", () => {
    function FreePlayProbe() {
      const { celebrationFreePlay } = useLesson();
      return (
        <span data-testid="free-play">
          {celebrationFreePlay ? "yes" : "no"}
        </span>
      );
    }
    render(
      <LessonProvider>
        <AdminNav />
        <FreePlayProbe />
        <ScriptedTutor />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("set-admin"));
    fireEvent.click(screen.getByTestId("go-celebration"));
    expect(screen.getByTestId("free-play").textContent).toBe("no");
    fireEvent.click(screen.getByTestId("celebration-option-more"));
    const farewell = screen.getByTestId("celebration-farewell");
    expect(farewell).toHaveAttribute("data-choice", "more");
    // Copy points at the right-panel workspace (the actual unlocked
    // surface), and the Tutor handoff is a secondary mention.
    expect(farewell.textContent ?? "").toContain("blocks on the right");
    expect(screen.getByTestId("free-play").textContent).toBe("yes");
  });
});

describe("ScriptedTutor — numeric rendering", () => {
  it("renders the NumberPad for a numeric step and advances on OK", () => {
    renderTutor();
    fireEvent.click(screen.getByTestId("set-admin"));
    fireEvent.click(screen.getByTestId("go-check"));
    // check_q1 is numeric_input. Fractions in the prompt now render as
    // stacked <Fraction>, so probe by the aria-label rather than text.
    expect(
      screen.getByTestId("tutor-prompt").querySelector('[aria-label="1 over 3"]'),
    ).not.toBeNull();
    expect(screen.getByTestId("number-pad")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("numpad-key-3"));
    fireEvent.click(screen.getByTestId("numpad-key-ok"));
    // check_q1 -> check_q2 (multi_choice).
    expect(
      screen.getByTestId("tutor-prompt").querySelector('[aria-label="2 over 3"]'),
    ).not.toBeNull();
  });
});

describe("ScriptedTutor — workspace placeholder", () => {
  it("shows the workspace control with Continue disabled until satisfied", () => {
    render(
      <LessonProvider>
        <AdminNav />
        <ScriptedTutor />
      </LessonProvider>,
    );
    // Advance hook_story -> hook_setup -> explore_free_play (workspace_only).
    fireEvent.click(screen.getByRole("button", { name: "Mia ate more" }));
    fireEvent.click(screen.getByRole("button", { name: "Let's go!" }));
    expect(screen.getByTestId("workspace-pending")).toBeInTheDocument();
    // Without FractionWorld in the harness, workspaceSatisfied stays false
    // and Continue is disabled — the integration test exercises the real flow.
    expect(screen.getByTestId("workspace-continue")).toBeDisabled();
  });
});
