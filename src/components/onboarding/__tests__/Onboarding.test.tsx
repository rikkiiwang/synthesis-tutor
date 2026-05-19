import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { loadProfile } from "@/lib/persistence/local-store";

beforeEach(() => {
  window.localStorage.clear();
});

describe("Onboarding", () => {
  it("disables Start until a name is entered", () => {
    render(<Onboarding onComplete={() => {}} />);
    expect(screen.getByTestId("onboarding-submit")).toBeDisabled();
  });

  it("stores a profile and signals complete on submit", () => {
    const onComplete = vi.fn();
    render(<Onboarding onComplete={onComplete} />);
    fireEvent.change(screen.getByTestId("onboarding-name"), {
      target: { value: "Riley" },
    });
    fireEvent.click(screen.getByTestId("avatar-🐼"));
    fireEvent.click(screen.getByTestId("onboarding-submit"));
    expect(loadProfile()).toEqual({ name: "Riley", avatar: "🐼" });
    expect(onComplete).toHaveBeenCalledOnce();
  });
});
