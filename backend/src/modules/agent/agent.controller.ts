import { Body, Controller, Get, Post, Query, ServiceUnavailableException } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { IsArray, IsIn, IsObject, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { CurrentUser } from "../auth/current-user.decorator";
import { ProfileService } from "../profile/profile.service";
import { SPEECH_VOICES, type FishVoice } from "../voice/fish-voices";
import { AgentService } from "./agent.service";
import type { AgentReply, Locale } from "./agent.types";
import { callVariables, FishAgentClient } from "./fish-agent";
import { CALL_TOOL_NAMES } from "./tools";

export class AgentMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  text!: string;

  @IsIn(["en", "ms"])
  locale: Locale = "en";

  /** "call" uses the live-companion prompt (free call path). */
  @IsOptional()
  @IsIn(["voice", "call"])
  channel: "voice" | "call" = "voice";
}

export class CallOpenDto {
  @IsIn(["en", "ms"])
  locale: Locale = "ms";
}

export class CallSessionDto {
  @IsIn(["en", "ms"])
  locale: Locale = "ms";

  @IsOptional()
  @IsIn(SPEECH_VOICES)
  voice?: FishVoice;
}

export class CallToolDto {
  @IsIn(CALL_TOOL_NAMES)
  name!: (typeof CALL_TOOL_NAMES)[number];

  @IsObject()
  args: Record<string, unknown> = {};

  @IsIn(["en", "ms"])
  locale: Locale = "ms";
}

export class CallMemoryTurnDto {
  @IsIn(["user", "assistant"])
  role!: "user" | "assistant";

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  content!: string;
}

export class CallMemoryDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CallMemoryTurnDto)
  turns!: CallMemoryTurnDto[];
}

@Controller("agent")
export class AgentController {
  constructor(
    private readonly agent: AgentService,
    private readonly fish: FishAgentClient,
    private readonly profiles: ProfileService,
  ) {}

  // TECH_STACK.md 7: 30 agent requests per user per 10 minutes.
  @Throttle({ default: { ttl: 600_000, limit: 30 } })
  @Post("message")
  message(@CurrentUser() userId: string, @Body() body: AgentMessageDto): Promise<AgentReply> {
    return this.agent.handle(userId, body.text, body.locale, body.channel ?? "voice");
  }

  /** Warm opener for the free companion call (when Fish Agent sessions are unavailable). */
  @Throttle({ default: { ttl: 600_000, limit: 20 } })
  @Post("call/open")
  callOpen(@CurrentUser() userId: string, @Body() body: CallOpenDto): Promise<AgentReply> {
    return this.agent.openCall(userId, body.locale);
  }

  /** Starts a live call with the Fish Audio agent: a one-time session token, and the name it introduces itself with. */
  @Throttle({ default: { ttl: 600_000, limit: 10 } })
  @Post("call/session")
  async callSession(@CurrentUser() userId: string, @Body() body: CallSessionDto): Promise<{ token: unknown; agentName: string }> {
    // Fail fast so the browser can use its fallback without the caller hearing extra rings.
    if (!this.fish.sessionsAvailable()) throw new ServiceUnavailableException("The call agent is not available");
    const [context, userName] = await Promise.all([this.agent.callContext(userId, body.locale), this.profiles.nameOf(userId)]);
    const token = await this.fish.createSession({ userId, locale: body.locale, userName, context, voice: body.voice });
    return { token, agentName: this.fish.agentName() };
  }

  /**
   * What the call agent should know (name, language, calendar), for calls the browser starts
   * itself with the public agent id while the backend has no Fish key.
   */
  @Throttle({ default: { ttl: 600_000, limit: 20 } })
  @Get("call/context")
  async callContext(@CurrentUser() userId: string, @Query("locale") locale?: string): Promise<Record<string, string>> {
    const lang: Locale = locale === "en" ? "en" : "ms";
    const [context, userName] = await Promise.all([this.agent.callContext(userId, lang), this.profiles.nameOf(userId)]);
    return callVariables(lang, userName, context, this.fish.agentName());
  }

  /** A tool the call agent asked for (relayed by the browser): save a task, a reminder, ... */
  @Throttle({ default: { ttl: 600_000, limit: 60 } })
  @Post("call/tool")
  callTool(@CurrentUser() userId: string, @Body() body: CallToolDto): Promise<Record<string, unknown>> {
    return this.agent.runCallTool(userId, body.name, body.args, body.locale);
  }

  /** After a Fish call ends: keep a short session memory for the next text / free-call turn. */
  @Throttle({ default: { ttl: 600_000, limit: 30 } })
  @Post("call/memory")
  callMemory(@CurrentUser() userId: string, @Body() body: CallMemoryDto): { ok: true } {
    this.agent.rememberCall(userId, body.turns.slice(-12));
    return { ok: true };
  }
}
