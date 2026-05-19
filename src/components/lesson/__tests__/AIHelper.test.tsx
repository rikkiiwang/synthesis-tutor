import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AIHelper } from "@/components/lesson/AIHelper";
import { LessonProvider } from "@/components/lesson/LessonProvider";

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

  it("renders four pre-prompt chips", () => {
    render(
      <LessonProvider>
        <AIHelper />
      </LessonProvider>,
    );
    expect(screen.getByTestId("ai-chip-tell-more")).toBeInTheDocument();
    expect(screen.getByTestId("ai-chip-give-hint")).toBeInTheDocument();
    expect(screen.getByTestId("ai-chip-explain-other")).toBeInTheDocument();
    expect(screen.getByTestId("ai-chip-more-practice")).toBeInTheDocument();
  });

  it("appends a reply when a chip is tapped (canned fallback path)", async () => {
    render(
      <LessonProvider>
        <AIHelper />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("ai-chip-give-hint"));
    await waitFor(() => {
      const messages = screen.getByTestId("ai-messages");
      expect(messages.textContent).toContain("Give me a hint");
      expect(messages.textContent?.length ?? 0).toBeGreaterThan(20);
    });
  });
});
