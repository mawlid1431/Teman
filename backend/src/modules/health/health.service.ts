import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Client } from "pg";
import { type ModelHealth, ModelRouter } from "../ai/model-router";

export type CheckState = "up" | "down" | "off";

export type HealthReport = {
  /** "ok" = everything configured is working; "degraded" = running, but a dependency is down. */
  status: "ok" | "degraded";
  startedAt: string;
  uptimeSeconds: number;
  commit: string | null;
  checks: {
    api: CheckState;
    database: CheckState;
    ai: CheckState;
    voice: CheckState;
    reminders: CheckState;
  };
  db: "neon" | "memory";
  ai: "openrouter" | "fallback";
  // Circuit state, counts and latency per model; no user data or message content.
  models: ModelHealth[];
};

const DB_TIMEOUT_MS = 3000;
const DB_CACHE_MS = 10_000;

// Builds the status shown at GET / and GET /v1/health. Only service states, never user data.
@Injectable()
export class HealthService {
  private readonly startedAt = new Date();
  private dbCache: { at: number; state: CheckState } | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly router: ModelRouter,
  ) {}

  async report(): Promise<HealthReport> {
    const database = await this.checkDatabase();
    const models = this.router.snapshot();
    const ai: CheckState = !this.router.isConfigured()
      ? "off"
      : models.length > 0 && models.every((model) => model.state === "open")
        ? "down"
        : "up";
    const checks = {
      api: "up" as const,
      database,
      ai,
      voice: (this.config.get<string>("speech.fishApiKey") ? "up" : "off") as CheckState,
      reminders: (this.config.get<string>("reminders.telegramBotToken") || this.config.get<string>("reminders.vapidPublicKey")
        ? "up"
        : "off") as CheckState,
    };
    return {
      status: Object.values(checks).includes("down") ? "degraded" : "ok",
      startedAt: this.startedAt.toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      checks,
      db: this.config.get<string>("db.url") ? "neon" : "memory",
      ai: this.router.isConfigured() ? "openrouter" : "fallback",
      models,
    };
  }

  /** SELECT 1 against Neon, with a short timeout. Cached briefly so health polling stays cheap. */
  private async checkDatabase(): Promise<CheckState> {
    const url = this.config.get<string>("db.url");
    if (!url) return "off";
    if (this.dbCache && Date.now() - this.dbCache.at < DB_CACHE_MS) return this.dbCache.state;

    const client = new Client({ connectionString: url, connectionTimeoutMillis: DB_TIMEOUT_MS });
    let state: CheckState = "down";
    try {
      await client.connect();
      await client.query("SELECT 1");
      state = "up";
    } catch {
      state = "down";
    } finally {
      await client.end().catch(() => undefined);
    }
    this.dbCache = { at: Date.now(), state };
    return state;
  }
}
