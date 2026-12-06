import { describe, expect, test } from "bun:test";
import { clampMinutes, normaliseDeadline, normaliseSteps } from "../tasks/task-rules";
import { mytDateGuide, parseDeadline } from "./deadline";
import { extractTitle, isFeeling, planSteps } from "./fallback-planner";
import { detectLanguage } from "./language";
import {
  crisisReply,
  displayReply,
  HEALTH_QUESTION,
  isCrisis,
  isHealthQuestion,
  spokenReply,
  stripMarkdown,
  violatesHealthRules,
} from "./safety";

// Friday 5 Dec 2026, 10:00 MYT (02:00 UTC)
const NOW = new Date("2026-12-05T02:00:00Z");

describe("safety filter", () => {
  test("flags crisis phrases in English and BM", () => {
    expect(isCrisis("I want to die")).toBe(true);
    expect(isCrisis("rasa nak mati je")).toBe(true);
    expect(isCrisis("saya fikir nak bunuh diri")).toBe(true);
    expect(isCrisis("this assignment is killing me lol")).toBe(false);
  });

  test("blocks diagnosis and medication in AI output", () => {
    expect(violatesHealthRules("You probably have ADHD.")).toBe(true);
    expect(violatesHealthRules("Try taking 10 mg before class")).toBe(true);
    expect(violatesHealthRules("Step 1 is just 10 minutes. Ready?")).toBe(false);
  });

  test("medicine errands and reminders are tasks; advice is still refused", () => {
    expect(isHealthQuestion("lepas tu saya kena beli ubat darah tinggi")).toBe(false);
    expect(isHealthQuestion("ingatkan saya makan ubat pukul 8 malam")).toBe(false);
    expect(isHealthQuestion("remind me to pick up my medicine at the pharmacy")).toBe(false);
    expect(isHealthQuestion("berapa biji ubat saya patut ambil")).toBe(true);
    expect(isHealthQuestion("should I take my medication before class?")).toBe(true);
    expect(isHealthQuestion("ubat apa yang bagus untuk fokus")).toBe(true);
    expect(isHealthQuestion("Do I have ADHD?")).toBe(true);
  });

  test("routes health questions to the refusal", () => {
    expect(HEALTH_QUESTION.test("Do I have ADHD?")).toBe(true);
    expect(HEALTH_QUESTION.test("adakah saya ada ADHD")).toBe(true);
    expect(HEALTH_QUESTION.test("help me plan my essay")).toBe(false);
  });
});

describe("tool validation", () => {
  test("clamps step minutes to 5–15", () => {
    expect(clampMinutes(2)).toBe(5);
    expect(clampMinutes(40)).toBe(15);
    expect(clampMinutes(Number.NaN)).toBe(10);
  });

  test("keeps at most 8 steps and drops empty titles", () => {
    const steps = normaliseSteps(Array.from({ length: 10 }, (_, i) => ({ title: i === 0 ? " " : `Step ${i}`, minutes: 10 })));
    expect(steps).toHaveLength(8);
    expect(steps[0]?.title).toBe("Step 1");
  });

  test("drops past deadlines", () => {
    expect(normaliseDeadline("2026-12-01T00:00:00Z", NOW)).toBeNull();
    expect(normaliseDeadline("2026-12-10T00:00:00Z", NOW)).toBe("2026-12-10T00:00:00.000Z");
  });
});

describe("deadline parsing (MYT)", () => {
  test("esok / tomorrow is end of next day", () => {
    expect(parseDeadline("siapkan esok", NOW)).toBe("2026-12-06T15:59:00.000Z");
    expect(parseDeadline("due tomorrow", NOW)).toBe("2026-12-06T15:59:00.000Z");
  });

  test("lusa is two days ahead", () => {
    expect(parseDeadline("hantar lusa", NOW)).toBe("2026-12-07T15:59:00.000Z");
  });

  test("weekday names in English and BM", () => {
    expect(parseDeadline("due Monday", NOW)).toBe("2026-12-07T15:59:00.000Z");
    expect(parseDeadline("sebelum Rabu", NOW)).toBe("2026-12-09T15:59:00.000Z");
  });

  test("no date word means no deadline", () => {
    expect(parseDeadline("tak tahu nak start", NOW)).toBeNull();
  });
});

describe("fallback planner", () => {
  test("demo sentence gives a title and 5–15 minute steps", () => {
    const text = "Saya ada assignment database due Friday, tak tahu nak start.";
    expect(extractTitle(text)).toBe("Assignment database");
    const steps = planSteps(text, detectLanguage(text, "en"));
    expect(steps.length).toBeGreaterThanOrEqual(3);
    expect(steps.every((step) => step.minutes >= 5 && step.minutes <= 15)).toBe(true);
  });

  test("detects BM, English and mixed", () => {
    expect(detectLanguage("saya nak mula kerja sekarang", "en")).toBe("ms");
    expect(detectLanguage("I need to start my report", "ms")).toBe("en");
    expect(detectLanguage("Saya ada assignment due Friday, tak tahu nak start", "en")).toBe("mixed");
    // App default is BM; consulting in English must still flip the reply language.
    expect(detectLanguage("I feel stressed about my career and need advice", "ms")).toBe("en");
    expect(detectLanguage("Can you speak English? I'm confused about work", "ms")).toBe("en");
    expect(detectLanguage("Penat sangat hari ni, nak cakap sikit", "ms")).toBe("ms");
  });
});

describe("crisis reply shows verified helplines (RULES.md 1.3)", () => {
  test("EN and BM both give 999, Befrienders KL and Talian HEAL", () => {
    for (const language of ["en", "ms"] as const) {
      const reply = crisisReply(language);
      expect(reply).toContain("999");
      expect(reply).toContain("03-7627 2929");
      expect(reply).toContain("15555");
    }
  });
});

describe("reply formatting", () => {
  test("markdown is removed before a reply is spoken or shown", () => {
    expect(stripMarkdown("Langkah pertama: **Gather lab notes** (10 minit). `ok` *now*")).toBe(
      "Langkah pertama: Gather lab notes (10 minit). ok now",
    );
  });
});

describe("voice cues (Fish Audio)", () => {
  test("allowed cues reach the voice, the screen text has none", () => {
    const spoken = spokenReply("[happy] Okey, dah masuk kalendar! [warm] Esok pukul 9 pagi, ya?");
    expect(spoken).toBe("[happy] Okey, dah masuk kalendar! [warm] Esok pukul 9 pagi, ya?");
    expect(displayReply(spoken)).toBe("Okey, dah masuk kalendar! Esok pukul 9 pagi, ya?");
  });

  test("unknown cues are dropped and at most two are kept", () => {
    const spoken = spokenReply("[screaming] Hai! [happy] Satu. [calm] Dua. [warm] Tiga.");
    expect(spoken).toBe("Hai! [happy] Satu. [calm] Dua. Tiga.");
  });
});

describe("offline planner: feelings are not tasks", () => {
  test("a feeling gets a calm reply instead of a task", () => {
    expect(isFeeling("Saya rasa penat dan tak tahu nak mula dari mana")).toBe(true);
    expect(isFeeling("I feel so overwhelmed today")).toBe(true);
  });
  test("a feeling that names real work is still planned", () => {
    expect(isFeeling("Saya risau pasal laporan tugasan Jumaat ni")).toBe(false);
    expect(isFeeling("I need to finish my assignment report by Friday")).toBe(false);
  });
});

describe("date guide for the model (MYT)", () => {
  test("esok is the next Malaysian calendar day, even late at night UTC", () => {
    // 2026-12-06 17:30 UTC is already Monday 7 Dec 01:30 in Malaysia.
    expect(mytDateGuide(new Date("2026-12-06T17:30:00Z"))).toBe(
      "today / hari ini = 2026-12-07 (Monday); tomorrow / esok = 2026-12-08 (Tuesday); day after / lusa = 2026-12-09 (Wednesday)",
    );
  });
});

describe("reply placeholders", () => {
  test("a leftover {user} placeholder is removed, voice cues stay", () => {
    expect(stripMarkdown("Ok, dah masuk kalendar, {user}. Langkah pertama: baca nota.")).toBe("Ok, dah masuk kalendar. Langkah pertama: baca nota.");
    expect(stripMarkdown("Okey, dah dah dah...?......... Oops!! Dah masuk kalendar.")).toBe("Okey, dah… Oops! Dah masuk kalendar.");
    expect(stripMarkdown("Wait... ok. Bye bye!")).toBe("Wait… ok. Bye bye!");
    expect(stripMarkdown("[happy] Hai {{name}}!")).toBe("[happy] Hai!");
  });
});
