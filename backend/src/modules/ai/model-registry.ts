import type { ChatMessage, ToolDefinition } from "./chat.types";

export type ProviderId = "openrouter" | "groq" | "openai";
// Only the Planner's route exists today; drafting, fast-chat, summarise and classify join with
// their agents (MULTI_AGENT_ARCHITECTURE.md 8).
export type ModelRoute = "tool-planning";

export type ModelProfile = {
  id: string;
  provider: ProviderId;
  /** Which key of the provider pays for it: a used-up or rejected key skips all its models. */
  account: string;
  apiKey: string;
  model: string;
  toolCalling: "reliable" | "basic" | "none";
  contextTokens: number;
  maxOutputTokens: number;
  routes: ModelRoute[];
};

export type AiSettings = {
  /** In order: the second key takes over when the first one's free quota is used up. */
  openRouterApiKeys: string[];
  model: string;
  fallbackModels: string[];
  maxOutputTokens: number;
  groqApiKey: string;
  groqModels: string[];
  openAiApiKey: string;
  openAiModels: string[];
};

export type ModelRequest = { route: ModelRoute; messages: ChatMessage[]; tools: ToolDefinition[] };

const DEFAULT_CONTEXT_TOKENS = 128_000;
// Groq counts max_tokens against the free 8k tokens-per-minute limit; replies need far less.
const GROQ_MAX_OUTPUT_TOKENS = 700;
const OPENAI_MAX_OUTPUT_TOKENS = 1000;

/**
 * Candidates in preference order: every OpenRouter model on the first key, then on the next key,
 * then Groq, then OpenAI. Capabilities are conservative until the golden set rates them.
 */
export function buildRegistry(settings: AiSettings): ModelProfile[] {
  const registry: ModelProfile[] = [];
  const base = { toolCalling: "reliable" as const, contextTokens: DEFAULT_CONTEXT_TOKENS, routes: ["tool-planning" as const] };
  const openRouterModels = [...new Set([settings.model, ...settings.fallbackModels].filter(Boolean))];
  settings.openRouterApiKeys.filter(Boolean).forEach((apiKey, index) => {
    const account = index === 0 ? "openrouter" : `openrouter#${index + 1}`;
    for (const model of openRouterModels) {
      registry.push({ ...base, id: `${account}:${model}`, provider: "openrouter", account, apiKey, model, maxOutputTokens: settings.maxOutputTokens });
    }
  });
  if (settings.groqApiKey) {
    for (const model of settings.groqModels) {
      registry.push({ ...base, id: `groq:${model}`, provider: "groq", account: "groq", apiKey: settings.groqApiKey, model, maxOutputTokens: GROQ_MAX_OUTPUT_TOKENS });
    }
  }
  if (settings.openAiApiKey) {
    for (const model of settings.openAiModels) {
      registry.push({ ...base, id: `openai:${model}`, provider: "openai", account: "openai", apiKey: settings.openAiApiKey, model, maxOutputTokens: OPENAI_MAX_OUTPUT_TOKENS });
    }
  }
  return registry;
}

/** Rough token count (about 4 characters per token), enough to keep prompts inside the window. */
export function estimateTokens(messages: ChatMessage[], tools: ToolDefinition[]): number {
  return Math.ceil((JSON.stringify(messages).length + JSON.stringify(tools).length) / 4);
}

/** Hard requirements: models are not interchangeable (MULTI_AGENT_ARCHITECTURE.md 9). */
export function eligible(profile: ModelProfile, request: ModelRequest): boolean {
  if (!profile.routes.includes(request.route)) return false;
  if (request.tools.length > 0 && profile.toolCalling === "none") return false;
  return estimateTokens(request.messages, request.tools) + profile.maxOutputTokens <= profile.contextTokens;
}
