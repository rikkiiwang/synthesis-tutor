import { describe, it, expect, beforeEach } from "vitest";
import {
  loadProfile,
  saveProfile,
  clearProfile,
  loadProgress,
  saveProgress,
  clearProgress,
  clearAll,
} from "@/lib/persistence/local-store";

describe("local-store", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns null when no profile is stored", () => {
    expect(loadProfile()).toBeNull();
  });

  it("round-trips a profile", () => {
    saveProfile({ name: "Sam", avatar: "🦊" });
    expect(loadProfile()).toEqual({ name: "Sam", avatar: "🦊" });
  });

  it("clears a stored profile", () => {
    saveProfile({ name: "Sam", avatar: "🦊" });
    clearProfile();
    expect(loadProfile()).toBeNull();
  });

  it("round-trips progress", () => {
    saveProgress({ currentStepId: "formal_q2", mode: "admin" });
    expect(loadProgress()).toEqual({
      currentStepId: "formal_q2",
      mode: "admin",
    });
  });

  it("rejects corrupted shapes", () => {
    window.localStorage.setItem(
      "synthesis-tutor:profile:v1",
      "not json",
    );
    expect(loadProfile()).toBeNull();
  });

  it("clearAll wipes both profile and progress", () => {
    saveProfile({ name: "x", avatar: "y" });
    saveProgress({ currentStepId: "hook_story", mode: "student" });
    clearAll();
    expect(loadProfile()).toBeNull();
    expect(loadProgress()).toBeNull();
  });
});
