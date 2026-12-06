import type { Reminder, ReminderKind, ReminderLocale } from "./reminder.types";

// Reminder rules (RULES.md 4): quiet hours are never broken, every message can be snoozed or
// stopped, and the wording is kind (never "overdue", "failed", "lazy").

const MYT_OFFSET_MS = 8 * 60 * 60 * 1000; // Malaysia has no daylight saving
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export const QUIET_HOURS = { start: 23, end: 7 } as const; // MYT, [start, end)
export const PLAN_HOUR = 9; // MYT, the "today's step" reminder on the deadline day
export const CHECKIN_BEFORE_MS = 24 * HOUR_MS;
export const LAST_CALL_BEFORE_MS = 3 * HOUR_MS; // used when the deadline is under a day away
export const SNOOZE_MINUTES = { default: 15, min: 5, max: 240 } as const;
export const CUSTOM_WINDOW = { minMs: MINUTE_MS, maxMs: 30 * 24 * HOUR_MS } as const;
export const NOTE_MAX = 200;

function mytParts(date: Date): { year: number; month: number; day: number; hour: number } {
  const myt = new Date(date.getTime() + MYT_OFFSET_MS);
  return { year: myt.getUTCFullYear(), month: myt.getUTCMonth(), day: myt.getUTCDate(), hour: myt.getUTCHours() };
}

function mytTime(year: number, month: number, day: number, hour: number): Date {
  return new Date(Date.UTC(year, month, day, hour) - MYT_OFFSET_MS);
}

export function inQuietHours(date: Date): boolean {
  const { hour } = mytParts(date);
  return hour >= QUIET_HOURS.start || hour < QUIET_HOURS.end;
}

/** Moves a time inside quiet hours to the next quiet-hours end (07:00 MYT). */
export function outOfQuietHours(date: Date): Date {
  if (!inQuietHours(date)) return date;
  const { year, month, day, hour } = mytParts(date);
  return hour >= QUIET_HOURS.start ? mytTime(year, month, day + 1, QUIET_HOURS.end) : mytTime(year, month, day, QUIET_HOURS.end);
}

/** Automatic reminders for a task with a deadline. Times that fall in quiet hours move to 07:00;
 *  a reminder that would then land after the deadline (or in the past) is dropped. */
export function ladderForDeadline(deadline: Date, now: Date): { kind: ReminderKind; scheduledAt: Date }[] {
  const keep = (at: Date): boolean => at.getTime() > now.getTime() + MINUTE_MS && at.getTime() < deadline.getTime();
  const result: { kind: ReminderKind; scheduledAt: Date }[] = [];

  const checkin = outOfQuietHours(new Date(deadline.getTime() - CHECKIN_BEFORE_MS));
  if (keep(checkin)) {
    result.push({ kind: "checkin", scheduledAt: checkin });
  } else {
    // Under a day away: one gentle check-in a few hours before.
    const lastCall = outOfQuietHours(new Date(deadline.getTime() - LAST_CALL_BEFORE_MS));
    if (keep(lastCall)) result.push({ kind: "checkin", scheduledAt: lastCall });
  }

  const { year, month, day } = mytParts(deadline);
  const plan = mytTime(year, month, day, PLAN_HOUR);
  const farFromOthers = result.every((item) => Math.abs(item.scheduledAt.getTime() - plan.getTime()) >= HOUR_MS);
  if (keep(plan) && farFromOthers) result.push({ kind: "plan", scheduledAt: plan });

  return result.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
}

/** Checked again at send time, so a finished task never gets nagged. */
export function shouldSend(kind: ReminderKind, progress: { done: number; total: number } | null): boolean {
  if (!progress || progress.total === 0) return kind === "custom";
  if (progress.done >= progress.total) return false;
  if (kind === "checkin") return progress.done / progress.total < 0.5;
  return true;
}

export function clampSnooze(minutes: number | undefined): number {
  if (minutes === undefined || !Number.isFinite(minutes)) return SNOOZE_MINUTES.default;
  return Math.min(SNOOZE_MINUTES.max, Math.max(SNOOZE_MINUTES.min, Math.round(minutes)));
}

const whenFormat: Record<ReminderLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-MY", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" }),
  ms: new Intl.DateTimeFormat("ms-MY", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" }),
};

export function formatWhen(iso: string, locale: ReminderLocale): string {
  return whenFormat[locale].format(new Date(iso));
}

export type ReminderContext = {
  taskTitle: string | null;
  deadline: string | null;
  step: { title: string; minutes: number } | null;
};

/** The reminder message, short and kind, in the user's language. */
export function reminderMessage(reminder: Pick<Reminder, "kind" | "locale" | "note">, context: ReminderContext): string {
  const ms = reminder.locale === "ms";
  const step = context.step;
  const stepLine = step
    ? ms
      ? ` Satu langkah kecil: ${step.title} (${step.minutes} min). Jom mula?`
      : ` One small step: ${step.title} (${step.minutes} min). Jom start?`
    : "";

  if (reminder.kind === "custom") {
    const note = reminder.note ?? context.taskTitle;
    const head = note ? (ms ? `Peringatan: ${note}.` : `Reminder: ${note}.`) : ms ? "Peringatan daripada TEMAN." : "A reminder from TEMAN.";
    return `${head}${stepLine}`;
  }
  const task = context.taskTitle ? `"${context.taskTitle}"` : ms ? "Tugasan anda" : "Your task";
  if (reminder.kind === "plan") {
    return ms ? `Hari ini untuk ${task}.${stepLine}` : `Today for ${task}.${stepLine}`;
  }
  const when = context.deadline ? formatWhen(context.deadline, reminder.locale) : null;
  const due = when ? (ms ? ` perlu dihantar ${when}.` : ` is due ${when}.`) : ms ? " masih menunggu." : " is still waiting.";
  return `${task}${due}${stepLine}`;
}

export const actionLabels: Record<ReminderLocale, { snooze: string; stop: string; open: string }> = {
  en: { snooze: `Snooze ${SNOOZE_MINUTES.default} min`, stop: "Stop this reminder", open: "Open TEMAN" },
  ms: { snooze: `Tunda ${SNOOZE_MINUTES.default} min`, stop: "Henti peringatan ini", open: "Buka TEMAN" },
};
