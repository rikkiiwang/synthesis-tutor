import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { ScriptedTutor } from "@/components/lesson/ScriptedTutor";
import { FractionWorld } from "@/components/FractionWorld";
import { LessonProvider, useLesson } from "@/components/lesson/LessonProvider";

/** Drives lesson navigation for the integration harness. */
function Nav() {
  const { setMode, goToChapter, currentStep } = useLesson();
  return (
    <div>
      <span data-testid="cur">{currentStep.id}</span>
      <button data-testid="admin" onClick={() => setMode("admin")}>
        admin
      </button>
      <button data-testid="go-explore" onClick={() => goToChapter("exploration")}>
        explore
      </button>
      <button data-testid="go-formal" onClick={() => goToChapter("formal")}>
        formal
      </button>
      <button data-testid="go-check" onClick={() => goToChapter("check")}>
        check
      </button>
    </div>
  );
}

function renderApp() {
  return render(
    <LessonProvider>
      <Nav />
      <ScriptedTutor />
      <FractionWorld />
    </LessonProvider>,
  );
}

describe("ScriptedTutor + FractionWorld — workspace flows", () => {
  it("non-check workspace_only: Continue gates on satisfaction, then advances", () => {
    renderApp();
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("go-explore"));
    expect(screen.getByTestId("cur").textContent).toBe("explore_free_play");

    // Continue is disabled while the workspace is unsatisfied.
    expect(screen.getByTestId("workspace-continue")).toBeDisabled();

    // Place a whole block in the stage → mustEqualFraction "1/1" → satisfied.
    fireEvent.click(screen.getByTestId("tray-block-1"));
    fireEvent.click(screen.getByTestId("place-fraction-stage"));
    expect(screen.getByTestId("workspace-continue")).toBeEnabled();

    fireEvent.click(screen.getByTestId("workspace-continue"));
    expect(screen.getByTestId("cur").textContent).toBe("explore_notice_halves");
  });

  it("workspace_then_confirm: confirm options gate on satisfaction", () => {
    renderApp();
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("go-formal")); // formal_q1
    expect(screen.getByTestId("cur").textContent).toBe("formal_q1");

    // Confirm choices are present but disabled before the workspace is satisfied.
    expect(screen.getByTestId("workspace-confirm-match")).toBeDisabled();

    // Arrange the proof: 1/2 in lane A, two 1/4 in lane B.
    fireEvent.click(screen.getByTestId("tray-block-2"));
    fireEvent.click(screen.getByTestId("place-comparison-lane-a"));
    fireEvent.click(screen.getByTestId("tray-block-4"));
    fireEvent.click(screen.getByTestId("place-comparison-lane-b"));
    fireEvent.click(screen.getByTestId("tray-block-4"));
    fireEvent.click(screen.getByTestId("place-comparison-lane-b"));

    expect(screen.getByTestId("workspace-confirm-match")).toBeEnabled();
    fireEvent.click(screen.getByTestId("workspace-confirm-match"));
    expect(screen.getByTestId("cur").textContent).toBe("formal_q2");
  });

  it("check_q4: Submit is always available and advances regardless", () => {
    renderApp();
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("go-check"));
    // Walk check_q1..q3 quickly so the engine reaches check_q4. The numeric
    // step is now driven by the NumberPad (no native input).
    fireEvent.click(screen.getByTestId("numpad-key-0"));
    fireEvent.click(screen.getByTestId("numpad-key-ok"));
    // check_q2 multi_choice — submit empty for wrong-but-advance behavior.
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    // check_q3 true/false — pick either.
    fireEvent.click(screen.getByRole("button", { name: "True" }));

    expect(screen.getByTestId("cur").textContent).toBe("check_q4");
    // Submit is available even when the workspace is unsatisfied (one-shot).
    expect(screen.getByTestId("workspace-submit")).toBeEnabled();
    fireEvent.click(screen.getByTestId("workspace-submit"));
    expect(screen.getByTestId("cur").textContent).toBe("check_q5");
  });
});
