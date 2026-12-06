import { describe, expect, test } from "bun:test";
import {
  clampSnooze,
  inQuietHours,
  ladderForDeadline,
  outOfQuietHours,
  reminderMessage,
  shouldSend,
} from "./reminder-rules";

// Helper: a time in Malaysia (UTC+8).
const myt = (iso: string): Date => new Date(`${iso}+08:00`);

describe("quiet hours (RULES.md 4.2)", () => {
  test("11 pm to 7 am MYT is quiet", () => {
    expect(inQuietHours(myt("2026-12-05T23:00:00"))).toBe(true);
    expect(inQuietHours(myt("2026-12-06T03:30:00"))).toBe(true);
    expect(inQuietHours(myt("2026-12-06T06:59:00"))).toBe(true);
    expect(inQuietHours(myt("2026-12-06T07:00:00"))).toBe(false);
    expect(inQuietHours(myt("2026-12-05T22:59:00"))).toBe(false);
  });

  test("a quiet time moves to 7 am, the next day when it is before midnight", () => {
    expect(outOfQuietHours(myt("2026-12-05T23:30:00")).toISOString()).toBe(myt("2026-12-06T07:00:00").toISOString());
    expect(outOfQuietHours(myt("2026-12-06T02:00:00")).toISOString()).toBe(myt("2026-12-06T07:00:00").toISOString());
    const day = myt("2026-12-06T15:00:00");
    expect(outOfQuietHours(day)).toBe(day);
  });
});

describe("escalation ladder (SYSTEM_DESIGN.md 8)", () => {
  const now = myt("2026-12-05T15:00:00"); // Saturday afternoon

  test("Friday 23:59 deadline: check-in 24 h before (moved out of quiet hours) and the day's step at 9 am", () => {
    const ladder = ladderForDeadline(myt("2026-12-11T23:59:00"), now);
    expect(ladder.map((item) => item.kind)).toEqual(["checkin", "plan"]);
    // Thursday 23:59 is in quiet hours, so the check-in moves to Friday 07:00.
    expect(ladder[0]?.scheduledAt.toISOString()).toBe(myt("2026-12-11T07:00:00").toISOString());
    expect(ladder[1]?.scheduledAt.toISOString()).toBe(myt("2026-12-11T09:00:00").toISOString());
  });

  test("never schedules inside quiet hours", () => {
    const ladder = ladderForDeadline(myt("2026-12-11T23:59:00"), now);
    for (const item of ladder) expect(inQuietHours(item.scheduledAt)).toBe(false);
  });

  test("deadline under a day away: one check-in a few hours before", () => {
    const ladder = ladderForDeadline(myt("2026-12-05T21:00:00"), now);
    expect(ladder).toHaveLength(1);
    expect(ladder[0]?.kind).toBe("checkin");
    expect(ladder[0]?.scheduledAt.toISOString()).toBe(myt("2026-12-05T18:00:00").toISOString());
  });

  test("nothing in the past or after the deadline", () => {
    expect(ladderForDeadline(myt("2026-12-05T15:30:00"), now)).toEqual([]);
    // 06:00 deadline: the 3-hour check-in falls at 03:00 (quiet) and would move past the deadline
    const early = ladderForDeadline(myt("2026-12-06T06:00:00"), now);
    for (const item of early) expect(item.scheduledAt.getTime()).toBeLessThan(myt("2026-12-06T06:00:00").getTime());
  });
});

describe("send-time checks", () => {
  test("a finished task is never nagged", () => {
    expect(shouldSend("plan", { done: 4, total: 4 })).toBe(false);
    expect(shouldSend("custom", { done: 4, total: 4 })).toBe(false);
  });

  test("check-in only when under half the steps are done", () => {
    expect(shouldSend("checkin", { done: 1, total: 4 })).toBe(true);
    expect(shouldSend("checkin", { done: 2, total: 4 })).toBe(false);
  });

  test("a custom reminder without a task is sent", () => {
    expect(shouldSend("custom", null)).toBe(true);
    expect(shouldSend("plan", null)).toBe(false);
  });

  test("snooze is clamped to 5-240 minutes, default 15", () => {
    expect(clampSnooze(undefined)).toBe(15);
    expect(clampSnooze(1)).toBe(5);
    expect(clampSnooze(999)).toBe(240);
  });
});

describe("messages are kind and bilingual (RULES.md content rules)", () => {
  const context = {
    taskTitle: "Assignment database",
    deadline: myt("2026-12-11T23:59:00").toISOString(),
    step: { title: "Read the brief", minutes: 10 },
  };

  test("never uses shaming words", () => {
    for (const kind of ["plan", "checkin", "custom"] as const) {
      for (const locale of ["en", "ms"] as const) {
        const text = reminderMessage({ kind, locale, note: null }, context).toLowerCase();
        expect(text).not.toMatch(/overdue|failed|lazy|terlewat|gagal|malas/);
      }
    }
  });

  test("names the task and one small step", () => {
    const en = reminderMessage({ kind: "checkin", locale: "en", note: null }, context);
    expect(en).toContain("Assignment database");
    expect(en).toContain("Read the brief (10 min)");
    const ms = reminderMessage({ kind: "checkin", locale: "ms", note: null }, context);
    expect(ms).toContain("Satu langkah kecil");
  });
});
