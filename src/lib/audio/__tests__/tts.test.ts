import { describe, it, expect } from "vitest";
import { spokenPrompt } from "@/lib/audio/tts";

describe("spokenPrompt — fraction formatter", () => {
  it("rewrites common fractions to spoken forms", () => {
    expect(spokenPrompt("Is 1/2 the same as 2/4?")).toBe(
      "Is one half the same as two fourths?",
    );
  });

  it("handles multiple fractions in one sentence", () => {
    expect(spokenPrompt("1/2 = 2/4 = 3/6")).toBe(
      "one half = two fourths = three sixths",
    );
  });

  it("falls back to denominator-name for unmapped fractions", () => {
    expect(spokenPrompt("Build 4/12")).toBe("Build four twelfths");
  });

  it("falls back to 'over N' for an unknown denominator", () => {
    expect(spokenPrompt("Hmm 7/15")).toContain("over 15");
  });

  it("leaves prompts without fractions unchanged (apart from whitespace)", () => {
    expect(spokenPrompt("  Tell me what you see.  ")).toBe(
      "Tell me what you see.",
    );
  });
});
