import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AppShell } from "@/components/AppShell";

describe("AppShell", () => {
  it("renders the Tutor Rail and every region architecture.md assigns to it", () => {
    render(<AppShell />);
    expect(screen.getByTestId("tutor-rail")).toBeInTheDocument();
    expect(screen.getByTestId("rail-top-bar")).toBeInTheDocument();
    expect(screen.getByTestId("chapter-navigator")).toBeInTheDocument();
    expect(screen.getByTestId("scripted-tutor")).toBeInTheDocument();
    expect(screen.getByTestId("tutor-prompt")).toBeInTheDocument();
    expect(screen.getByTestId("choice-buttons")).toBeInTheDocument();
    expect(screen.getByTestId("feedback-message")).toBeInTheDocument();
    expect(screen.getByTestId("ai-helper")).toBeInTheDocument();
  });

  it("renders the Fraction World pane", () => {
    render(<AppShell />);
    expect(screen.getByTestId("fraction-world")).toBeInTheDocument();
    expect(screen.getByTestId("fraction-stage")).toBeInTheDocument();
  });
});
