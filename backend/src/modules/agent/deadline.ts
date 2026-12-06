// Deadline words in BM and English (AI_AGENT_PERSONA.md 6: "esok", "next Friday", "lusa").
// Malaysia has no daylight saving: MYT is always UTC+8.
const MYT_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const WEEKDAYS: readonly (readonly string[])[] = [
  ["sunday", "sun", "ahad"],
  ["monday", "mon", "isnin"],
  ["tuesday", "tue", "tues", "selasa"],
  ["wednesday", "wed", "rabu"],
  ["thursday", "thu", "thur", "thurs", "khamis"],
  ["friday", "fri", "jumaat", "jumat"],
  ["saturday", "sat", "sabtu"],
];

function dayOffset(text: string, todayDow: number): number | null {
  if (/\b(lusa|day after tomorrow)\b/.test(text)) return 2;
  if (/\b(hari ini|harini|today|tonight|malam ini)\b/.test(text)) return 0;
  if (/\b(esok|besok|tomorrow|tmr|tmrw)\b/.test(text)) return 1;
  if (/\b(next week|minggu depan)\b/.test(text)) return 7;
  for (const [dow, names] of WEEKDAYS.entries()) {
    const pattern = new RegExp(`\\b(${names.join("|")})\\b`);
    if (pattern.test(text)) {
      const diff = (dow - todayDow + 7) % 7;
      const isNext = /\b(next|depan)\b/.test(text) && diff === 0;
      return isNext ? 7 : diff;
    }
  }
  return null;
}

/** Returns an ISO deadline at 23:59 MYT on the mentioned day, or null if none is mentioned. */
export function parseDeadline(input: string, now: Date): string | null {
  const text = input.toLowerCase();
  const mytNow = new Date(now.getTime() + MYT_OFFSET_MS);
  const offset = dayOffset(text, mytNow.getUTCDay());
  if (offset === null) return null;
  const target = new Date(mytNow.getTime() + offset * DAY_MS);
  const endOfDayMyt = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate(), 23, 59);
  return new Date(endOfDayMyt - MYT_OFFSET_MS).toISOString();
}

/** "Friday 5 Dec, 11:59 pm" style label in MYT, used in prompts. */
/**
 * Today, tomorrow (esok) and the day after (lusa) as ISO dates in Malaysia time, so the model never
 * has to work out "esok pukul 3" itself (free models often put it on today).
 */
export function mytDateGuide(now: Date): string {
  const day = (offset: number) => {
    const date = new Date(now.getTime() + offset * 86_400_000);
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(date);
    const weekday = new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "long" }).format(date);
    return `${iso} (${weekday})`;
  };
  return `today / hari ini = ${day(0)}; tomorrow / esok = ${day(1)}; day after / lusa = ${day(2)}`;
}

export function mytNowLabel(now: Date): string {
  return new Intl.DateTimeFormat("en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);
}
