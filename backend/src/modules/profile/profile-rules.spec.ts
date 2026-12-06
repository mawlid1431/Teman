import { describe, expect, test } from "bun:test";
import { MemoryProfileRepository } from "./memory-profile.repository";
import { clampEnergy, daysAway, isComeback, mytDay, profileContext } from "./profile-rules";
import { ProfileService } from "./profile.service";

// Saturday 5 Dec 2026, 10:00 MYT (02:00 UTC)
const NOW = new Date("2026-12-05T02:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

describe("profile rules", () => {
  test("Malaysia-time day rolls over at midnight MYT, not UTC", () => {
    expect(mytDay(new Date("2026-12-05T15:59:00.000Z"))).toBe("2026-12-05");
    expect(mytDay(new Date("2026-12-05T16:01:00.000Z"))).toBe("2026-12-06");
  });

  test("3+ days away is a comeback (PRD F14)", () => {
    expect(isComeback(null, NOW)).toBe(false);
    expect(isComeback(new Date(NOW.getTime() - 2 * DAY).toISOString(), NOW)).toBe(false);
    expect(isComeback(new Date(NOW.getTime() - 3 * DAY).toISOString(), NOW)).toBe(true);
    expect(daysAway(new Date(NOW.getTime() - 5 * DAY).toISOString(), NOW)).toBe(5);
  });

  test("energy is clamped to 1-5", () => {
    expect(clampEnergy(0)).toBe(1);
    expect(clampEnergy(9)).toBe(5);
    expect(clampEnergy(3.4)).toBe(3);
  });

  test("context mentions low energy and comeback without missed tasks", () => {
    const text = profileContext(null, 1, true);
    expect(text).toContain("1/5");
    expect(text).toContain("never mention missed tasks");
  });
});

describe("profile service", () => {
  test("a comeback is reported once the user opens the app again", async () => {
    const service = new ProfileService(new MemoryProfileRepository());
    await service.open("u1", new Date(NOW.getTime() - 4 * DAY));
    const view = await service.open("u1", NOW);
    expect(view.welcomeBack).toEqual({ daysAway: 4 });
    // A reload a minute later still shows the welcome.
    expect((await service.open("u1", new Date(NOW.getTime() + 60_000))).welcomeBack).toEqual({ daysAway: 4 });
  });

  test("one check-in per day, the second updates it", async () => {
    const service = new ProfileService(new MemoryProfileRepository());
    await service.checkIn("u1", 2, NOW);
    await service.checkIn("u1", 4, NOW);
    const view = await service.open("u1", NOW);
    expect(view.energyToday).toBe(4);
    expect((await service.exportData("u1")).checkIns).toHaveLength(1);
  });

  test("profile is null until onboarding is saved", async () => {
    const service = new ProfileService(new MemoryProfileRepository());
    expect((await service.open("u1", NOW)).profile).toBeNull();
    await service.saveOnboarding("u1", { name: " Aina ", language: "ms", struggles: ["starting", "starting"], bestEnergyTime: "night", lifeArea: "study", tone: "gentle" }, NOW);
    const view = await service.open("u1", NOW);
    expect(view.profile?.name).toBe("Aina");
    expect(view.profile?.struggles).toEqual(["starting"]);
  });
});
