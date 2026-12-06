import type { StepDraft } from "./task.types";

// Server-side tool validation (AI_AGENT_PERSONA.md 3). The AI proposes; these rules decide.
export const STEP_MINUTES = { min: 5, max: 15 } as const;
export const STEP_COUNT = { min: 2, max: 8 } as const;
export const TITLE_MAX = 120;
export const MAX_VISIBLE_STEPS = 3;
export const FOCUS_MINUTES = { min: 5, max: 90, default: 15 } as const;

export function cleanTitle(title: string): string {
  const trimmed = title.replace(/\s+/g, " ").trim();
  return trimmed.length > TITLE_MAX ? `${trimmed.slice(0, TITLE_MAX - 1)}…` : trimmed;
}

export function clampMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 10;
  return Math.min(STEP_MINUTES.max, Math.max(STEP_MINUTES.min, Math.round(minutes)));
}

export function normaliseSteps(steps: readonly StepDraft[]): StepDraft[] {
  return steps
    .map((step) => ({ title: cleanTitle(step.title), minutes: clampMinutes(step.minutes) }))
    .filter((step) => step.title.length > 0)
    .slice(0, STEP_COUNT.max);
}

// Only future deadlines are accepted; anything else is dropped rather than rejected,
// so a slightly wrong AI guess never blocks the user.
export function normaliseDeadline(deadline: string | null | undefined, now: Date): string | null {
  if (!deadline) return null;
  const date = new Date(deadline);
  if (Number.isNaN(date.getTime()) || date.getTime() <= now.getTime()) return null;
  return date.toISOString();
}

export function clampFocusMinutes(minutes: number | undefined): number {
  if (minutes === undefined || !Number.isFinite(minutes)) return FOCUS_MINUTES.default;
  return Math.min(FOCUS_MINUTES.max, Math.max(FOCUS_MINUTES.min, Math.round(minutes)));
}
