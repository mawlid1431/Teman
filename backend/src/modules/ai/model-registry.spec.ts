import { describe, expect, test } from "bun:test";
import type { ToolDefinition } from "./chat.types";
import { type AiSettings, buildRegistry, eligible, estimateTokens } from "./model-registry";

const SETTINGS: AiSettings = {
  openRouterApiKeys: ["or-key"],
  model: "main/model:free",
  fallbackModels: ["backup/model:free", "main/model:free"],
  maxOutputTokens: 1500,
  groqApiKey: "groq-key",
  groqModels: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
  openAiApiKey: "",
  openAiModels: [],
};

const TOOL: ToolDefinition = { type: "function", function: { name: "create_task", description: "x", parameters: {} } };

describe("model registry", () => {
  test("every OpenRouter model (no duplicates) comes first, then Groq models", () => {
    expect(buildRegistry(SETTINGS).map((profile) => profile.id)).toEqual([
      "openrouter:main/model:free",
      "openrouter:backup/model:free",
      "groq:openai/gpt-oss-120b",
      "groq:openai/gpt-oss-20b",
    ]);
  });

  test("a second OpenRouter key repeats the models on its own account, before Groq", () => {
    const registry = buildRegistry({ ...SETTINGS, openRouterApiKeys: ["or-key", "or-key-2"] });
    expect(registry.map((profile) => profile.id).slice(0, 4)).toEqual([
      "openrouter:main/model:free",
      "openrouter:backup/model:free",
      "openrouter#2:main/model:free",
      "openrouter#2:backup/model:free",
    ]);
    expect(registry[2]?.apiKey).toBe("or-key-2");
  });

  test("providers without a key are left out", () => {
    const registry = buildRegistry({ ...SETTINGS, groqApiKey: "", openAiModels: ["some-model"] });
    expect(new Set(registry.map((profile) => profile.provider))).toEqual(new Set(["openrouter"]));
  });

  test("OpenAI models join last when a key is set", () => {
    const registry = buildRegistry({ ...SETTINGS, openAiApiKey: "oa-key", openAiModels: ["oa-model"] });
    expect(registry.at(-1)?.id).toBe("openai:oa-model");
  });

  test("a model without tool calling is not used when tools are sent", () => {
    const [profile] = buildRegistry(SETTINGS);
    if (!profile) throw new Error("registry empty");
    const request = { route: "tool-planning" as const, messages: [{ role: "user" as const, content: "hi" }], tools: [TOOL] };
    expect(eligible(profile, request)).toBe(true);
    expect(eligible({ ...profile, toolCalling: "none" }, request)).toBe(false);
    expect(eligible({ ...profile, toolCalling: "none" }, { ...request, tools: [] })).toBe(true);
  });

  test("a prompt bigger than the context window is not eligible", () => {
    const [profile] = buildRegistry(SETTINGS);
    if (!profile) throw new Error("registry empty");
    const big = { route: "tool-planning" as const, messages: [{ role: "user" as const, content: "a".repeat(40_000) }], tools: [] };
    expect(estimateTokens(big.messages, [])).toBeGreaterThan(9_000);
    expect(eligible({ ...profile, contextTokens: 8_000 }, big)).toBe(false);
    expect(eligible(profile, big)).toBe(true);
  });
});
