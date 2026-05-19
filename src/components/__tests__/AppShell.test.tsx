import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { AppShell } from "@/components/AppShell";

// AppShell gates on a stored profile; pre-seed it so tests render the rail.
beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem(
    "synthesis-tutor:profile:v1",
    JSON.stringify({ name: "Test", avatar: "🦊" }),
  );
});

describe("AppShell", () => {
  it("renders the Tutor Rail and every region architecture.md assigns to it", async () => {
    render(<AppShell />);
    await waitFor(() => expect(screen.getByTestId("tutor-rail")).toBeInTheDocument());
    expect(screen.getByTestId("tutor-rail")).toBeInTheDocument();
    expect(screen.getByTestId("rail-top-bar")).toBeInTheDocument();
    expect(screen.getByTestId("chapter-navigator")).toBeInTheDocument();
    expect(screen.getByTestId("scripted-tutor")).toBeInTheDocument();
    expect(screen.getByTestId("tutor-prompt")).toBeInTheDocument();
    expect(screen.getByTestId("choice-buttons")).toBeInTheDocument();
    expect(screen.getByTestId("feedback-message")).toBeInTheDocument();
    expect(screen.getByTestId("ai-helper")).toBeInTheDocument();
  });

  it("renders the Fraction World pane", async () => {
    render(<AppShell />);
    await waitFor(() => expect(screen.getByTestId("fraction-world")).toBeInTheDocument());
    expect(screen.getByTestId("fraction-stage")).toBeInTheDocument();
  });

  it("shows the onboarding screen when no profile is stored", async () => {
    window.localStorage.clear();
    render(<AppShell />);
    await waitFor(() =>
      expect(screen.getByTestId("onboarding")).toBeInTheDocument(),
    );
  });
});
