"use client";

import { useEffect, useRef, useState } from "react";
import { useLesson } from "./LessonProvider";
import {
  CHIP_LABELS,
  STAGE_CHIP_SETS,
  cannedReply,
  type ChipId,
  type HintLevel,
} from "@/lib/ai-helper/canned";
import type { AIHelperRequest, AIHelperResponse } from "@/app/api/ai-helper/route";
import type { LessonStage } from "@lesson-script";
import { LEARNER_CHAPTER_LABEL } from "./labels";
import styles from "./AIHelper.module.css";

interface ExchangeEntry {
  id: number;
  chipId: ChipId;
  question: string;
  reply: string;
  source: "anthropic" | "canned";
}

type Pending = ChipId | null;

/**
 * A short, human-readable summary of the exchanges the student had during
 * one chapter. Built when the chapter changes and stashed in chapter memory
 * so the tutor still has lightweight continuity across chapters without
 * carrying a growing message history.
 */
interface ChapterSummary {
  chapter: LessonStage;
  text: string; // 1–2 short sentences
}

/**
 * Build a one-line summary of a chapter's exchanges. Deterministic and
 * cheap: lists the question labels (deduped, ordered) and the number of
 * hints asked. We deliberately avoid sending a follow-up LLM call — the
 * tutor reads this on the next chapter's first turn and decides what to
 * do with it. Empty input returns an empty string.
 */
function summarizeChapter(
  chapter: LessonStage,
  exchanges: ExchangeEntry[],
): string {
  if (exchanges.length === 0) return "";
  const label = LEARNER_CHAPTER_LABEL[chapter] ?? chapter;
  const freeTexts = exchanges
    .filter((e) => e.chipId === "free-text")
    .map((e) => e.question)
    .slice(-2); // keep at most two recent free-text questions
  const chipsAsked = Array.from(
    new Set(
      exchanges
        .filter((e) => e.chipId !== "free-text")
        .map((e) => CHIP_LABELS[e.chipId]),
    ),
  );
  const hintCount = exchanges.filter((e) => e.chipId === "give-hint").length;
  const parts: string[] = [];
  if (chipsAsked.length > 0) parts.push(`tapped ${chipsAsked.join(", ")}`);
  if (hintCount > 0) parts.push(`${hintCount} hint${hintCount > 1 ? "s" : ""}`);
  if (freeTexts.length > 0) parts.push(`asked: "${freeTexts.join(' / ')}"`);
  return parts.length > 0 ? `${label}: ${parts.join("; ")}.` : "";
}

/**
 * AIHelper — the rail's side-chat. Pre-prompt chips POST to /api/ai-helper
 * which proxies Anthropic when ANTHROPIC_API_KEY is set, or returns a
 * canned reply otherwise. The helper never advances the lesson.
 *
 * Memory model: exchanges persist within a chapter and are visible to the
 * student as a rolling log. On chapter change the visible log is replaced
 * with a one-line "earlier this lesson" summary, and the summary is also
 * sent to the API so the tutor remembers what was discussed.
 */
export function AIHelper() {
  const { currentStep, feedback, currentChapter } = useLesson();
  const [exchanges, setExchanges] = useState<ExchangeEntry[]>([]);
  const [pending, setPending] = useState<Pending>(null);
  const [draft, setDraft] = useState("");
  /**
   * Per-chapter summaries collected so far in this lesson. Each chapter
   * change appends one entry (built from that chapter's exchanges) and
   * resets the visible exchange log.
   */
  const [chapterSummaries, setChapterSummaries] = useState<ChapterSummary[]>(
    [],
  );
  // Track which chapter the visible log belongs to so we know when to roll.
  const lastChapterRef = useRef<LessonStage>(currentChapter);

  /**
   * Hint-level state, keyed by step id. Each tap of "Give me a hint" on the
   * same step escalates one rung (1 → 2 → 3, then saturates). The map is
   * scoped to this component instance so navigating off the step resets
   * the cursor for the next visit — matches the architecture-optimization
   * doc's "Resets per step".
   */
  const [hintLevels, setHintLevels] = useState<Record<string, HintLevel>>({});
  const currentHintLevel: HintLevel = hintLevels[currentStep.id] ?? 1;

  // Stage-aware chip set — restricts e.g. the Check stage to hint-only so
  // the helper can't be coaxed into revealing answers.
  const chipsForStage = STAGE_CHIP_SETS[currentStep.stage] ?? ["give-hint"];

  /**
   * On chapter change, roll the visible log into a summary line and clear
   * exchanges. The summary line is rendered as the first "system" message
   * in the new chapter so the student sees that the tutor remembers, and
   * is sent to the API as `chapterMemory` so the LLM has the same context.
   */
  useEffect(() => {
    if (lastChapterRef.current === currentChapter) return;
    const previous = lastChapterRef.current;
    lastChapterRef.current = currentChapter;
    setExchanges((prevExchanges) => {
      const summary = summarizeChapter(previous, prevExchanges);
      if (summary) {
        setChapterSummaries((s) => [...s, { chapter: previous, text: summary }]);
      }
      return [];
    });
  }, [currentChapter]);

  /** The chapter-memory string sent to the API + the banner. Persists the
   *  whole lesson; one line per past chapter that had any exchanges. */
  const chapterMemoryText = chapterSummaries.map((s) => s.text).join(" ");

  const ask = async (chipId: ChipId, studentQuestion?: string) => {
    if (pending) return;
    setPending(chipId);

    // For hint chips, compute the rung we're about to use and bump for next.
    const askedLevel: HintLevel = chipId === "give-hint" ? currentHintLevel : 1;
    if (chipId === "give-hint") {
      setHintLevels((prev) => ({
        ...prev,
        [currentStep.id]: Math.min(3, currentHintLevel + 1) as HintLevel,
      }));
    }

    const payload: AIHelperRequest = {
      chipId,
      currentStepId: currentStep.id,
      currentStage: currentStep.stage,
      recentTutorMessage: feedback ?? currentStep.prompt,
      workspaceState: {
        targetFraction: currentStep.expectedWorkspaceState?.mustEqualFraction,
        visibleBlocks: [],
        selectedBlocks: [],
      },
      studentQuestion,
      hintLevel: chipId === "give-hint" ? askedLevel : undefined,
      chapterMemory: chapterMemoryText || undefined,
    };

    let reply = cannedReply(chipId, currentStep.stage, askedLevel);
    let source: ExchangeEntry["source"] = "canned";
    try {
      const res = await fetch("/api/ai-helper", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = (await res.json()) as AIHelperResponse;
        if (json.text) {
          reply = json.text;
          source = json.source;
        }
      }
    } catch {
      // keep the canned fallback already loaded above
    }

    setExchanges((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        chipId,
        question:
          chipId === "free-text" && studentQuestion
            ? studentQuestion
            : CHIP_LABELS[chipId],
        reply,
        source,
      },
    ]);
    setPending(null);
  };

  const sendDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || pending) return;
    setDraft("");
    void ask("free-text", text);
  };

  return (
    <section
      className={styles.helper}
      data-testid="ai-helper"
      aria-label="AI helper"
    >
      <span className={styles.label} data-testid="ai-section-tutor">
        Ask the Tutor
      </span>
      <div className={styles.chips}>
        {chipsForStage.map((id) => (
          <button
            key={id}
            type="button"
            className={styles.chip}
            data-testid={`ai-chip-${id}`}
            disabled={pending !== null}
            onClick={() => ask(id)}
          >
            {CHIP_LABELS[id]}
            {id === "give-hint" ? (
              <span
                className={styles.chipLevel}
                data-testid="hint-level"
                aria-label={`hint level ${currentHintLevel}`}
                title={`Hint level ${currentHintLevel}/3`}
              >
                {" "}
                · {currentHintLevel}/3
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <form className={styles.askForm} onSubmit={sendDraft}>
        <input
          type="text"
          data-testid="ai-input"
          className={styles.input}
          placeholder="Ask the tutor anything…"
          value={draft}
          maxLength={200}
          onChange={(e) => setDraft(e.target.value)}
          disabled={pending !== null}
        />
        <button
          type="submit"
          data-testid="ai-send"
          className={styles.send}
          disabled={pending !== null || draft.trim().length === 0}
        >
          Send
        </button>
      </form>
      {chapterMemoryText ? (
        <p
          className={styles.memoryBanner}
          data-testid="ai-chapter-memory"
          aria-label="Earlier this lesson"
        >
          <span className={styles.memoryLabel}>Earlier this lesson</span>
          <span className={styles.memoryBody}>{chapterMemoryText}</span>
        </p>
      ) : null}
      <ul className={styles.messages} data-testid="ai-messages">
        {exchanges.map((e) => (
          <li key={e.id} className={styles.message}>
            <span className={styles.messageQ}>{e.question}</span>
            <span className={styles.messageA}>{e.reply}</span>
          </li>
        ))}
        {pending && (
          <li className={`${styles.message} ${styles.messagePending}`} data-testid="ai-pending">
            …
          </li>
        )}
      </ul>
    </section>
  );
}
