import type { Locale } from "@/lib/i18n";
import type { CalendarView, Reminder, Task } from "@/lib/api/types";

// Calendar maths, all in Malaysia time. Days are keyed "YYYY-MM-DD".
const TIME_ZONE = "Asia/Kuala_Lumpur";
const keyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

export function dayKey(date: Date | string): string {
  return keyFormat.format(typeof date === "string" ? new Date(date) : date);
}

export type MonthRef = { year: number; month: number }; // month 0-11

export function monthOf(key: string): MonthRef {
  const [year, month] = key.split("-").map(Number);
  return { year: year ?? 1970, month: (month ?? 1) - 1 };
}

export function shiftMonth(ref: MonthRef, by: number): MonthRef {
  const index = ref.year * 12 + ref.month + by;
  return { year: Math.floor(index / 12), month: ((index % 12) + 12) % 12 };
}

/** Weeks (Monday first) covering the month; null cells are outside it. */
export function monthGrid(ref: MonthRef): (string | null)[][] {
  const first = new Date(Date.UTC(ref.year, ref.month, 1));
  const days = new Date(Date.UTC(ref.year, ref.month + 1, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day += 1) {
    cells.push(`${ref.year}-${String(ref.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  return weeks;
}

export function monthLabel(ref: MonthRef, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "ms" ? "ms-MY" : "en-MY", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(ref.year, ref.month, 1)),
  );
}

export function weekdayLabels(locale: Locale): string[] {
  const format = new Intl.DateTimeFormat(locale === "ms" ? "ms-MY" : "en-MY", { weekday: "short", timeZone: "UTC" });
  // 2024-01-01 was a Monday
  return Array.from({ length: 7 }, (_, index) => format.format(new Date(Date.UTC(2024, 0, 1 + index))));
}

export function dayLabel(key: string, locale: Locale): string {
  const [year, month, day] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(locale === "ms" ? "ms-MY" : "en-MY", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)));
}

export type DayItems = { tasks: Task[]; reminders: Reminder[] };

/** Groups tasks by due day and reminders by their time. Tasks without a date are returned apart. */
export function groupByDay(view: CalendarView): { byDay: Map<string, DayItems>; undated: Task[] } {
  const byDay = new Map<string, DayItems>();
  const slot = (key: string): DayItems => {
    let items = byDay.get(key);
    if (!items) {
      items = { tasks: [], reminders: [] };
      byDay.set(key, items);
    }
    return items;
  };
  const undated: Task[] = [];
  for (const task of view.tasks) {
    if (task.deadline) slot(dayKey(task.deadline)).tasks.push(task);
    else undated.push(task);
  }
  for (const reminder of view.reminders) slot(dayKey(reminder.scheduledAt)).reminders.push(reminder);
  for (const items of byDay.values()) {
    items.tasks.sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? ""));
    items.reminders.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  }
  return { byDay, undated };
}

/**
 * The soonest thing still ahead: an unfinished task's due date, or a reminder the user asked for.
 * Automatic reminders before a deadline are left out, so a task always shows with its own due date.
 */
export function nextItem(view: CalendarView, now = new Date()): { title: string; at: string } | null {
  const candidates = [
    ...view.tasks
      .filter((task) => task.deadline && Date.parse(task.deadline) >= now.getTime() && task.steps.some((step) => step.status === "todo"))
      .map((task) => ({ title: task.title, at: task.deadline as string })),
    ...view.reminders
      .filter((reminder) => reminder.kind === "custom" && Date.parse(reminder.scheduledAt) >= now.getTime())
      .map((reminder) => ({ title: reminder.note ?? reminder.taskTitle ?? reminder.message, at: reminder.scheduledAt })),
  ];
  candidates.sort((a, b) => a.at.localeCompare(b.at));
  return candidates[0] ?? null;
}

/** One row of the home "Coming up" list. */
export type UpcomingItem = {
  id: string;
  kind: "task" | "reminder";
  title: string;
  /** Due time or reminder time; null for a task with no date. */
  at: string | null;
  /** The first step still to do (tasks only). */
  nextStep: { title: string; minutes: number } | null;
  done: number;
  total: number;
};

/**
 * What's ahead, soonest first: unfinished tasks (dated ones in time order, then undated) and the
 * reminders the user asked for. Automatic reminders are left out; their task is already listed.
 */
export function upcomingItems(view: CalendarView, limit: number, now = new Date()): UpcomingItem[] {
  const tasks: UpcomingItem[] = view.tasks
    .filter((task) => task.steps.some((step) => step.status === "todo") && (!task.deadline || Date.parse(task.deadline) >= now.getTime()))
    .map((task) => {
      const ordered = [...task.steps].sort((a, b) => a.order - b.order);
      const next = ordered.find((step) => step.status === "todo");
      return {
        id: task.id,
        kind: "task" as const,
        title: task.title,
        at: task.deadline,
        nextStep: next ? { title: next.title, minutes: next.minutes } : null,
        done: ordered.filter((step) => step.status === "done").length,
        total: ordered.length,
      };
    });
  const reminders: UpcomingItem[] = view.reminders
    .filter((reminder) => reminder.kind === "custom" && Date.parse(reminder.scheduledAt) >= now.getTime())
    .map((reminder) => ({
      id: reminder.id,
      kind: "reminder" as const,
      title: reminder.note ?? reminder.taskTitle ?? reminder.message,
      at: reminder.scheduledAt,
      nextStep: null,
      done: 0,
      total: 0,
    }));
  return [...tasks, ...reminders]
    .sort((a, b) => (a.at ?? "￿").localeCompare(b.at ?? "￿"))
    .slice(0, limit);
}
