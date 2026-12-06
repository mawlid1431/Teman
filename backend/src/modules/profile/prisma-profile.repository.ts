import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";
import { ProfileRepository } from "./profile.repository";
import type { CheckIn, Profile } from "./profile.types";

type ProfileRow = {
  userId: string;
  name: string | null;
  language: string;
  struggles: string[];
  bestEnergyTime: string | null;
  lifeArea: string | null;
  tone: string;
  onboardedAt: Date | null;
  lastActiveAt: Date | null;
};

const toProfile = (row: ProfileRow): Profile => ({
  userId: row.userId,
  name: row.name,
  language: row.language as Profile["language"],
  struggles: row.struggles as Profile["struggles"],
  bestEnergyTime: row.bestEnergyTime as Profile["bestEnergyTime"],
  lifeArea: row.lifeArea as Profile["lifeArea"],
  tone: row.tone as Profile["tone"],
  onboardedAt: row.onboardedAt?.toISOString() ?? null,
  lastActiveAt: row.lastActiveAt?.toISOString() ?? null,
});

// Neon adapter, used when DATABASE_URL is set.
@Injectable()
export class PrismaProfileRepository extends ProfileRepository implements OnModuleDestroy {
  private readonly prisma: PrismaClient;

  constructor(connectionString: string) {
    super();
    this.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  }

  async get(userId: string): Promise<Profile | undefined> {
    const row = await this.prisma.profile.findUnique({ where: { userId } });
    return row ? toProfile(row) : undefined;
  }

  async save(profile: Profile): Promise<void> {
    const data = {
      name: profile.name,
      language: profile.language,
      struggles: profile.struggles,
      bestEnergyTime: profile.bestEnergyTime,
      lifeArea: profile.lifeArea,
      tone: profile.tone,
      onboardedAt: profile.onboardedAt ? new Date(profile.onboardedAt) : null,
      lastActiveAt: profile.lastActiveAt ? new Date(profile.lastActiveAt) : null,
    };
    await this.prisma.profile.upsert({ where: { userId: profile.userId }, create: { userId: profile.userId, ...data }, update: data });
  }

  async checkIn(userId: string, day: string): Promise<CheckIn | undefined> {
    const row = await this.prisma.checkIn.findUnique({ where: { userId_day: { userId, day } } });
    return row ? { userId: row.userId, day: row.day, energy: row.energy } : undefined;
  }

  async saveCheckIn(checkIn: CheckIn): Promise<void> {
    await this.prisma.checkIn.upsert({
      where: { userId_day: { userId: checkIn.userId, day: checkIn.day } },
      create: checkIn,
      update: { energy: checkIn.energy },
    });
  }

  async checkIns(userId: string): Promise<CheckIn[]> {
    const rows = await this.prisma.checkIn.findMany({ where: { userId }, orderBy: { day: "asc" } });
    return rows.map((row) => ({ userId: row.userId, day: row.day, energy: row.energy }));
  }

  async deleteAll(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.checkIn.deleteMany({ where: { userId } }),
      this.prisma.profile.deleteMany({ where: { userId } }),
    ], { maxWait: 10_000 });
  }

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
