// TEMAN's voices: public Fish Audio voice models made for Malay, picked 6 Dec 2026 from
// GET https://api.fish.audio/model?language=ms. Only generic voices: no cartoon characters,
// celebrities or politicians. The key is what the app stores; the id is Fish Audio's reference_id.
export const FISH_VOICES = {
  aina: "397afaba08334fa48fd839a8ae98e984", // "Gadis Malaysia": young woman, friendly and calming
  siti: "97af820cf2014e0f89ed67aaaa02fb83", // "Suara Wanita Warga Emas": older woman, clear and calm
  hakim: "e0c2854a95be4d008209b2bfdc713e86", // "Malaysia": middle-aged man, friendly and clear
  farid: "80bc7e9a0ada4f4e8642e92ab45bd0c2", // "Suara Lelaki Sopan": young man, polite and clear
} as const;

export type FishVoice = keyof typeof FISH_VOICES;
export const SPEECH_VOICES = Object.keys(FISH_VOICES) as FishVoice[];

export function isFishVoice(value: string): value is FishVoice {
  return Object.hasOwn(FISH_VOICES, value);
}
