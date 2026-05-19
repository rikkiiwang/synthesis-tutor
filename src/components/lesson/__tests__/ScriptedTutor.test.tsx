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

  it("advances the step and shows feedback when a choice is clicked", () => {
    renderTutor();
    fireEvent.click(screen.getByRole("button", { name: "Mia ate more" }));
    // hook_story (advanceRegardless) -> hook_setup
    expect(screen.getByTestId("tutor-prompt").textContent).toContain(
      "fraction blocks",
    );
    expect(screen.getByTestId("feedback-message").textContent).toBeTruthy();
  });
});

describe("ScriptedTutor — numeric rendering", () => {
  it("renders a numeric field for a numeric step and advances on submit", () => {
    renderTutor();
    fireEvent.click(screen.getByTestId("set-admin"));
    fireEvent.click(screen.getByTestId("go-check"));
    // check_q1 is numeric_input.
    expect(screen.getByTestId("tutor-prompt").textContent).toContain("1/3");
    const input = screen.getByLabelText("Numeric answer");
    fireEvent.change(input, { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    // check_q1 -> check_q2 (multi_choice).
    expect(screen.getByTestId("tutor-prompt").textContent).toContain("2/3");
  });
});

describe("ScriptedTutor — workspace placeholder", () => {
  it("shows the workspace placeholder and can advance past a workspace step", () => {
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

    // The placeholder must not dead-end the lesson.
    fireEvent.click(screen.getByTestId("workspace-mark-done"));
    fireEvent.click(screen.getByTestId("workspace-continue"));
    expect(screen.getByTestId("tutor-prompt").textContent).not.toContain(
      "build a whole bar in 3 different ways",
    );
  });
});
