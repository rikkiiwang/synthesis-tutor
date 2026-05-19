/**
 * Canned fallback replies for the AI helper. Used when ANTHROPIC_API_KEY is
 * unset or the Anthropic call errors out, so the rail still works in mock
 * mode. Pure mapping `{ chipId, stage } → text`; used by both the API route
 * and unit tests.
 *
 * Check-stage replies deliberately contain no digits or "/" characters so a
 * fallback cannot leak numeric or fraction answers.
 */
import type { LessonStage } from "@lesson-script";

export type ChipId =
  | "tell-more"
  | "give-hint"
  | "explain-other"
  | "more-practice"
  | "free-text";

/** Generic replies, used outside the check stage. */
const GENERIC: Record<ChipId, string> = {
  "tell-more":
    "Fractions are a way to talk about parts of a whole. The bottom number tells you how many equal pieces the whole is cut into; the top tells you how many of those pieces you have.",
  "give-hint":
    "Look at the blocks. Pieces with the same colour together usually add up to one of the named fractions. What pieces could fit on top of what you already have?",
  "explain-other":
    "Imagine sharing a chocolate bar. Two halves and four quarters cover the same bar, even though the pieces look different.",
  "more-practice":
    "Try this with your blocks: build one half using only quarters, then using only sixths. Notice how many pieces each one takes.",
  "free-text":
    "That's a great question! Try playing with the blocks to see what fits. I'm here if you want a hint.",
};

/**
 * Check-stage replies stay deliberately abstract — no digits, no slash —
 * so the helper cannot reveal numeric answers during a graded check.
 */
const CHECK_STAGE: Record<ChipId, string> = {
  "tell-more":
    "This is the final check, so I will not tell you the answer here. Take your time and look at the blocks if you need to think.",
  "give-hint":
    "Look at the pieces in front of you. Could you cover the same amount using different pieces of equal size?",
  "explain-other":
    "Two arrangements that cover the very same amount of space are the same fraction, even when the pieces look different.",
  "more-practice":
    "Once you finish this check, I can give you another practice problem to try.",
  "free-text":
    "We are in the final check, so I cannot answer directly. Try your best — think about which pieces could cover the same amount.",
};

/** Pick the canned reply for a chip + current lesson stage. */
export function cannedReply(chipId: ChipId, stage: LessonStage): string {
  return stage === "check" ? CHECK_STAGE[chipId] : GENERIC[chipId];
}

/** The pre-prompt chips shown in the rail (excludes the free-text path). */
export const CHIP_IDS: ChipId[] = [
  "tell-more",
  "give-hint",
  "explain-other",
  "more-practice",
];

export const CHIP_LABELS: Record<ChipId, string> = {
  "tell-more": "Tell me more",
  "give-hint": "Give me a hint",
  "explain-other": "Explain another way",
  "more-practice": "More practice",
  "free-text": "Your question",
};
