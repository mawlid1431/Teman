// The voice TEMAN speaks with (Fish Audio voices, served by the backend's /voice/speak; the backend
// maps each name to a Fish Audio voice in modules/voice/fish-voices.ts). Kept in this browser.
export const SPEECH_VOICES = ["aina", "siti", "hakim", "farid"] as const;
export type SpeechVoice = (typeof SPEECH_VOICES)[number];

export const DEFAULT_VOICE: SpeechVoice = "aina";
const VOICE_KEY = "teman-voice";

export function getVoiceChoice(): SpeechVoice {
  try {
    const stored = localStorage.getItem(VOICE_KEY);
    return (SPEECH_VOICES as readonly string[]).includes(stored ?? "") ? (stored as SpeechVoice) : DEFAULT_VOICE;
  } catch {
    return DEFAULT_VOICE;
  }
}

export function setVoiceChoice(voice: SpeechVoice): void {
  try {
    localStorage.setItem(VOICE_KEY, voice);
  } catch {
    // Storage blocked: the default voice is used.
  }
}
