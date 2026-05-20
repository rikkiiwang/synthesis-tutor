import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AIHelper } from "@/components/lesson/AIHelper";
import {
  LessonProvider,
  useLesson,
} from "@/components/lesson/LessonProvider";

/** Drives admin chapter jumps so tests can land on stages that show
 *  different chip subsets (exploration, formal, check). */
function Nav() {
  const { setMode, goToChapter } = useLesson();
  return (
    <>
      <button data-testid="admin" onClick={() => setMode("admin")}>
        admin
      </button>
      <button
        data-testid="to-exploration"
        onClick={() => goToChapter("exploration")}
      >
        exploration
      </button>
      <button
        data-testid="to-formal"
        onClick={() => goToChapter("formal")}
      >
        formal
      </button>
    </>
  );
}

describe("AIHelper", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    // Stub the API route to error so the canned fallback is exercised.
    globalThis.fetch = vi.fn(
      async () => new Response("oops", { status: 500 }),
    ) as unknown as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("shows only stage-permitted chips (hook → just 'Tell me more')", () => {
    render(
      <LessonProvider>
        <AIHelper />
      </LessonProvider>,
    );
    // Hook stage is intentionally narrow — only 'tell-more'.
    expect(screen.getByTestId("ai-chip-tell-more")).toBeInTheDocument();
    expect(screen.queryByTestId("ai-chip-give-hint")).toBeNull();
    expect(screen.queryByTestId("ai-chip-explain-other")).toBeNull();
    expect(screen.queryByTestId("ai-chip-more-practice")).toBeNull();
  });

  it("expands the chip set on exploration (hint + practice show up)", () => {
    render(
      <LessonProvider>
        <Nav />
        <AIHelper />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("to-exploration"));
    expect(screen.getByTestId("ai-chip-give-hint")).toBeInTheDocument();
    expect(screen.getByTestId("ai-chip-more-practice")).toBeInTheDocument();
  });

  it("appends a reply when a chip is tapped (canned fallback path)", async () => {
    render(
      <LessonProvider>
        <Nav />
        <AIHelper />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("to-exploration"));
    fireEvent.click(screen.getByTestId("ai-chip-give-hint"));
    await waitFor(() => {
      const messages = screen.getByTestId("ai-messages");
      expect(messages.textContent).toContain("Give me a hint");
      expect(messages.textContent?.length ?? 0).toBeGreaterThan(20);
    });
  });

  it("escalates the hint level on repeated taps (1 → 2 → 3)", async () => {
    render(
      <LessonProvider>
        <Nav />
        <AIHelper />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("to-exploration"));
    // First tap: still showing level 1 on the chip (changes AFTER the tap).
    expect(screen.getByTestId("hint-level").textContent).toContain("1/3");
    fireEvent.click(screen.getByTestId("ai-chip-give-hint"));
    await waitFor(() =>
      expect(screen.getByTestId("hint-level").textContent).toContain("2/3"),
    );
    fireEvent.click(screen.getByTestId("ai-chip-give-hint"));
    await waitFor(() =>
      expect(screen.getByTestId("hint-level").textContent).toContain("3/3"),
    );
  });

  it("does NOT render the Talk-to-Coach affordance", () => {
    render(
      <LessonProvider>
        <Nav />
        <AIHelper />
      </LessonProvider>,
    );
    // The Coach role was removed — Tutor now handles motivation inline.
    expect(screen.queryByTestId("ai-section-coach")).toBeNull();
    expect(screen.queryByTestId("ai-chip-coach-feel")).toBeNull();
    expect(screen.queryByTestId("ai-chip-coach-proud")).toBeNull();
    expect(screen.queryByTestId("ai-chip-coach-hard")).toBeNull();
  });

  it("rolls exchanges into a chapter-memory banner on chapter change", async () => {
    render(
      <LessonProvider>
        <Nav />
        <AIHelper />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("to-exploration"));
    // Tap a chip in Exploration so the chapter has at least one exchange.
    fireEvent.click(screen.getByTestId("ai-chip-give-hint"));
    await waitFor(() =>
      expect(screen.getByTestId("ai-messages").textContent ?? "").toContain(
        "Give me a hint",
      ),
    );
    // Jump to a new chapter — the visible log clears and a memory
    // banner appears summarising what we worked on in Explore.
    fireEvent.click(screen.getByTestId("to-formal"));
    await waitFor(() => {
      const banner = screen.queryByTestId("ai-chapter-memory");
      expect(banner).not.toBeNull();
      expect(banner!.textContent ?? "").toContain("Earlier this lesson");
      expect(banner!.textContent ?? "").toContain("Give me a hint");
    });
    // Visible exchange log resets for the new chapter.
    expect(
      screen.getByTestId("ai-messages").querySelectorAll("li").length,
    ).toBe(0);
  });

  it("sends a free-text question and appends the reply", async () => {
    render(
      <LessonProvider>
        <Nav />
        <AIHelper />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("to-exploration"));
    const input = screen.getByTestId("ai-input");
    const send = screen.getByTestId("ai-send");

    // Send is disabled until the input has content.
    expect(send).toBeDisabled();
    fireEvent.change(input, { target: { value: "Why are halves and quarters equal?" } });
    expect(send).toBeEnabled();

    fireEvent.click(send);
    await waitFor(() => {
      const messages = screen.getByTestId("ai-messages");
      expect(messages.textContent).toContain("Why are halves and quarters equal?");
      expect(messages.textContent?.length ?? 0).toBeGreaterThan(30);
    });
  });
});
