/**
 * Mastery policy — how strictly the lesson grades the final check stage.
 *
 * The script's `CHECK_CONFIG` defines the questions and the remediation
 * map. The policy here decides the *pass bar*: how many of those questions
 * the student must answer correctly. Demo and production typically want
 * different bars (4/5 for a demo's pacing; 90%+ for real classroom use).
 *
 * Per `architecture-prep/architecture-optimization.md` §
 * *Configurable Pass Threshold*.
 */
import type { CheckConfig } from "@lesson-script";

export interface MasteryPolicy {
  /** Production bar — fraction of total questions that must be correct. */
  requiredAccuracy: number;
  /**
   * Optional absolute override (use over `requiredAccuracy` when set).
   * Useful for short demos where "4 of 5" pacing matters more than
   * "ratio crosses 80%."
   */
  demoRequiredCorrect?: number;
  /**
   * If true, route to remediation immediately on a wrong answer instead
   * of waiting for the end-of-stage tally. The current CheckMachine uses
   * batch routing; this flag is reserved for the production policy.
   */
  immediateRemediation: boolean;
}

/** What this prototype demos with. Faithful to the lesson script's bar. */
export const DEMO_MASTERY_POLICY: MasteryPolicy = {
  requiredAccuracy: 0.8,
  demoRequiredCorrect: 4,
  immediateRemediation: false,
};

/**
 * Production-shaped policy. 90% accuracy is the Superbuilders / Alpha
 * mastery standard. `immediateRemediation: true` is structural — the
 * coordinator would route on every wrong answer rather than at the end.
 * Not wired into the demo CheckMachine; kept as the documented target
 * configuration so the engine call site can swap it in without rewrite.
 */
export const PRODUCTION_MASTERY_POLICY: MasteryPolicy = {
  requiredAccuracy: 0.9,
  immediateRemediation: true,
};

/**
 * Resolve a policy + the script's question/remediation shape to a
 * concrete `CheckConfig`. When `demoRequiredCorrect` is provided it
 * wins; otherwise we compute `ceil(totalQuestions * requiredAccuracy)`
 * so a future content change (e.g. 8 check questions) auto-rescales the
 * bar without script edits.
 */
export function applyMasteryPolicy(
  policy: MasteryPolicy,
  scriptConfig: CheckConfig,
): CheckConfig {
  const required =
    policy.demoRequiredCorrect ??
    Math.ceil(scriptConfig.totalQuestions * policy.requiredAccuracy);
  return { ...scriptConfig, requiredCorrect: required };
}
