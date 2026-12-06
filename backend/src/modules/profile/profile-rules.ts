import type { Profile } from "./profile.types";

const MYT_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** PRD F14: a comeback is 3 or more days since the user was last active. */
export const COMEBACK_DAYS = 3;
export const ENERGY_MIN = 1;
export const ENERGY_MAX = 5;
export const NAME_MAX = 40;

/** Calendar day in Malaysia time, "YYYY-MM-DD". */
export function mytDay(date: Date): string {
  return new Date(date.getTime() + MYT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Whole days since the last visit, or null for a first visit. */
export function daysAway(lastActiveAt: string | null, now: Date): number | null {
  if (!lastActiveAt) return null;
  return Math.floor((now.getTime() - new Date(lastActiveAt).getTime()) / DAY_MS);
}

export function isComeback(lastActiveAt: string | null, now: Date): boolean {
  const days = daysAway(lastActiveAt, now);
  return days !== null && days >= COMEBACK_DAYS;
}

export function clampEnergy(value: number): number {
  return Math.min(ENERGY_MAX, Math.max(ENERGY_MIN, Math.round(value)));
}

const struggleText: Record<Profile["struggles"][number], string> = {
  starting: "getting started",
  time: "managing time",
  focus: "staying focused",
  remembering: "remembering deadlines",
  overwhelm: "feeling overwhelmed",
  phone: "phone distraction",
};

const toneText: Record<Profile["tone"], string> = {
  gentle: "gentle and calm",
  direct: "short and direct",
  cheerful: "cheerful and upbeat",
};

const languageText: Record<Profile["language"], string> = {
  ms: "Bahasa Melayu",
  en: "English",
  mixed: "mixed BM and English",
};

function energyAdvice(energy: number): string {
  if (energy <= 2) return "Energy is low today: keep steps small (5-10 min), suggest one step only, be extra kind.";
  if (energy >= 4) return "Energy is good today: a good time for the hardest step.";
  return "Energy is okay today: normal 10-15 min steps.";
}

/** Short user context for the system prompt (AI_AGENT_PERSONA.md 2). No sensitive data. */
export function profileContext(profile: Profile | null, energyToday: number | null, welcomeBack: boolean): string {
  const lines: string[] = [];
  if (profile) {
    if (profile.name) lines.push(`- Name: ${profile.name}`);
    lines.push(`- Preferred language: ${languageText[profile.language]}`);
    if (profile.struggles.length) lines.push(`- Finds hard: ${profile.struggles.map((item) => struggleText[item]).join(", ")}`);
    if (profile.bestEnergyTime) lines.push(`- Best energy time: ${profile.bestEnergyTime}. Suggest hard steps then.`);
    if (profile.lifeArea) lines.push(`- Main life area: ${profile.lifeArea}`);
    lines.push(`- Wants TEMAN to sound: ${toneText[profile.tone]}`);
  }
  if (energyToday !== null) lines.push(`- Energy check-in today: ${energyToday}/5. ${energyAdvice(energyToday)}`);
  if (welcomeBack) {
    lines.push("- The user is back after a few days away. Welcome them warmly, offer ONE small step, never mention missed tasks.");
  }
  return lines.length ? `\n\nABOUT THIS USER\n${lines.join("\n")}` : "";
}
