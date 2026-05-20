import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { FractionWorld } from "@/components/FractionWorld";
import { LessonProvider, useLesson } from "@/components/lesson/LessonProvider";

/** Drives lesson navigation for tests (admin mode unlocks every chapter). */
function StepNav() {
  const { setMode, goToChapter } = useLesson();
  return (
    <div>
      <button data-testid="admin" onClick={() => setMode("admin")}>
        admin
      </button>
      <button data-testid="go-explore" onClick={() => goToChapter("exploration")}>
        explore
      </button>
      <button data-testid="go-formal" onClick={() => goToChapter("formal")}>
        formal
      </button>
    </div>
  );
}

function renderWorld() {
  return render(
    <LessonProvider>
      <StepNav />
      <FractionWorld />
    </LessonProvider>,
  );
}

/** Navigate to explore_free_play, where placement/split/combine are enabled. */
function gotoExplore() {
  fireEvent.click(screen.getByTestId("admin"));
  fireEvent.click(screen.getByTestId("go-explore"));
}

const stage = () => screen.getByTestId("fraction-stage");

describe("FractionWorld — rendering & gating", () => {
  it("renders the tray with six block types", () => {
    renderWorld();
    for (const den of [1, 2, 4, 6, 8, 10]) {
      expect(screen.getByTestId(`tray-block-${den}`)).toBeInTheDocument();
    }
  });

  it("disables all controls on a step with no enabled actions", () => {
    renderWorld(); // starts at hook_story, enabledActions: []
    expect(screen.getByTestId("tray-block-2")).toBeDisabled();
    expect(screen.getByTestId("action-split")).toBeDisabled();
    expect(screen.getByTestId("action-combine")).toBeDisabled();
  });

  it("enables placement and Split on the exploration step", () => {
    renderWorld();
    gotoExplore();
    expect(screen.getByTestId("tray-block-2")).toBeEnabled();
    expect(screen.getByTestId("action-split")).toBeEnabled();
  });
});

describe("FractionWorld — placement", () => {
  it("places an armed tray block into the stage when enabled", () => {
    renderWorld();
    gotoExplore();
    fireEvent.click(screen.getByTestId("tray-block-2"));
    fireEvent.click(stage());
    expect(within(stage()).getAllByTestId("ws-block")).toHaveLength(1);
  });

  it("places blocks into comparison lanes on a place_in_comparison step", () => {
    renderWorld();
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("go-formal")); // formal_q1
    fireEvent.click(screen.getByTestId("tray-block-2"));
    fireEvent.click(screen.getByTestId("comparison-lane-a"));
    expect(
      within(screen.getByTestId("comparison-lane-a")).getAllByTestId("ws-block"),
    ).toHaveLength(1);
  });

  it("hides the stage entirely on a step that only enables comparison placement", () => {
    renderWorld();
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("go-formal")); // formal_q1: only place_in_comparison
    // Stage isn't rendered, so it can't accidentally accept a placement.
    expect(screen.queryByTestId("fraction-stage")).toBeNull();
    // The comparison lanes are still present (and now in the prominent spot).
    expect(screen.getByTestId("comparison-lane-a")).toBeInTheDocument();
    expect(screen.getByTestId("comparison-lane-b")).toBeInTheDocument();
  });
});

describe("FractionWorld — split, combine, reset", () => {
  it("splits a selected 1/2 into two 1/4 blocks", () => {
    renderWorld();
    gotoExplore();
    fireEvent.click(screen.getByTestId("tray-block-2"));
    fireEvent.click(stage());
    fireEvent.click(within(stage()).getByTestId("ws-block")); // select
    fireEvent.click(screen.getByTestId("action-split"));
    expect(within(stage()).getAllByTestId("ws-block")).toHaveLength(2);
  });

  it("combines two selected equal blocks", () => {
    renderWorld();
    gotoExplore();
    fireEvent.click(screen.getByTestId("tray-block-4"));
    fireEvent.click(stage());
    fireEvent.click(screen.getByTestId("tray-block-4"));
    fireEvent.click(stage());
    const bars = within(stage()).getAllByTestId("ws-block");
    fireEvent.click(bars[0]);
    fireEvent.click(bars[1]);
    fireEvent.click(screen.getByTestId("action-combine"));
    expect(within(stage()).getAllByTestId("ws-block")).toHaveLength(1);
  });

  it("Reset clears placed blocks", () => {
    renderWorld();
    gotoExplore();
    fireEvent.click(screen.getByTestId("tray-block-4"));
    fireEvent.click(stage());
    fireEvent.click(screen.getByTestId("reset-workspace"));
    expect(within(stage()).queryAllByTestId("ws-block")).toHaveLength(0);
  });

  it("clears the workspace when the lesson moves to a new step", () => {
    renderWorld();
    gotoExplore();
    fireEvent.click(screen.getByTestId("tray-block-2"));
    fireEvent.click(stage());
    expect(within(stage()).getAllByTestId("ws-block")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("go-formal")); // step change to formal_q1
    // After navigation the Stage is hidden (formal_q1 only enables comparison).
    // The workspace has been reset — no ws-block exists anywhere.
    expect(screen.queryByTestId("fraction-stage")).toBeNull();
    expect(screen.queryAllByTestId("ws-block")).toHaveLength(0);
  });
});
