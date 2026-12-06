import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { aiConfig, appConfig, dbConfig, remindersConfig, speechConfig } from "./config/app.config";
import { validateEnv } from "./config/env.validation";
import { AgentModule } from "./modules/agent/agent.module";
import { AuthModule } from "./modules/auth/auth.module";
import { HealthModule } from "./modules/health/health.module";
import { TasksModule } from "./modules/tasks/tasks.module";
import { RemindersModule } from "./modules/reminders/reminders.module";
import { VoiceModule } from "./modules/voice/voice.module";
import { ProfileModule } from "./modules/profile/profile.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [appConfig, aiConfig, dbConfig, remindersConfig, speechConfig],
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([{ ttl: 600_000, limit: 120 }]),
    AuthModule,
    HealthModule,
    TasksModule,
    AgentModule,
    VoiceModule,
    RemindersModule,
    ProfileModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
