import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ProfileModule } from "../profile/profile.module";
import { TasksModule } from "../tasks/tasks.module";
import { MemoryReminderRepository } from "./memory-reminder.repository";
import { PrismaReminderRepository } from "./prisma-reminder.repository";
import { ReminderRepository } from "./reminder.repository";
import { ReminderScheduler } from "./reminder.scheduler";
import { CronController } from "./cron.controller";
import { CalendarController, MeController, NotificationsController, RemindersController } from "./reminders.controller";
import { RemindersService } from "./reminders.service";
import { TelegramBot } from "./senders/telegram.bot";
import { WebPushSender } from "./senders/web-push.sender";

@Module({
  imports: [TasksModule, ProfileModule],
  controllers: [RemindersController, NotificationsController, MeController, CalendarController, CronController],
  providers: [
    {
      // Neon when DATABASE_URL is set, otherwise in-memory (demo).
      provide: ReminderRepository,
      inject: [ConfigService],
      useFactory: (config: ConfigService): ReminderRepository => {
        const url = config.get<string>("db.url");
        return url ? new PrismaReminderRepository(url) : new MemoryReminderRepository();
      },
    },
    RemindersService,
    WebPushSender,
    TelegramBot,
    ReminderScheduler,
  ],
  exports: [RemindersService],
})
export class RemindersModule {}
