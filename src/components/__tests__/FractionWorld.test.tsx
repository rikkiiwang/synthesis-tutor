import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { FractionWorld } from "@/components/FractionWorld";
import { LessonProvider, useLesson } from "@/components/lesson/LessonProvider";

/** Drives a lesson step change for tests. */
function StepNav() {
  const { setMode, goToChapter } = useLesson();
  return (
    <div>
      <button data-testid="admin" onClick={() => setMode("admin")}>
        admin
      </button>
      <button data-testid="go-formal" onClick={() => goToChapter("formal")}>
        formal
      </button>
    </div>
  );
}

/** FractionWorld reads the lesson context, so it renders inside a provider. */
function renderWorld() {
  return render(
    <LessonProvider>
      <StepNav />
      <FractionWorld />
    </LessonProvider>,
  );
}

describe("FractionWorld", () => {
  it("renders the tray with six block types", () => {
    renderWorld();
    for (const den of [1, 2, 4, 6, 8, 10]) {
      expect(screen.getByTestId(`tray-block-${den}`)).toBeInTheDocument();
    }
  });

  it("places an armed tray block into the stage", () => {
    renderWorld();
    fireEvent.click(screen.getByTestId("tray-block-2")); // arm 1/2
    fireEvent.click(screen.getByTestId("fraction-stage"));
    const stage = screen.getByTestId("fraction-stage");
    expect(within(stage).getAllByTestId("ws-block")).toHaveLength(1);
  });

  it("places armed blocks into comparison lanes A and B", () => {
    renderWorld();
    fireEvent.click(screen.getByTestId("tray-block-2"));
    fireEvent.click(screen.getByTestId("comparison-lane-a"));
    fireEvent.click(screen.getByTestId("tray-block-4"));
    fireEvent.click(screen.getByTestId("comparison-lane-b"));

    expect(
      within(screen.getByTestId("comparison-lane-a")).getAllByTestId("ws-block"),
    ).toHaveLength(1);
    expect(
      within(screen.getByTestId("comparison-lane-b")).getAllByTestId("ws-block"),
    ).toHaveLength(1);
  });

  it("does nothing when a drop target is tapped with no armed block", () => {
    renderWorld();
    fireEvent.click(screen.getByTestId("fraction-stage"));
    expect(
      within(screen.getByTestId("fraction-stage")).queryAllByTestId("ws-block"),
    ).toHaveLength(0);
  });

  it("clears placed blocks when Reset is tapped", () => {
    renderWorld();
    fireEvent.click(screen.getByTestId("tray-block-4"));
    fireEvent.click(screen.getByTestId("fraction-stage"));
    expect(
      within(screen.getByTestId("fraction-stage")).getAllByTestId("ws-block"),
    ).toHaveLength(1);
    fireEvent.click(screen.getByTestId("reset-workspace"));
    expect(
      within(screen.getByTestId("fraction-stage")).queryAllByTestId("ws-block"),
    ).toHaveLength(0);
  });

  it("clears the workspace when the lesson moves to a new step", () => {
    renderWorld();
    fireEvent.click(screen.getByTestId("tray-block-2"));
    fireEvent.click(screen.getByTestId("fraction-stage"));
    expect(
      within(screen.getByTestId("fraction-stage")).getAllByTestId("ws-block"),
    ).toHaveLength(1);

    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("go-formal")); // step change

    expect(
      within(screen.getByTestId("fraction-stage")).queryAllByTestId("ws-block"),
    ).toHaveLength(0);
  });
});
