import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LessonProvider, useLesson } from "@/components/lesson/LessonProvider";
import { ChapterNavigator } from "@/components/lesson/ChapterNavigator";

/** Surfaces the current chapter for assertions. */
function ChapterProbe() {
  const { currentChapter } = useLesson();
  return <span data-testid="current-chapter">{currentChapter}</span>;
}

function renderNavigator() {
  return render(
    <LessonProvider>
      <ChapterNavigator />
      <ChapterProbe />
    </LessonProvider>,
  );
}

/** The chapter menu is collapsed by default — every test that needs to
 *  see the chapter buttons must open it first. */
function openMenu() {
  fireEvent.click(screen.getByTestId("chapter-menu-toggle"));
}

describe("ChapterNavigator", () => {
  it("keeps the chapter menu collapsed by default", () => {
    renderNavigator();
    // Dots are visible; chapter list is not in the tree yet.
    expect(screen.getByTestId("progress-ribbon")).toBeInTheDocument();
    expect(screen.queryByTestId("chapter-menu")).toBeNull();
    expect(screen.queryByTestId("chapter-hook")).toBeNull();
  });

  it("expands the menu when a ribbon dot is tapped", () => {
    renderNavigator();
    fireEvent.click(screen.getByTestId("ribbon-dot-hook"));
    expect(screen.getByTestId("chapter-menu")).toBeInTheDocument();
    expect(screen.getByTestId("chapter-hook")).toBeInTheDocument();
  });

  it("renders every lesson chapter once the menu is open", () => {
    renderNavigator();
    openMenu();
    for (const id of [
      "hook",
      "exploration",
      "formal",
      "break",
      "check",
      "celebration",
    ]) {
      expect(screen.getByTestId(`chapter-${id}`)).toBeInTheDocument();
    }
  });

  it("locks future chapters in student mode", () => {
    renderNavigator();
    openMenu();
    expect(screen.getByTestId("chapter-hook")).toBeEnabled();
    expect(screen.getByTestId("chapter-formal")).toBeDisabled();
    expect(screen.getByTestId("chapter-check")).toBeDisabled();
  });

  it("unlocks every chapter in admin mode", () => {
    renderNavigator();
    fireEvent.click(screen.getByTestId("mode-toggle"));
    openMenu();
    expect(screen.getByTestId("chapter-formal")).toBeEnabled();
    expect(screen.getByTestId("chapter-celebration")).toBeEnabled();
  });

  it("moves the engine when an allowed chapter is selected and collapses the menu", () => {
    renderNavigator();
    fireEvent.click(screen.getByTestId("mode-toggle")); // -> admin
    openMenu();
    fireEvent.click(screen.getByTestId("chapter-check"));
    expect(screen.getByTestId("current-chapter").textContent).toBe("check");
    // Menu auto-closes after a jump.
    expect(screen.queryByTestId("chapter-menu")).toBeNull();
  });

  it("does not move the engine when a locked chapter is clicked", () => {
    renderNavigator();
    openMenu();
    fireEvent.click(screen.getByTestId("chapter-formal")); // locked in student mode
    expect(screen.getByTestId("current-chapter").textContent).toBe("hook");
  });
});
