import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FractionWorld } from "@/components/FractionWorld";
import { LessonProvider, useLesson } from "@/components/lesson/LessonProvider";

/**
 * Integration test for the validator ↔ engine wiring: arranging the expected
 * blocks in the Fraction World drives `workspaceSatisfied` on the lesson
 * engine, and a step change re-runs validation against a fresh workspace.
 */
function Harness() {
  const { setMode, goToChapter, currentStep, workspaceSatisfied } = useLesson();
  return (
    <div>
      <span data-testid="step">{currentStep.id}</span>
      <span data-testid="satisfied">{String(workspaceSatisfied)}</span>
      <button data-testid="admin" onClick={() => setMode("admin")}>
        admin
      </button>
      <button data-testid="go-explore" onClick={() => goToChapter("exploration")}>
        explore
      </button>
      <button data-testid="go-hook" onClick={() => goToChapter("hook")}>
        hook
      </button>
      <FractionWorld />
    </div>
  );
}

function renderHarness() {
  return render(
    <LessonProvider>
      <Harness />
    </LessonProvider>,
  );
}

describe("Fraction World ↔ lesson engine wiring", () => {
  it("satisfies a workspace step when the expected blocks are arranged", () => {
    renderHarness();
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("go-explore"));
    // explore_free_play — workspace_only, mustEqualFraction "1/1".
    expect(screen.getByTestId("step").textContent).toBe("explore_free_play");
    expect(screen.getByTestId("satisfied").textContent).toBe("false");

    // Place one whole block in the stage → stage sum is exactly 1/1.
    fireEvent.click(screen.getByTestId("tray-block-1"));
    fireEvent.click(screen.getByTestId("place-fraction-stage"));
    expect(screen.getByTestId("satisfied").textContent).toBe("true");
  });

  it("re-runs validation against a fresh workspace on a step change", () => {
    renderHarness();
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("go-explore"));
    fireEvent.click(screen.getByTestId("tray-block-1"));
    fireEvent.click(screen.getByTestId("place-fraction-stage"));
    expect(screen.getByTestId("satisfied").textContent).toBe("true");

    // Navigate away — the new step starts unsatisfied with a cleared workspace.
    fireEvent.click(screen.getByTestId("go-hook"));
    expect(screen.getByTestId("satisfied").textContent).toBe("false");
  });
});
