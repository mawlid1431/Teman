import { Body, Controller, Logger, Post, ServiceUnavailableException, StreamableFile } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Throttle } from "@nestjs/throttler";
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { FISH_VOICES, SPEECH_VOICES, isFishVoice, type FishVoice } from "./fish-voices";

const FISH_TTS_URL = "https://api.fish.audio/v1/tts";
/** Free fair-use models. If one misses, the next still speaks (browser TTS is the final handoff). */
const FREE_MODELS = ["s3-pro-free", "s2.1-pro-free"] as const;
const FREE_MODEL = FREE_MODELS[0];
const TIMEOUT_MS = 20_000;

export class SpeakDto {
  @IsString()
  @MinLength(1)
  @MaxLength(600)
  text!: string;

  @IsOptional()
  @IsIn(SPEECH_VOICES)
  voice?: FishVoice;
}

// Turns TEMAN's reply into natural human speech (mp3) with Fish Audio. The text is TEMAN's own
// reply and is never stored. When it fails, the app falls back to the browser's voice.
@Controller("voice")
export class SpeechController {
  private readonly logger = new Logger(SpeechController.name);

  constructor(private readonly config: ConfigService) {}

  // A call can have many short replies; 120 per 10 minutes per user is plenty.
  @Throttle({ default: { ttl: 600_000, limit: 120 } })
  @Post("speak")
  async speak(@Body() body: SpeakDto): Promise<StreamableFile> {
    const apiKey = this.config.get<string>("speech.fishApiKey") ?? "";
    if (!apiKey) throw new ServiceUnavailableException("Speech is not configured");

    const fallbackVoice = this.config.get<string>("speech.defaultVoice") ?? "aina";
    const voice: FishVoice = body.voice ?? (isFishVoice(fallbackVoice) ? fallbackVoice : "aina");
    const configured = this.config.get<string>("speech.fishModel") ?? FREE_MODEL;
    // Prefer configured model; if it misses (402/5xx/network), walk the free chain so speech still works.
    const chain = [configured, ...FREE_MODELS.filter((m) => m !== configured)];
    let response: Response | null = null;
    for (const model of chain) {
      response = await this.fish(apiKey, model, body.text, FISH_VOICES[voice]);
      if (response?.ok) break;
      const status = response?.status ?? "network";
      if (status === 402 || status === 429 || status === "network" || (typeof status === "number" && status >= 500)) {
        this.logger.warn(`speech.miss model=${model} status=${status}; trying next`);
        continue;
      }
      break;
    }

    if (!response?.ok) {
      this.logger.warn(`speech.failed ${response?.status ?? "network"}`);
      throw new ServiceUnavailableException("Speech is not available right now");
    }
    const audio = Buffer.from(await response.arrayBuffer());
    if (audio.length === 0) throw new ServiceUnavailableException("Speech is not available right now");
    return new StreamableFile(audio, { type: "audio/mpeg", length: audio.length });
  }

  private fish(apiKey: string, model: string, text: string, referenceId: string): Promise<Response | null> {
    return fetch(FISH_TTS_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", model },
      body: JSON.stringify({
        text,
        reference_id: referenceId,
        format: "mp3",
        mp3_bitrate: 128,
        // "normal" works on free models; "low" is paid-only on s3-pro-free.
        latency: "normal",
        normalize: true,
        prosody: { speed: 1, volume: 0 },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => null);
  }
}
