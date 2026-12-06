import { Injectable } from "@nestjs/common";
import { ProfileRepository } from "./profile.repository";
import type { CheckIn, Profile } from "./profile.types";

// Demo adapter: everything resets when the server restarts.
@Injectable()
export class MemoryProfileRepository extends ProfileRepository {
  private readonly profiles = new Map<string, Profile>();
  private readonly checks = new Map<string, CheckIn>();

  async get(userId: string): Promise<Profile | undefined> {
    const profile = this.profiles.get(userId);
    return profile ? { ...profile, struggles: [...profile.struggles] } : undefined;
  }

  async save(profile: Profile): Promise<void> {
    this.profiles.set(profile.userId, { ...profile, struggles: [...profile.struggles] });
  }

  async checkIn(userId: string, day: string): Promise<CheckIn | undefined> {
    const found = this.checks.get(`${userId}:${day}`);
    return found ? { ...found } : undefined;
  }

  async saveCheckIn(checkIn: CheckIn): Promise<void> {
    this.checks.set(`${checkIn.userId}:${checkIn.day}`, { ...checkIn });
  }

  async checkIns(userId: string): Promise<CheckIn[]> {
    return [...this.checks.values()].filter((item) => item.userId === userId).sort((a, b) => a.day.localeCompare(b.day));
  }

  async deleteAll(userId: string): Promise<void> {
    this.profiles.delete(userId);
    for (const [key, value] of this.checks) if (value.userId === userId) this.checks.delete(key);
  }
}
