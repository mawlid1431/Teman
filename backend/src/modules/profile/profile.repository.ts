import type { CheckIn, Profile } from "./profile.types";

// Storage port for the profile and check-ins. Memory or Neon (Prisma), picked in ProfileModule.
export abstract class ProfileRepository {
  abstract get(userId: string): Promise<Profile | undefined>;
  abstract save(profile: Profile): Promise<void>;
  abstract checkIn(userId: string, day: string): Promise<CheckIn | undefined>;
  abstract saveCheckIn(checkIn: CheckIn): Promise<void>;
  abstract checkIns(userId: string): Promise<CheckIn[]>;
  abstract deleteAll(userId: string): Promise<void>;
}
