import { describe, expect, test } from "bun:test";
import { CALL_PROMPT, callVariables, FIRST_MESSAGE_PROMPT, fallbackCallOpeners, greetingVariables, OPENER_ANGLES } from "./fish-agent";
import { crisisReply } from "./safety";

const placeholders = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1] ?? "");

describe("call agent prompt", () => {
  test("every {{variable}} in the prompt and the opener is filled for each call", () => {
    const vars = callVariables("ms", null, "- Already in the calendar:\nEmpty.", "TEMAN");
    for (const name of [...placeholders(CALL_PROMPT), ...placeholders(FIRST_MESSAGE_PROMPT)]) {
      expect(Object.keys(vars)).toContain(name);
    }
    expect(vars.agent_name).toBe("TEMAN");
    expect(vars.user_name).toBe("");
  });

  test("keeps the safety rules: crisis help, no diagnosis, always an AI", () => {
    expect(CALL_PROMPT).toContain(crisisReply("ms"));
    expect(CALL_PROMPT).toContain(crisisReply("en"));
    expect(CALL_PROMPT).toContain("Never diagnose");
    expect(CALL_PROMPT).toContain("Never claim to be human");
  });
});

describe("greeting variety", () => {
  test("the opener style follows the random pick, so calls start differently", () => {
    const first = greetingVariables(new Date("2026-12-05T02:00:00Z"), () => 0);
    const last = greetingVariables(new Date("2026-12-05T02:00:00Z"), () => 0.999);
    expect(first.opener_angle).toBe(OPENER_ANGLES[0] ?? "");
    expect(last.opener_angle).toBe(OPENER_ANGLES.at(-1) ?? "");
  });

  test("time of day is Malaysian time", () => {
    // 02:00 UTC = 10:00 MYT; 15:30 UTC = 23:30 MYT
    expect(greetingVariables(new Date("2026-12-05T02:00:00Z"), () => 0).time_of_day).toBe("morning");
    expect(greetingVariables(new Date("2026-12-05T15:30:00Z"), () => 0).time_of_day).toBe("late at night");
  });

  test("free-call fallback openers name the agent and ask how they feel", () => {
    const ms = fallbackCallOpeners("ms", "TEMAN", "Ali", "morning");
    const en = fallbackCallOpeners("en", "TEMAN", null, "evening");
    expect(ms.every((line) => line.includes("TEMAN") && /Ali|perasaan|macam mana|okay/i.test(line))).toBe(true);
    expect(en.every((line) => line.includes("TEMAN") && /feeling|doing|evening|day/i.test(line))).toBe(true);
  });
});
