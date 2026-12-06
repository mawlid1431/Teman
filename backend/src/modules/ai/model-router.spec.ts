import { describe, expect, test } from "bun:test";
import type { ChatMessage } from "./chat.types";
import type { AiSettings } from "./model-registry";
import { type Fetcher, ModelRouterCore } from "./model-router";

const SETTINGS: AiSettings = {
  openRouterApiKeys: ["or-key"],
  model: "main/model:free",
  fallbackModels: ["backup/model:free"],
  maxOutputTokens: 1500,
  groqApiKey: "groq-key",
  groqModels: ["groq-a", "groq-b"],
  openAiApiKey: "",
  openAiModels: [],
};
const MESSAGES: ChatMessage[] = [{ role: "user", content: "Saya ada assignment due Friday" }];
const SILENT = { log: () => undefined, warn: () => undefined };

type Call = { url: string; key: string; model: string };
type Reply = number | { status: number; body: string };

/** Answers each request with the next reply queued for "<key> <model>" or "<model>" (default 200). */
function fakeFetch(replies: Record<string, Reply[]>, calls: Call[]): Fetcher {
  return async (url, init) => {
    const body = JSON.parse(String(init.body)) as { model: string };
    const key = String((init.headers as Record<string, string>).Authorization).replace("Bearer ", "");
    calls.push({ url, key, model: body.model });
    const reply = replies[`${key} ${body.model}`]?.shift() ?? replies[body.model]?.shift() ?? 200;
    const { status, text } = typeof reply === "number" ? { status: reply, text: "{}" } : { status: reply.status, text: reply.body };
    if (status !== 200) return new Response(text, { status });
    return Response.json({ choices: [{ message: { content: `hi from ${body.model}`, tool_calls: [] } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
  };
}

function router(replies: Record<string, Reply[]>, settings: AiSettings = SETTINGS) {
  let now = 0;
  const calls: Call[] = [];
  const core = new ModelRouterCore(settings, fakeFetch(replies, calls), () => now, SILENT);
  return { core, calls, advance: (ms: number) => (now += ms) };
}

const DAILY_QUOTA = { status: 429, body: '{"error":{"message":"Rate limit exceeded: free-models-per-day"}}' };

describe("model router", () => {
  test("a busy free model hands over to the next free model on OpenRouter", async () => {
    const { core } = router({ "main/model:free": [429] });
    expect((await core.complete("tool-planning", MESSAGES, [])).modelId).toBe("openrouter:backup/model:free");
    expect((await core.complete("tool-planning", MESSAGES, [])).modelId).toBe("openrouter:backup/model:free");
  });

  test("the busy model is tried again after its cooldown", async () => {
    const { core, advance } = router({ "main/model:free": [429] });
    await core.complete("tool-planning", MESSAGES, []);
    advance(2 * 60_000);
    expect((await core.complete("tool-planning", MESSAGES, [])).modelId).toBe("openrouter:main/model:free");
  });

  test("a used-up daily quota skips every model on that key and moves to the second key", async () => {
    const { core, calls } = router({ "or-key main/model:free": [DAILY_QUOTA] }, { ...SETTINGS, openRouterApiKeys: ["or-key", "or-key-2"] });
    expect((await core.complete("tool-planning", MESSAGES, [])).modelId).toBe("openrouter#2:main/model:free");
    expect(calls.map((call) => call.key)).toEqual(["or-key", "or-key-2"]);
    const health = Object.fromEntries(core.snapshot().map((item) => [item.id, item.state]));
    expect(health["openrouter:backup/model:free"]).toBe("open");
  });

  test("a rejected key fails over to Groq without trying its other models", async () => {
    const { core, calls } = router({ "main/model:free": [401] });
    expect((await core.complete("tool-planning", MESSAGES, [])).modelId).toBe("groq:groq-a");
    expect(calls.filter((call) => call.url.includes("openrouter")).length).toBe(1);
  });

  test("three server errors open a model's circuit; a bad request does not", async () => {
    const { core } = router({ "main/model:free": [500, 500, 500], "backup/model:free": [400] });
    for (let turn = 0; turn < 3; turn += 1) await core.complete("tool-planning", MESSAGES, []);
    const health = Object.fromEntries(core.snapshot().map((item) => [item.id, item]));
    expect(health["openrouter:main/model:free"]?.state).toBe("open");
    expect(health["openrouter:main/model:free"]?.failures).toBe(3);
    expect(health["openrouter:backup/model:free"]?.state).toBe("closed");
    expect(health["groq:groq-a"]?.calls).toBe(1);
  });

  test("throws when every model is unavailable, so the rule-based planner can answer", async () => {
    const { core } = router({ "main/model:free": [503], "backup/model:free": [503], "groq-a": [503], "groq-b": [503] });
    await expect(core.complete("tool-planning", MESSAGES, [])).rejects.toThrow("ai.all_models_unavailable");
  });

  test("stops failing over once the turn's time budget is spent", async () => {
    let now = 0;
    const calls: string[] = [];
    const slow: Fetcher = async (_url, init) => {
      calls.push((JSON.parse(String(init.body)) as { model: string }).model);
      now += 30_000;
      return new Response("{}", { status: 504 });
    };
    const core = new ModelRouterCore(SETTINGS, slow, () => now, SILENT);
    await expect(core.complete("tool-planning", MESSAGES, [])).rejects.toThrow("turn_budget_spent");
    expect(calls).toEqual(["main/model:free", "backup/model:free"]);
  });

  test("a 200 without choices counts as a failure and moves on", async () => {
    let first = true;
    const fetcher: Fetcher = async () => {
      if (first) {
        first = false;
        return Response.json({ error: { message: "upstream" } });
      }
      return Response.json({ choices: [{ message: { content: "ok" } }] });
    };
    const core = new ModelRouterCore(SETTINGS, fetcher, () => 0, SILENT);
    expect((await core.complete("tool-planning", MESSAGES, [])).modelId).toBe("openrouter:backup/model:free");
  });

  test("is not configured without any provider key", () => {
    const { core } = router({}, { ...SETTINGS, openRouterApiKeys: [], groqApiKey: "" });
    expect(core.isConfigured()).toBe(false);
  });
});
