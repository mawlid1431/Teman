import { Injectable } from "@nestjs/common";
import { clampEnergy, daysAway, isComeback, mytDay, profileContext } from "./profile-rules";
import { ProfileRepository } from "./profile.repository";
import type { CheckIn, OnboardingAnswers, Profile, ProfileView } from "./profile.types";

// How long a detected comeback stays visible (a reload or a second tab still sees the welcome).
const WELCOME_WINDOW_MS = 30 * 60 * 1000;

const defaults = (userId: string): Profile => ({
  userId,
  name: null,
  language: "mixed",
  struggles: [],
  bestEnergyTime: null,
  lifeArea: null,
  tone: "gentle",
  onboardedAt: null,
  lastActiveAt: null,
});

@Injectable()
export class ProfileService {
  private readonly welcomes = new Map<string, { daysAway: number; until: number }>();

  constructor(private readonly repo: ProfileRepository) {}

  /** The name the user asked TEMAN to call them, if any. */
  async nameOf(userId: string): Promise<string | null> {
    return (await this.repo.get(userId))?.name ?? null;
  }

  /** Opening the app: returns the profile and marks the user active (PRD F14). */
  async open(userId: string, now = new Date()): Promise<ProfileView> {
    const stored = await this.repo.get(userId);
    if (stored && isComeback(stored.lastActiveAt, now)) {
      this.welcomes.set(userId, { daysAway: daysAway(stored.lastActiveAt, now) ?? 0, until: now.getTime() + WELCOME_WINDOW_MS });
    }
    const profile = { ...(stored ?? defaults(userId)), lastActiveAt: now.toISOString() };
    await this.repo.save(profile);
    const checkIn = await this.repo.checkIn(userId, mytDay(now));
    return {
      profile: profile.onboardedAt ? profile : null,
      energyToday: checkIn?.energy ?? null,
      welcomeBack: this.welcomeFor(userId, now),
    };
  }

  async saveOnboarding(userId: string, answers: OnboardingAnswers, now = new Date()): Promise<Profile> {
    const stored = (await this.repo.get(userId)) ?? defaults(userId);
    const profile: Profile = {
      ...stored,
      ...answers,
      name: answers.name?.trim() || null,
      struggles: [...new Set(answers.struggles)],
      onboardedAt: stored.onboardedAt ?? now.toISOString(),
      lastActiveAt: now.toISOString(),
    };
    await this.repo.save(profile);
    return profile;
  }

  /** One check-in per Malaysia-time day; a second one the same day updates it. */
  async checkIn(userId: string, energy: number, now = new Date()): Promise<CheckIn> {
    const checkIn: CheckIn = { userId, day: mytDay(now), energy: clampEnergy(energy) };
    await this.repo.saveCheckIn(checkIn);
    return checkIn;
  }

  /** System-prompt context for the agent. Read-only: does not mark the user active. */
  async contextFor(userId: string, now = new Date()): Promise<string> {
    const [stored, checkIn] = await Promise.all([this.repo.get(userId), this.repo.checkIn(userId, mytDay(now))]);
    const profile = stored?.onboardedAt ? stored : null;
    return profileContext(profile, checkIn?.energy ?? null, this.welcomeFor(userId, now) !== null);
  }

  async exportData(userId: string): Promise<{ profile: Profile | null; checkIns: CheckIn[] }> {
    const [profile, checkIns] = await Promise.all([this.repo.get(userId), this.repo.checkIns(userId)]);
    return { profile: profile ?? null, checkIns };
  }

  async deleteAll(userId: string): Promise<void> {
    this.welcomes.delete(userId);
    await this.repo.deleteAll(userId);
  }

  private welcomeFor(userId: string, now: Date): { daysAway: number } | null {
    const welcome = this.welcomes.get(userId);
    if (!welcome) return null;
    if (welcome.until < now.getTime()) {
      this.welcomes.delete(userId);
      return null;
    }
    return { daysAway: welcome.daysAway };
  }
}
