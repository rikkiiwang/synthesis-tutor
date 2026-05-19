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

describe("ChapterNavigator", () => {
  it("renders every lesson chapter", () => {
    renderNavigator();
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
    expect(screen.getByTestId("chapter-hook")).toBeEnabled();
    expect(screen.getByTestId("chapter-formal")).toBeDisabled();
    expect(screen.getByTestId("chapter-check")).toBeDisabled();
  });

  it("unlocks every chapter in admin mode", () => {
    renderNavigator();
    fireEvent.click(screen.getByTestId("mode-toggle"));
    expect(screen.getByTestId("chapter-formal")).toBeEnabled();
    expect(screen.getByTestId("chapter-celebration")).toBeEnabled();
  });

  it("moves the engine when an allowed chapter is selected", () => {
    renderNavigator();
    fireEvent.click(screen.getByTestId("mode-toggle")); // -> admin
    fireEvent.click(screen.getByTestId("chapter-check"));
    expect(screen.getByTestId("current-chapter").textContent).toBe("check");
  });

  it("does not move the engine when a locked chapter is clicked", () => {
    renderNavigator();
    fireEvent.click(screen.getByTestId("chapter-formal")); // locked in student mode
    expect(screen.getByTestId("current-chapter").textContent).toBe("hook");
  });
});
