import { Controller, Get } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { type ModelHealth, ModelRouter } from "../ai/model-router";
import { Public } from "../auth/public.decorator";

type HealthResponse = {
  status: "ok";
  ai: "openrouter" | "fallback";
  db: "neon" | "memory";
  // Circuit state, counts and latency per model; no user data or message content.
  models: ModelHealth[];
};

@Controller("health")
export class HealthController {
  constructor(
    private readonly config: ConfigService,
    private readonly router: ModelRouter,
  ) {}

  @Public()
  @Get()
  check(): HealthResponse {
    return {
      status: "ok",
      ai: this.router.isConfigured() ? "openrouter" : "fallback",
      db: this.config.get<string>("db.url") ? "neon" : "memory",
      models: this.router.snapshot(),
    };
  }
}
