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
  | "free-text"
  // Coach (motivation-only) chips. Never give content answers.
  | "coach-feel"
  | "coach-proud"
  | "coach-hard";

/** Coach chip IDs grouped for the second affordance. */
export const COACH_CHIP_IDS: ChipId[] = [
  "coach-feel",
  "coach-proud",
  "coach-hard",
];

/** Tutor / Coach role of a chip. Used by the API route to pick the
 *  right system prompt (Tutor: instructional; Coach: motivational only). */
export function chipRole(id: ChipId): "tutor" | "coach" {
  return COACH_CHIP_IDS.includes(id) ? "coach" : "tutor";
}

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
  // Coach replies — encouragement only, never content. Used both inside
  // and outside the check stage; identical, since motivation doesn't leak
  // answers.
  "coach-feel":
    "Thanks for telling me. It's normal to feel stuck or excited or unsure as you learn. Take a breath and try one small thing — I'll be right here.",
  "coach-proud":
    "You should be! Noticing your own progress is a math superpower. Keep going.",
  "coach-hard":
    "It is hard — and that's why you're growing. Try one small piece, then another. You don't have to see the whole answer at once.",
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
  // Coach chips — same motivational copy as outside check (no math leak).
  "coach-feel":
    "Thanks for telling me. It's normal to feel stuck or excited or unsure as you learn. Take a breath and try one small thing — I'll be right here.",
  "coach-proud":
    "You should be! Noticing your own progress is a math superpower. Keep going.",
  "coach-hard":
    "It is hard — and that's why you're growing. Try one small piece, then another. You don't have to see the whole answer at once.",
};

/** Hint escalation — three rungs per stage, from open question (L1) to
 *  tool pointer (L2) to near-answer (L3). Check-stage rungs avoid digits
 *  and "/" so the fallback cannot reveal numeric or fraction answers. */
const HINT_LADDER_GENERIC: [string, string, string] = [
  "What did you build last time when you covered this same amount? Could the same idea work again?",
  "Try lining your smaller pieces up underneath one of the bigger pieces — does the length match?",
  "When two of the same smaller piece line up under one bigger piece, the smaller pieces together name the same fraction as the bigger one.",
];

const HINT_LADDER_CHECK: [string, string, string] = [
  "What does the prompt ask for? Re-read it slowly. I cannot tell you the answer here.",
  "Look at the pieces in front of you. Could a different mix of equal pieces cover the same amount of space?",
  "If you stack one row of equal pieces under another row, and both rows cover the same length, both rows name the same fraction.",
];

export type HintLevel = 1 | 2 | 3;

/** Stages mapped to the set of chips students see. Check restricts to
 *  hint-only so the helper cannot reveal a final-check answer. */
export const STAGE_CHIP_SETS: Record<LessonStage, ChipId[]> = {
  hook: ["tell-more"],
  exploration: ["tell-more", "give-hint", "more-practice"],
  formal: ["give-hint", "explain-other", "tell-more"],
  break: ["tell-more"],
  check: ["give-hint"],
  celebration: ["more-practice", "tell-more"],
};

/** Pick the canned reply for a chip + current lesson stage. Hint
 *  replies are escalation-aware — the same chip taps deeper rungs of
 *  the ladder as the student keeps asking. */
export function cannedReply(
  chipId: ChipId,
  stage: LessonStage,
  hintLevel: HintLevel = 1,
): string {
  if (chipId === "give-hint") {
    const ladder = stage === "check" ? HINT_LADDER_CHECK : HINT_LADDER_GENERIC;
    return ladder[hintLevel - 1];
  }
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
  "coach-feel": "How are you feeling?",
  "coach-proud": "I'm proud of myself",
  "coach-hard": "This is hard",
};
