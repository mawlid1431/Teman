import { registerAs } from "@nestjs/config";

/** One origin, or a comma-separated list (Vercel prod + preview). */
function corsOrigins(raw: string | undefined): string | string[] {
  const list = (raw ?? "http://localhost:3000")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (list.length === 0) return "http://localhost:3000";
  return list.length === 1 ? (list[0] as string) : list;
}

export const appConfig = registerAs("app", () => ({
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: corsOrigins(process.env.CORS_ORIGIN),
}));

// OpenRouter is used with free models only (ids ending in ":free"); paid ids are ignored.
const isFree = (model: string): boolean => model.endsWith(":free");
const FREE_DEFAULT = "nvidia/nemotron-3.5-super-vl:free";
const configuredModel = process.env.OPENROUTER_MODEL ?? FREE_DEFAULT;

export const aiConfig = registerAs("ai", () => ({
  // A second free-tier key takes over when the first one's daily quota is used up.
  openRouterApiKeys: [process.env.OPENROUTER_API_KEY ?? "", process.env.OPENROUTER_API_KEY_2 ?? ""].filter(Boolean),
  model: isFree(configuredModel) ? configuredModel : FREE_DEFAULT,
  maxOutputTokens: 1500,
  // Comma-separated backup models, tried in order when the main model fails or is rate-limited.
  fallbackModels: (process.env.OPENROUTER_FALLBACK_MODELS ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item && isFree(item)),
  // Backup provider on Groq's free tier, used when OpenRouter's free quota is used up.
  groqApiKey: process.env.GROQ_API_KEY ?? "",
  // Comma-separated, tried in order (each model has its own free per-minute limit).
  groqModels: (process.env.GROQ_MODELS ?? "openai/gpt-oss-120b,openai/gpt-oss-20b")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),
  // Optional last provider in the model router; unused without a key. No default model id.
  openAiApiKey: process.env.OPENAI_API_KEY ?? "",
  openAiModels: (process.env.OPENAI_MODELS ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),
}));

// TEMAN's spoken voice: Fish Audio text-to-speech (human-sounding, speaks Malay and English).
// Voices are listed in modules/voice/fish-voices.ts. Without a key the app uses the browser voice.
export const speechConfig = registerAs("speech", () => ({
  fishApiKey: process.env.FISH_AUDIO_API_KEY ?? "",
  // Free by default (fair-use). Set FISH_AUDIO_MODEL=s3-pro only if you have API credit.
  fishModel: process.env.FISH_AUDIO_MODEL ?? "s3-pro-free",
  defaultVoice: process.env.FISH_AUDIO_VOICE ?? "aina",
  // Primary live call agent, created by `bun run fish:agent` (writes this id to .env).
  fishAgentId: process.env.FISH_AGENT_ID ?? "",
  // Optional backup Fish agent ids (comma-separated). Tried in order when the primary session fails.
  fishAgentIds: (process.env.FISH_AGENT_IDS ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),
  // Paid Fish Voice Agent sessions (per-minute). Default off = free Call (browser mic + free LLM + free TTS).
  useFishAgent: process.env.CALL_USE_FISH_AGENT === "true",
  // The name the call agent introduces itself with.
  agentName: process.env.CALL_AGENT_NAME ?? "TEMAN",
}));

export const dbConfig = registerAs("db", () => ({
  url: process.env.DATABASE_URL ?? "",
}));

// Reminders: web push (VAPID keys from `bun run push:keys`) and the Telegram bot (BotFather token).
export const remindersConfig = registerAs("reminders", () => ({
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? "",
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? "",
  vapidSubject: process.env.VAPID_SUBJECT ?? "https://localhost",
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN ?? "",
}));
