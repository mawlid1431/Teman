import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MemoryProfileRepository } from "./memory-profile.repository";
import { PrismaProfileRepository } from "./prisma-profile.repository";
import { ProfileController } from "./profile.controller";
import { ProfileRepository } from "./profile.repository";
import { ProfileService } from "./profile.service";

@Module({
  controllers: [ProfileController],
  providers: [
    {
      // Neon when DATABASE_URL is set, otherwise in-memory (demo).
      provide: ProfileRepository,
      inject: [ConfigService],
      useFactory: (config: ConfigService): ProfileRepository => {
        const url = config.get<string>("db.url");
        return url ? new PrismaProfileRepository(url) : new MemoryProfileRepository();
      },
    },
    ProfileService,
  ],
  exports: [ProfileService],
})
export class ProfileModule {}
