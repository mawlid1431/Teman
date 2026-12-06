import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { ChatMessage, Completion, ToolCall, ToolDefinition } from "./chat.types";
import { CircuitBreaker, type CircuitState } from "./circuit-breaker";
import { type AiSettings, buildRegistry, eligible, type ModelProfile, type ModelRequest, type ModelRoute, type ProviderId } from "./model-registry";

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;
type RouterLogger = { log(message: string): void; warn(message: string): void };

export type ModelHealth = {
  id: string;
  state: CircuitState;
  calls: number;
  failures: number;
  p50Ms: number | null;
  lastError: string | null;
};

// quota = this model is busy; account = the key's quota is used up or the key is rejected.
type FailureKind = "quota" | "account" | "transient" | "request";
type Attempt =
  | { ok: true; content: string | null; toolCalls: ToolCall[]; usage: string }
  | { ok: false; error: string; kind: FailureKind; retryAfterMs: number | null };

type CompletionResponse = {
  choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] } }[];
  usage?: { prompt_tokens: number; completion_tokens: number };
};

const PROVIDERS: Record<ProviderId, { endpoint: string; quotaCooldownMs: number }> = {
  // A busy free model on OpenRouter usually frees up within minutes; the others keep answering.
  openrouter: { endpoint: "https://openrouter.ai/api/v1/chat/completions", quotaCooldownMs: 2 * 60_000 },
  // Groq's free limits are per minute and per model.
  groq: { endpoint: "https://api.groq.com/openai/v1/chat/completions", quotaCooldownMs: 60_000 },
  openai: { endpoint: "https://api.openai.com/v1/chat/completions", quotaCooldownMs: 60_000 },
};
// A rejected key stays skipped for a while; a used-up daily quota until its reset (or an hour).
const AUTH_COOLDOWN_MS = 10 * 60_000;
const ACCOUNT_QUOTA_COOLDOWN_MS = 60 * 60_000;
const ACCOUNT_QUOTA = /per[- ]day|daily|credits|quota/i;
// Free reasoning models think before they answer: allow time for both.
const ROUTE_TIMEOUT_MS: Record<ModelRoute, number> = { "tool-planning": 30_000 };
// Failover across many free models must not keep the user waiting: past this, the rule-based
// planner answers instead.
const ROUTE_BUDGET_MS: Record<ModelRoute, number> = { "tool-planning": 45_000 };
const MIN_ATTEMPT_MS = 3_000;
const LATENCY_SAMPLES = 50;

/**
 * Picks a model per route from the registry, skips models whose circuit is open, and fails over in
 * order (MULTI_AGENT_ARCHITECTURE.md 9). Messages are provider-neutral, so the next model continues
 * the same turn. Logs carry model ids, status codes and latency only, never content.
 */
export class ModelRouterCore {
  private readonly registry: ModelProfile[];
  private readonly breakers = new Map<string, CircuitBreaker>();
  private readonly stats = new Map<string, { calls: number; failures: number; latencies: number[]; lastError: string | null }>();

  constructor(
    settings: AiSettings,
    private readonly fetcher: Fetcher = fetch,
    private readonly now: () => number = Date.now,
    private readonly logger: RouterLogger = new Logger("ModelRouter"),
  ) {
    this.registry = buildRegistry(settings);
  }

  isConfigured(): boolean {
    return this.registry.length > 0;
  }

  async complete(route: ModelRoute, messages: ChatMessage[], tools: ToolDefinition[]): Promise<Completion> {
    const request: ModelRequest = { route, messages, tools };
    const candidates = this.registry.filter((profile) => eligible(profile, request));
    if (candidates.length === 0) throw new Error("ai.no_eligible_model");

    let lastError = "all_circuits_open";
    const deadline = this.now() + ROUTE_BUDGET_MS[route];
    for (const profile of candidates) {
      const breaker = this.breaker(profile.id);
      const account = this.breaker(`account:${profile.account}`);
      if (!account.canTry() || !breaker.canTry()) continue;
      const remaining = deadline - this.now();
      if (remaining < MIN_ATTEMPT_MS) {
        lastError = "turn_budget_spent";
        break;
      }
      const started = this.now();
      const attempt = await this.attempt(profile, request, Math.min(ROUTE_TIMEOUT_MS[route], remaining));
      const latency = this.now() - started;
      if (attempt.ok) {
        breaker.recordSuccess();
        account.recordSuccess();
        this.record(profile.id, latency, null);
        this.logger.log(`ai.answered ${profile.id} route=${route} ms=${latency} tokens=${attempt.usage}`);
        return { content: attempt.content, toolCalls: attempt.toolCalls, modelId: profile.id };
      }
      this.record(profile.id, latency, attempt.error);
      if (attempt.kind === "quota") breaker.trip(attempt.retryAfterMs ?? PROVIDERS[profile.provider].quotaCooldownMs);
      else if (attempt.kind === "account") account.trip(attempt.retryAfterMs ?? AUTH_COOLDOWN_MS);
      else if (attempt.kind === "transient") breaker.recordFailure();
      lastError = attempt.error;
      this.logger.warn(`ai.failover from=${profile.id} reason=${attempt.error}`);
    }
    throw new Error(`ai.all_models_unavailable ${lastError}`);
  }

  snapshot(): ModelHealth[] {
    return this.registry.map((profile) => {
      const stat = this.stats.get(profile.id);
      return {
        id: profile.id,
        state: this.breaker(`account:${profile.account}`).state() === "open" ? "open" : this.breaker(profile.id).state(),
        calls: stat?.calls ?? 0,
        failures: stat?.failures ?? 0,
        p50Ms: stat ? median(stat.latencies) : null,
        lastError: stat?.lastError ?? null,
      };
    });
  }

  private async attempt(profile: ModelProfile, request: ModelRequest, timeoutMs: number): Promise<Attempt> {
    let response: Response;
    try {
      response = await this.fetcher(PROVIDERS[profile.provider].endpoint, {
        method: "POST",
        signal: AbortSignal.timeout(timeoutMs),
        headers: this.headers(profile),
        body: JSON.stringify(this.body(profile, request)),
      });
    } catch (error) {
      const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      return { ok: false, error: timedOut ? "timeout" : "network", kind: "transient", retryAfterMs: null };
    }
    if (!response.ok) {
      const status = response.status;
      const retryAfter = Number(response.headers.get("retry-after"));
      let retryAfterMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : null;
      if (status === 429 && ACCOUNT_QUOTA.test(await response.text())) {
        // OpenRouter sends the reset time (epoch ms) when the key's free daily quota is used up.
        const reset = Number(response.headers.get("x-ratelimit-reset")) - this.now();
        retryAfterMs = Number.isFinite(reset) && reset > 0 ? reset : ACCOUNT_QUOTA_COOLDOWN_MS;
        return { ok: false, error: "http_429_account", kind: "account", retryAfterMs };
      }
      const kind: FailureKind =
        status === 429 ? "quota" : status === 401 || status === 402 || status === 403 ? "account" : status >= 500 ? "transient" : "request";
      return { ok: false, error: `http_${status}`, kind, retryAfterMs };
    }
    const data = (await response.json()) as CompletionResponse;
    const message = data.choices?.[0]?.message;
    // Providers sometimes answer 200 with an error body; the next model gets a turn.
    if (!message) return { ok: false, error: "empty_response", kind: "transient", retryAfterMs: null };
    const usage = data.usage ? `${data.usage.prompt_tokens}+${data.usage.completion_tokens}` : "?";
    return { ok: true, content: message.content ?? null, toolCalls: message.tool_calls ?? [], usage };
  }

  private headers(profile: ModelProfile): Record<string, string> {
    return {
      Authorization: `Bearer ${profile.apiKey}`,
      "Content-Type": "application/json",
      ...(profile.provider === "openrouter" && { "X-Title": "TEMAN" }),
    };
  }

  private body(profile: ModelProfile, request: ModelRequest): Record<string, unknown> {
    const common = { messages: request.messages, ...(request.tools.length > 0 && { tools: request.tools }) };
    switch (profile.provider) {
      case "openrouter":
        return {
          model: profile.model,
          ...common,
          max_tokens: profile.maxOutputTokens,
          // A little variety so TEMAN doesn't repeat the same phrases; tools still validate everything.
          temperature: 0.7,
          // Keep hidden reasoning short and out of the reply (ignored by non-reasoning models).
          reasoning: { effort: "low", exclude: true },
        };
      case "groq":
        return { model: profile.model, ...common, max_tokens: profile.maxOutputTokens, temperature: 0.7, reasoning_effort: "low", reasoning_format: "hidden" };
      case "openai":
        return { model: profile.model, ...common, max_completion_tokens: profile.maxOutputTokens };
    }
  }

  private breaker(id: string): CircuitBreaker {
    let breaker = this.breakers.get(id);
    if (!breaker) {
      breaker = new CircuitBreaker(undefined, this.now);
      this.breakers.set(id, breaker);
    }
    return breaker;
  }

  private record(id: string, latency: number, error: string | null): void {
    const stat = this.stats.get(id) ?? { calls: 0, failures: 0, latencies: [], lastError: null };
    stat.calls += 1;
    if (error) {
      stat.failures += 1;
      stat.lastError = error;
    }
    stat.latencies = [...stat.latencies, latency].slice(-LATENCY_SAMPLES);
    this.stats.set(id, stat);
  }
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? null;
}

@Injectable()
export class ModelRouter extends ModelRouterCore {
  constructor(config: ConfigService) {
    super(config.getOrThrow<AiSettings>("ai"));
  }
}
