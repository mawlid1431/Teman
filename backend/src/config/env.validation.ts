import { plainToInstance, Type } from "class-transformer";
import { IsEnum, IsInt, IsOptional, IsString, Max, Min, validateSync } from "class-validator";

enum Environment {
  Development = "development",
  Production = "production",
  Test = "test",
}

class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment = Environment.Development;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 4000;

  @IsString()
  CORS_ORIGIN: string = "http://localhost:3000";

  @IsOptional()
  @IsString()
  OPENROUTER_API_KEY?: string;

  @IsOptional()
  @IsString()
  OPENROUTER_API_KEY_2?: string;

  @IsOptional()
  @IsString()
  OPENROUTER_MODEL?: string;

  @IsOptional()
  @IsString()
  OPENROUTER_FALLBACK_MODELS?: string;

  @IsOptional()
  @IsString()
  GROQ_API_KEY?: string;

  @IsOptional()
  @IsString()
  GROQ_MODELS?: string;

  @IsOptional()
  @IsString()
  OPENAI_API_KEY?: string;

  @IsOptional()
  @IsString()
  OPENAI_MODELS?: string;

  @IsOptional()
  @IsString()
  FISH_AUDIO_API_KEY?: string;

  @IsOptional()
  @IsString()
  FISH_AUDIO_MODEL?: string;

  @IsOptional()
  @IsString()
  FISH_AUDIO_VOICE?: string;

  @IsOptional()
  @IsString()
  FISH_AGENT_ID?: string;

  @IsOptional()
  @IsString()
  FISH_AGENT_IDS?: string;

  /** "true" enables paid Fish Voice Agent sessions; anything else keeps Call free. */
  @IsOptional()
  @IsString()
  CALL_USE_FISH_AGENT?: string;

  @IsOptional()
  @IsString()
  CALL_AGENT_NAME?: string;

  @IsOptional()
  @IsString()
  CRON_SECRET?: string;

  @IsOptional()
  @IsString()
  DATABASE_URL?: string;

  @IsOptional()
  @IsString()
  APP_URL?: string;

  @IsOptional()
  @IsString()
  VAPID_PUBLIC_KEY?: string;

  @IsOptional()
  @IsString()
  VAPID_PRIVATE_KEY?: string;

  @IsOptional()
  @IsString()
  VAPID_SUBJECT?: string;

  @IsOptional()
  @IsString()
  TELEGRAM_BOT_TOKEN?: string;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, { enableImplicitConversion: true });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n${errors.toString()}`);
  }
  return validated;
}
