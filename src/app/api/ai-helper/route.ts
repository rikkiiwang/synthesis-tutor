import { NextResponse } from "next/server";
import {
  AI_HELPER_STAGE_GUIDANCE,
  type LessonStage,
} from "@lesson-script";
import {
  cannedReply,
  type ChipId,
  type HintLevel,
} from "@/lib/ai-helper/canned";

/** Body accepted by POST /api/ai-helper. */
export interface AIHelperRequest {
  chipId: ChipId;
  currentStepId: string;
  currentStage: LessonStage;
  recentTutorMessage: string;
  workspaceState?: {
    targetFraction?: string;
    visibleBlocks: string[];
    selectedBlocks: string[];
  };
  studentQuestion?: string;
  /** When chipId === "give-hint", which rung of the hint ladder is asked. */
  hintLevel?: HintLevel;
  /**
   * Short summary of prior chapters' tutor exchanges (one line per chapter).
   * Persisted by the client across chapter transitions so the tutor has
   * lightweight memory without a growing message history.
   */
  chapterMemory?: string;
}

export interface AIHelperResponse {
  text: string;
  source: "anthropic" | "canned";
}

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const MODEL = "claude-haiku-4-5";

const TUTOR_SYSTEM_PROMPT = `You are a warm elementary math tutor helping a child understand fraction equivalence.
Use short explanations, concrete examples, and encouraging language. Acknowledge feelings when the student expresses them, but always bring them gently back to the math.
Do not control or advance the official lesson.
Do not reveal direct answers to active check-for-understanding questions.
If the student asks for practice, give one small problem at a time.`;

/** Build the system prompt with stage-specific guidance from the script. A
 *  "chapter memory" line (if provided) is appended so the tutor remembers
 *  what was discussed in earlier chapters of the same lesson. */
function systemPrompt(stage: LessonStage, chapterMemory?: string): string {
  const guidance = AI_HELPER_STAGE_GUIDANCE[stage] ?? "";
  const memory = chapterMemory?.trim()
    ? `\n\nWhat the student has worked on so far in this lesson:\n${chapterMemory.trim()}`
    : "";
  const base = guidance
    ? `${TUTOR_SYSTEM_PROMPT}\n\n${guidance}`
    : TUTOR_SYSTEM_PROMPT;
  return `${base}${memory}`;
}

/** Compose the single-turn user message from the request context. */
function userMessage(req: AIHelperRequest): string {
  const ws = req.workspaceState;
  const wsLine = ws
    ? `Workspace: target=${ws.targetFraction ?? "—"}; visible=[${ws.visibleBlocks.join(", ")}]; selected=[${ws.selectedBlocks.join(", ")}].`
    : "";
  return [
    `Current lesson step: ${req.currentStepId} (stage: ${req.currentStage}).`,
    `Recent tutor message: ${req.recentTutorMessage}`,
    wsLine,
    req.studentQuestion
      ? `Student asked: ${req.studentQuestion}`
      : `Student tapped the "${req.chipId}" chip — respond accordingly.`,
    req.chipId === "give-hint" && req.hintLevel
      ? `Hint level requested: ${req.hintLevel}/3. Level 1 = open question; Level 2 = pointer to the right tool/move; Level 3 = near-answer but still asks the student to confirm.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * POST /api/ai-helper
 *
 * Wraps the Anthropic Messages API when ANTHROPIC_API_KEY is set; falls back
 * to a deterministic canned reply otherwise (or on error). Never advances
 * the lesson.
 */
export async function POST(request: Request): Promise<Response> {
  let body: AIHelperRequest;
  try {
    body = (await request.json()) as AIHelperRequest;
  } catch {
    return NextResponse.json(
      { text: "I could not read that request.", source: "canned" },
      { status: 400 },
    );
  }

  if (!body || !body.chipId || !body.currentStage) {
    return NextResponse.json(
      { text: "Missing helper context.", source: "canned" },
      { status: 400 },
    );
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json<AIHelperResponse>({
      text: cannedReply(body.chipId, body.currentStage, body.hintLevel),
      source: "canned",
    });
  }

  try {
    const response = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        system: systemPrompt(body.currentStage, body.chapterMemory),
        messages: [{ role: "user", content: userMessage(body) }],
      }),
    });

    if (!response.ok) throw new Error(`Anthropic ${response.status}`);
    const json = (await response.json()) as {
      content?: Array<{ text?: string }>;
    };
    const text = json.content?.[0]?.text;
    if (typeof text !== "string" || text.length === 0) {
      throw new Error("Empty Anthropic response");
    }
    return NextResponse.json<AIHelperResponse>({ text, source: "anthropic" });
  } catch {
    return NextResponse.json<AIHelperResponse>({
      text: cannedReply(body.chipId, body.currentStage, body.hintLevel),
      source: "canned",
    });
  }
}
