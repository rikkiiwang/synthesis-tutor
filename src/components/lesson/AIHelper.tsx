"use client";

import { useState } from "react";
import { useLesson } from "./LessonProvider";
import {
  CHIP_IDS,
  CHIP_LABELS,
  cannedReply,
  type ChipId,
} from "@/lib/ai-helper/canned";
import type { AIHelperRequest, AIHelperResponse } from "@/app/api/ai-helper/route";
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
 * AIHelper — the rail's side-chat. Pre-prompt chips POST to /api/ai-helper
 * which proxies Anthropic when ANTHROPIC_API_KEY is set, or returns a
 * canned reply otherwise. The helper never advances the lesson.
 *
 * Free-text input is a known gap deferred from KR5 — see README.
 */
export function AIHelper() {
  const { currentStep, feedback } = useLesson();
  const [exchanges, setExchanges] = useState<ExchangeEntry[]>([]);
  const [pending, setPending] = useState<Pending>(null);
  const [draft, setDraft] = useState("");

  const ask = async (chipId: ChipId, studentQuestion?: string) => {
    if (pending) return;
    setPending(chipId);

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
    };

    let reply = cannedReply(chipId, currentStep.stage);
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
      <span className={styles.label}>Ask the Tutor</span>
      <div className={styles.chips}>
        {CHIP_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className={styles.chip}
            data-testid={`ai-chip-${id}`}
            disabled={pending !== null}
            onClick={() => ask(id)}
          >
            {CHIP_LABELS[id]}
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
