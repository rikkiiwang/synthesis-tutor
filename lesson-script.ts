/**
 * Fraction Equivalence Lesson Script
 *
 * Target learner: 9-year-old students
 * Total duration: ~45 minutes
 * Pass bar for completion: 4 of 5 correct in Stage 3
 *
 * Stage structure:
 *   0. Hook            (3 min)  - Story problem to activate curiosity
 *   1. Exploration     (15 min) - Free play, then guided noticing
 *   2. Formal Questions(15 min) - Tutor-led question ladder
 *      Workspace policy: "primary surface" for Q1/Q2 (blocks ARE the answer)
 *      "thinking tool" for Q3/Q4/Q5 (blocks help reasoning; rail submits answer)
 *      [Movement break - 2 min]
 *   3. Check           (10 min) - Assessment with 4/5 pass bar
 *   4. Celebration     (2 min)  - Summary and reward
 */

// ============================================================================
// Types (extends architecture.md LessonStep with stage + pacing fields)
// ============================================================================

export type LessonStage =
  | "hook"
  | "exploration"
  | "formal"
  | "break"
  | "check"
  | "celebration";

export type FractionAction =
  | "select"
  | "split"
  | "combine"
  | "compare"
  | "place_in_stage"
  | "place_in_comparison"
  | "reset";

export type LessonOption = {
  id: string;
  label: string;
  isCorrect?: boolean;
  feedback?: string;
};

export type LessonMode = "student" | "admin";

export type LessonChapter = {
  id: LessonStage;
  title: string;
  description: string;
  firstStepId: string;
  adminVisible: boolean;
};

export type WorkspaceExpectation = {
  description: string;
  // Validator description - implementation reads structured workspace state
  // and matches against this shape.
  requiredBlocks?: Array<{ numerator: number; denominator: number; count: number }>;
  zone?: "stage" | "comparison";
  mustEqualFraction?: string; // e.g. "1/2"
};

export type LessonStep = {
  id: string;
  stage: LessonStage;
  prompt: string;
  // What the student does on the LEFT rail
  interaction:
    | { kind: "none" }
    | { kind: "choice"; options: LessonOption[]; advanceRegardless?: boolean }
    | { kind: "multi_choice"; options: LessonOption[] }
    | { kind: "numeric_input"; expectedValue: number; placeholder?: string }
    | {
        kind: "fraction_input";
        expectedEquivalentTo: { numerator: number; denominator: number };
        placeholder?: string;
      }
    | { kind: "workspace_then_confirm"; options: LessonOption[] }
    | { kind: "workspace_only" };
  // What is enabled on the RIGHT (Fraction World)
  enabledActions: FractionAction[];
  workspaceLocked: boolean;
  expectedWorkspaceState?: WorkspaceExpectation;
  onCorrect: string;
  onIncorrect?: string;
  // Pacing guidance for engine; not a hard timeout
  minDurationSec?: number;
  maxDurationSec?: number;
};

export type CheckConfig = {
  requiredCorrect: number;
  totalQuestions: number;
  onFail: "loop_to_exploration" | "loop_to_formal" | "end_lesson";
  // Questions student answers incorrectly trigger targeted remediation
  remediationMap?: Record<string, string>; // stepId -> remediationStepId
};

// ============================================================================
// Lesson Script
// ============================================================================

export const LESSON_TITLE = "Fraction: Different Names, Same Amount";
export const LESSON_SUBTITLE = "Discovering Equivalent Fractions";

export const LESSON_CHAPTERS: LessonChapter[] = [
  {
    id: "hook",
    title: "Hook",
    description: "Start with Mia and Leo's chocolate bar question.",
    firstStepId: "hook_story",
    adminVisible: true,
  },
  {
    id: "exploration",
    title: "Explore",
    description: "Build wholes and halves with fraction blocks.",
    firstStepId: "explore_free_play",
    adminVisible: true,
  },
  {
    id: "formal",
    title: "Patterns",
    description: "Use the blocks to discover equivalent fraction patterns.",
    firstStepId: "formal_q1",
    adminVisible: true,
  },
  {
    id: "break",
    title: "Movement Break",
    description: "Pause before the final challenge.",
    firstStepId: "break_movement",
    adminVisible: true,
  },
  {
    id: "check",
    title: "Final Check",
    description: "Show understanding with five short checks.",
    firstStepId: "check_q1",
    adminVisible: true,
  },
  {
    id: "celebration",
    title: "Celebrate",
    description: "Wrap up the lesson and connect back to the story.",
    firstStepId: "celebration",
    adminVisible: true,
  },
];

export const LESSON_STEPS: LessonStep[] = [
  // --------------------------------------------------------------------------
  // STAGE 0: HOOK (3 min)
  // --------------------------------------------------------------------------
  {
    id: "hook_story",
    stage: "hook",
    prompt:
      "Mia and Leo each got a chocolate bar. Mia broke hers into 2 pieces and ate 1. Leo broke his into 4 pieces and ate 2. Who ate more?",
    interaction: {
      kind: "choice",
      advanceRegardless: true,
      options: [
        { id: "mia", label: "Mia ate more", feedback: "Interesting guess - let's find out!" },
        { id: "leo", label: "Leo ate more", feedback: "Interesting guess - let's find out!" },
        { id: "same", label: "They ate the same amount", feedback: "Hmm, can you prove it?" },
      ],
    },
    enabledActions: [],
    workspaceLocked: true,
    onCorrect: "hook_setup",
    onIncorrect: "hook_setup", // All answers advance; no wrong answer yet
    minDurationSec: 30,
    maxDurationSec: 120,
  },
  {
    id: "hook_setup",
    stage: "hook",
    prompt:
      "Let's find out together! Today you'll use fraction blocks to figure this out. The answer might surprise you.",
    interaction: {
      kind: "choice",
      options: [{ id: "ready", label: "Let's go!" }],
    },
    enabledActions: [],
    workspaceLocked: true,
    onCorrect: "explore_free_play",
    minDurationSec: 10,
    maxDurationSec: 30,
  },

  // --------------------------------------------------------------------------
  // STAGE 1: EXPLORATION (15 min)
  // --------------------------------------------------------------------------
  {
    id: "explore_free_play",
    stage: "exploration",
    prompt:
      "Here are your fraction blocks. Try to build a whole bar in 3 different ways. Take your time - there's no wrong answer here.",
    interaction: { kind: "workspace_only" },
    enabledActions: ["select", "place_in_stage", "combine", "split", "reset"],
    workspaceLocked: false,
    expectedWorkspaceState: {
      description: "Student has built at least one full whole bar",
      mustEqualFraction: "1/1",
      zone: "stage",
    },
    onCorrect: "explore_notice_halves",
    minDurationSec: 180,
    maxDurationSec: 360,
  },
  {
    id: "explore_notice_halves",
    stage: "exploration",
    prompt:
      "Nice exploring! Now show me: how many different ways can you cover exactly one half of the whole bar?",
    interaction: { kind: "workspace_only" },
    enabledActions: ["select", "place_in_stage", "combine", "split", "reset"],
    workspaceLocked: false,
    expectedWorkspaceState: {
      description: "Student has placed blocks equaling 1/2 in stage",
      mustEqualFraction: "1/2",
      zone: "stage",
    },
    onCorrect: "explore_noticing_question",
    onIncorrect:
      "Almost! Check that your blocks add up to exactly half of the whole bar. Try again.",
    minDurationSec: 120,
    maxDurationSec: 300,
  },
  {
    id: "explore_noticing_question",
    stage: "exploration",
    prompt:
      "I noticed you used different blocks but they all covered the same amount. What do you notice about that?",
    interaction: {
      kind: "choice",
      options: [
        {
          id: "same_amount",
          label: "Different blocks can show the same amount",
          isCorrect: true,
          feedback: "Exactly! You just discovered something important.",
        },
        {
          id: "trick",
          label: "It's a trick",
          feedback: "Not a trick - real math! Look again at how the pieces fit.",
        },
        {
          id: "coincidence",
          label: "Just a coincidence",
          feedback: "Let's test that. Try one more way - does it still cover exactly 1/2?",
        },
      ],
    },
    enabledActions: [],
    workspaceLocked: true,
    onCorrect: "formal_q1",
    onIncorrect: "explore_notice_halves", // Loop back if they doubt it
    minDurationSec: 30,
    maxDurationSec: 120,
  },

  // --------------------------------------------------------------------------
  // STAGE 2: FORMAL QUESTIONS (15 min)
  // --------------------------------------------------------------------------
  // Interaction design: every question uses ONE primary mode.
  // Workspace and rail are never both active for the same question.

  {
    id: "formal_q1",
    stage: "formal",
    prompt:
      "Place a 1/2 block in the comparison zone, then place two 1/4 blocks below it. Do they match?",
    interaction: {
      kind: "workspace_then_confirm",
      options: [
        { id: "match", label: "Yes, they match!", isCorrect: true, feedback: "Correct! 1/2 = 2/4" },
        {
          id: "no_match",
          label: "No, they're different",
          feedback: "Look again - line them up side by side. The lengths are equal.",
        },
      ],
    },
    enabledActions: ["select", "place_in_comparison", "reset"],
    workspaceLocked: false,
    expectedWorkspaceState: {
      description: "1/2 block above, two 1/4 blocks below in comparison zone",
      requiredBlocks: [
        { numerator: 1, denominator: 2, count: 1 },
        { numerator: 1, denominator: 4, count: 2 },
      ],
      zone: "comparison",
    },
    onCorrect: "formal_q2",
    onIncorrect: "formal_q1",
    minDurationSec: 60,
    maxDurationSec: 180,
  },
  {
    id: "formal_q2",
    stage: "formal",
    prompt:
      "Use sixths to build 1/2. How many 1/6 blocks do you need?",
    interaction: { kind: "workspace_only" },
    enabledActions: ["select", "place_in_stage", "combine", "reset"],
    workspaceLocked: false,
    expectedWorkspaceState: {
      description: "Three 1/6 blocks placed in stage equaling 1/2",
      requiredBlocks: [{ numerator: 1, denominator: 6, count: 3 }],
      mustEqualFraction: "1/2",
      zone: "stage",
    },
    onCorrect: "formal_q3",
    onIncorrect:
      "Not quite. Remember, 1/2 means half of the whole. Try adding or removing a 1/6 block.",
    minDurationSec: 60,
    maxDurationSec: 240,
  },
  {
    id: "formal_q3",
    stage: "formal",
    prompt:
      "Look at these equivalent fractions: 1/2 = 2/4 = 3/6. What pattern do you see in the numbers? (Tip: feel free to build them with your blocks first!)",
    interaction: {
      kind: "choice",
      options: [
        {
          id: "double",
          label: "The top and bottom numbers both get bigger together",
          isCorrect: true,
          feedback: "You found the pattern! When you multiply top and bottom by the same number, the fraction stays equal.",
        },
        {
          id: "random",
          label: "The numbers are random",
          feedback: "Look more carefully - try going from 1/2 to 2/4. What did the top do? What did the bottom do?",
        },
        {
          id: "bottom_double",
          label: "Only the bottom number doubles",
          feedback: "Partly right! But look at the top too - what's happening there?",
        },
      ],
    },
    // Workspace as thinking tool: student can build 1/2, 2/4, 3/6 to see the
    // pattern before answering. No expected state - blocks are scaffolding only.
    enabledActions: ["select", "place_in_stage", "place_in_comparison", "combine", "split", "reset"],
    workspaceLocked: false,
    onCorrect: "formal_q4",
    onIncorrect: "formal_q3",
    minDurationSec: 30,
    maxDurationSec: 180,
  },
  {
    id: "formal_q4",
    stage: "formal",
    prompt:
      "1/2 equals what fraction with 10 on the bottom? Type your answer. (If you want, try building 1/2 with tenths first to check.)",
    interaction: {
      kind: "numeric_input",
      expectedValue: 5,
      placeholder: "? / 10",
    },
    // Workspace as thinking tool: student can lay out 1/10 blocks on the
    // Stage to see how many cover 1/2 before committing a number. No
    // compare lanes here — they'd be a redundant second canvas for a
    // step whose answer is a typed number, not a side-by-side proof.
    enabledActions: ["select", "place_in_stage", "combine", "reset"],
    workspaceLocked: false,
    onCorrect: "formal_q5",
    onIncorrect:
      "Close! Think: to get from 2 (bottom of 1/2) to 10, you multiply by 5. So multiply the top by 5 too. (Or try lining up 1/10 blocks under 1/2!)",
    minDurationSec: 30,
    maxDurationSec: 180,
  },
  {
    id: "formal_q5",
    stage: "formal",
    prompt:
      "Last formal question! Why does multiplying top and bottom by the same number keep the fraction equal? (Play with the blocks if it helps you think.)",
    interaction: {
      kind: "choice",
      options: [
        {
          id: "smaller_pieces",
          label: "The pieces get smaller, but you have more of them - so the total is the same",
          isCorrect: true,
          feedback: "Perfect! You're thinking like a mathematician.",
        },
        {
          id: "rule",
          label: "Because it's a math rule",
          feedback: "Rules have reasons. Look at the blocks: when sixths replaced halves, the pieces got smaller but you needed more. What does that tell you?",
        },
        {
          id: "magic",
          label: "It's just how fractions work",
          feedback: "There's a real reason! Think about the pieces - what changes and what stays the same?",
        },
      ],
    },
    // Workspace as thinking tool: pre-load a 1/2 vs 2/4 comparison the student
    // can rearrange to see "smaller pieces, more of them" in action.
    enabledActions: ["select", "place_in_stage", "place_in_comparison", "combine", "split", "reset"],
    workspaceLocked: false,
    onCorrect: "break_movement",
    onIncorrect: "formal_q5",
    minDurationSec: 30,
    maxDurationSec: 180,
  },

  // --------------------------------------------------------------------------
  // BREAK (2 min) - Critical for 9-year-old attention
  // --------------------------------------------------------------------------
  {
    id: "break_movement",
    stage: "break",
    prompt:
      "Awesome work! Time for a quick stretch. Stand up, wiggle your fingers, and take 3 deep breaths. Tap Continue when you're ready for the final challenge.",
    interaction: {
      kind: "choice",
      options: [{ id: "ready", label: "I'm ready!" }],
    },
    enabledActions: [],
    workspaceLocked: true,
    onCorrect: "check_q1",
    minDurationSec: 60,
    maxDurationSec: 180,
  },

  // --------------------------------------------------------------------------
  // STAGE 3: CHECK FOR UNDERSTANDING (10 min)
  // --------------------------------------------------------------------------
  // Pass bar: 4 of 5 correct.
  // Failure routes to remediation map (see CHECK_CONFIG below).
  {
    id: "check_q1",
    stage: "check",
    prompt: "Fill the blank: 1/3 = ? / 9",
    interaction: {
      kind: "numeric_input",
      expectedValue: 3,
      placeholder: "? / 9",
    },
    enabledActions: [],
    workspaceLocked: true,
    onCorrect: "check_q2",
    onIncorrect: "check_q2", // Advance regardless; engine tallies score
    minDurationSec: 15,
    maxDurationSec: 90,
  },
  {
    id: "check_q2",
    stage: "check",
    prompt:
      "Which of these are equal to 2/3? Tap all that apply, then submit.",
    interaction: {
      kind: "multi_choice",
      options: [
        { id: "4_6", label: "4/6", isCorrect: true },
        { id: "6_9", label: "6/9", isCorrect: true },
        { id: "3_5", label: "3/5", isCorrect: false },
        { id: "8_12", label: "8/12", isCorrect: true },
      ],
    },
    enabledActions: [],
    workspaceLocked: true,
    onCorrect: "check_q3",
    onIncorrect: "check_q3",
    minDurationSec: 20,
    maxDurationSec: 90,
  },
  {
    id: "check_q3",
    stage: "check",
    prompt: "True or false: 3/4 = 9/12",
    interaction: {
      kind: "choice",
      options: [
        { id: "true", label: "True", isCorrect: true },
        { id: "false", label: "False" },
      ],
    },
    enabledActions: [],
    workspaceLocked: true,
    onCorrect: "check_q4",
    onIncorrect: "check_q4",
    minDurationSec: 10,
    maxDurationSec: 60,
  },
  {
    id: "check_q4",
    stage: "check",
    prompt:
      "Build 4/8 with your blocks, then prove it equals 1/2 by placing a 1/2 block next to it.",
    interaction: { kind: "workspace_only" },
    // Compare lanes only — the proof is a side-by-side equivalence, and
    // the validator gates on `zone: "comparison"`. Enabling
    // place_in_stage too misled students into dropping the blocks on
    // the Stage's multi-row layout where the workspace never registers
    // as satisfied.
    enabledActions: ["select", "place_in_comparison", "reset"],
    workspaceLocked: false,
    expectedWorkspaceState: {
      description: "Four 1/8 blocks AND one 1/2 block in comparison zone, equal length",
      requiredBlocks: [
        { numerator: 1, denominator: 8, count: 4 },
        { numerator: 1, denominator: 2, count: 1 },
      ],
      zone: "comparison",
    },
    onCorrect: "check_q5",
    onIncorrect: "check_q5",
    minDurationSec: 60,
    maxDurationSec: 240,
  },
  {
    id: "check_q5",
    stage: "check",
    prompt:
      "Last one! Stretch challenge: type one fraction that equals 5/6. (Hint: pick any number and multiply both top and bottom by it.)",
    interaction: {
      kind: "fraction_input",
      expectedEquivalentTo: { numerator: 5, denominator: 6 },
      placeholder: "? / ?",
    },
    enabledActions: [],
    workspaceLocked: true,
    onCorrect: "celebration",
    onIncorrect: "celebration",
    minDurationSec: 30,
    maxDurationSec: 180,
  },

  // --------------------------------------------------------------------------
  // STAGE 4: CELEBRATION (2 min)
  // --------------------------------------------------------------------------
  {
    id: "celebration",
    stage: "celebration",
    prompt:
      "You did it! You discovered that fractions can have different names but the same value. That's called equivalence. And remember Mia and Leo? They ate the same amount of chocolate - because 1/2 = 2/4!",
    interaction: {
      kind: "choice",
      options: [
        { id: "done", label: "I learned something new!" },
        { id: "more", label: "Show me harder fractions" }, // Hands off to AI helper
      ],
    },
    enabledActions: [],
    workspaceLocked: true,
    onCorrect: "celebration", // Terminal step
    minDurationSec: 30,
    maxDurationSec: 180,
  },
];

// ============================================================================
// Check configuration
// ============================================================================

export const CHECK_CONFIG: CheckConfig = {
  requiredCorrect: 4,
  totalQuestions: 5,
  onFail: "loop_to_formal",
  remediationMap: {
    check_q1: "formal_q4", // Numeric application
    check_q2: "formal_q3", // Pattern recognition
    check_q3: "formal_q3", // Pattern recognition
    check_q4: "formal_q1", // Concrete comparison
    check_q5: "formal_q4", // Applying the rule
  },
};

// ============================================================================
// AI Helper context hooks - per-stage guidance for the helper LLM
// ============================================================================

export const AI_HELPER_STAGE_GUIDANCE: Record<LessonStage, string> = {
  hook: "Encourage curiosity. Don't reveal the answer to the chocolate problem yet - the lesson will get there.",
  exploration:
    "Celebrate experimentation. If the student asks 'is this right?', redirect: 'What do YOU notice?' Free exploration matters here.",
  formal:
    "If the student asks for a hint, give a small nudge - never the full answer. Reference the blocks they can see.",
  break: "Keep it light. Suggest a stretch or fun fact about fractions.",
  check:
    "DO NOT reveal answers during check questions. You may rephrase the question or remind them of the rule, but the student must answer themselves.",
  celebration: "Celebrate warmly. If they want more practice, offer one harder problem at a time.",
};

// ============================================================================
// Estimated totals (for engine pacing and progress UI)
// ============================================================================

export const LESSON_TIMING = {
  totalMinutes: 45,
  stages: {
    hook: { targetMin: 3, maxMin: 5 },
    exploration: { targetMin: 15, maxMin: 20 },
    formal: { targetMin: 15, maxMin: 20 },
    break: { targetMin: 2, maxMin: 3 },
    check: { targetMin: 10, maxMin: 15 },
    celebration: { targetMin: 2, maxMin: 5 },
  },
};
