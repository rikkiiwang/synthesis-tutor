import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { POST, type AIHelperRequest } from "@/app/api/ai-helper/route";

const sampleRequest: AIHelperRequest = {
  chipId: "give-hint",
  currentStepId: "explore_free_play",
  currentStage: "exploration",
  recentTutorMessage: "Try to build a whole bar.",
};

function request(body: AIHelperRequest): Request {
  return new Request("http://localhost/api/ai-helper", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/ai-helper — canned fallback (no key)", () => {
  beforeEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
  });

  it("returns a canned reply when ANTHROPIC_API_KEY is unset", async () => {
    const res = await POST(request(sampleRequest));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.source).toBe("canned");
    expect(typeof json.text).toBe("string");
    expect(json.text.length).toBeGreaterThan(0);
  });

  it("400s on a malformed request body", async () => {
    const bad = new Request("http://localhost/api/ai-helper", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "not json",
    });
    const res = await POST(bad);
    expect(res.status).toBe(400);
  });
});

describe("/api/ai-helper — Anthropic path (key set, fetch mocked)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-test-key";
  });
  afterEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
    globalThis.fetch = originalFetch;
  });

  it("calls Anthropic Messages with the required headers and body shape", async () => {
    const captured: { url?: string; init?: RequestInit } = {};
    globalThis.fetch = vi.fn(async (url: unknown, init?: unknown) => {
      captured.url = String(url);
      captured.init = init as RequestInit;
      return new Response(
        JSON.stringify({ content: [{ text: "Real Anthropic reply" }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const res = await POST(request(sampleRequest));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.source).toBe("anthropic");
    expect(json.text).toBe("Real Anthropic reply");

    expect(captured.url).toContain("api.anthropic.com");
    const headers = captured.init?.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe("sk-ant-test-key");
    expect(headers["anthropic-version"]).toBe("2023-06-01");
    expect(headers["content-type"]).toBe("application/json");

    const body = JSON.parse(String(captured.init?.body));
    expect(body.model).toBe("claude-haiku-4-5");
    expect(typeof body.max_tokens).toBe("number");
    expect(typeof body.system).toBe("string");
    expect(body.system.length).toBeGreaterThan(0);
    expect(Array.isArray(body.messages)).toBe(true);
    expect(body.messages[0]).toMatchObject({ role: "user" });
  });

  it("falls back to canned text when Anthropic errors", async () => {
    globalThis.fetch = vi.fn(
      async () => new Response("nope", { status: 500 }),
    ) as unknown as typeof fetch;
    const res = await POST(request(sampleRequest));
    const json = await res.json();
    expect(json.source).toBe("canned");
    expect(json.text.length).toBeGreaterThan(0);
  });
});
