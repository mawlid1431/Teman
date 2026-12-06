// Onboarding answers (PRD F2), daily energy check-in (F11) and last activity (F14).
// Minimal data (RULES.md 2): no birth date, no diagnosis, no free-text health notes.

export const STRUGGLES = ["starting", "time", "focus", "remembering", "overwhelm", "phone"] as const;
export const ENERGY_TIMES = ["morning", "afternoon", "evening", "night"] as const;
export const LIFE_AREAS = ["study", "work", "home", "mixed"] as const;
export const TONES = ["gentle", "direct", "cheerful"] as const;
export const LANGUAGES = ["ms", "en", "mixed"] as const;

export type Struggle = (typeof STRUGGLES)[number];
export type EnergyTime = (typeof ENERGY_TIMES)[number];
export type LifeArea = (typeof LIFE_AREAS)[number];
export type Tone = (typeof TONES)[number];
export type ProfileLanguage = (typeof LANGUAGES)[number];

export type OnboardingAnswers = {
  name: string | null;
  language: ProfileLanguage;
  struggles: Struggle[];
  bestEnergyTime: EnergyTime | null;
  lifeArea: LifeArea | null;
  tone: Tone;
};

export type Profile = OnboardingAnswers & {
  userId: string;
  onboardedAt: string | null;
  lastActiveAt: string | null;
};

export type CheckIn = { userId: string; day: string; energy: number };

export type ProfileView = {
  profile: Profile | null;
  /** Today's energy (1-5) in Malaysia time, or null if not checked in yet. */
  energyToday: number | null;
  /** Set when the user comes back after 3+ days away (PRD F14). */
  welcomeBack: { daysAway: number } | null;
};
