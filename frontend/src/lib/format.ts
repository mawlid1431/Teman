import type { Locale } from "@/lib/i18n";

// Deadlines are shown in Malaysia time, short form ("Fri, 11 Dec" / "Jum, 11 Dis").
const deadlineFormat: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-MY", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kuala_Lumpur" }),
  ms: new Intl.DateTimeFormat("ms-MY", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kuala_Lumpur" }),
};

export function formatDeadline(iso: string, locale: Locale): string {
  return deadlineFormat[locale].format(new Date(iso));
}

const timeFormat: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-MY", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" }),
  ms: new Intl.DateTimeFormat("ms-MY", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" }),
};

/** Reminder time, e.g. "Fri 9:00 am" / "Jum 9:00 PG". */
export function formatReminderTime(iso: string, locale: Locale): string {
  return timeFormat[locale].format(new Date(iso));
}

const clockFormat: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-MY", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" }),
  ms: new Intl.DateTimeFormat("ms-MY", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" }),
};

/** Time only, e.g. "9:00 am". */
export function formatClock(iso: string, locale: Locale): string {
  return clockFormat[locale].format(new Date(iso));
}

const longDayFormat: Record<Locale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-MY", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kuala_Lumpur" }),
  ms: new Intl.DateTimeFormat("ms-MY", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kuala_Lumpur" }),
};

/** "Saturday, 5 December" in Malaysia time. */
export function formatLongDay(date: Date, locale: Locale): string {
  return longDayFormat[locale].format(date);
}

/** Calendar day key in Malaysia time, for grouping. */
export function mytDayKey(iso: string): string {
  return new Date(new Date(iso).getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
