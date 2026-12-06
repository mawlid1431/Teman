import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { actionLabels, inQuietHours, outOfQuietHours } from "./reminder-rules";
import type { Reminder, ReminderChannel } from "./reminder.types";
import { RemindersService } from "./reminders.service";
import { TelegramBot } from "./senders/telegram.bot";
import { WebPushSender } from "./senders/web-push.sender";

const TICK_MS = 15_000;
const BATCH = 50;

// Sends due reminders on every tick. The hackathon build runs this in the API process instead of
// a BullMQ worker (SYSTEM_DESIGN.md 1); the rules are the same. Logs carry counts only, never
// message content (SYSTEM_DESIGN.md 11).
@Injectable()
export class ReminderScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReminderScheduler.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private ticking = false;
  private readonly appUrl: string;

  constructor(
    config: ConfigService,
    private readonly reminders: RemindersService,
    private readonly push: WebPushSender,
    private readonly telegram: TelegramBot,
  ) {
    this.appUrl = config.get<string>("reminders.appUrl") ?? "http://localhost:3000";
  }

  onModuleInit(): void {
    if (process.env.NODE_ENV === "test") return;
    // On Vercel, setInterval does not keep running between invocations. vercel.json cron
    // calls GET /v1/cron/reminders instead.
    if (process.env.VERCEL) {
      this.logger.log("reminders.scheduler vercel_cron");
      return;
    }
    this.timer = setInterval(() => void this.tick(), TICK_MS);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(now = new Date()): Promise<number> {
    if (this.ticking) return 0;
    this.ticking = true;
    let sent = 0;
    try {
      const due = await this.reminders.repo.due(now, BATCH);
      for (const reminder of due) {
        if (await this.deliver(reminder, now)) sent += 1;
      }
      if (sent > 0) this.logger.log(`reminders.sent count=${sent}`);
    } catch (error) {
      this.logger.warn(`reminders.tick_failed ${error instanceof Error ? error.message : "unknown"}`);
    } finally {
      this.ticking = false;
    }
    return sent;
  }

  private async deliver(reminder: Reminder, now: Date): Promise<boolean> {
    const repo = this.reminders.repo;
    // RULES.md 4.2: quiet hours are never broken, even for a reminder that was due earlier.
    if (inQuietHours(now)) {
      await repo.update(reminder.id, { scheduledAt: outOfQuietHours(now).toISOString() });
      return false;
    }
    const { message, send } = await this.reminders.messageFor(reminder);
    if (!send) {
      // Its task is done or gone: the reminder has nothing left to say.
      await repo.delete([reminder.id]);
      return false;
    }

    // In-app always: the open app shows it as a banner.
    const channels: ReminderChannel[] = ["in_app"];
    const settings = await repo.channels(reminder.userId);

    if (this.push.isConfigured() && settings.push.length > 0) {
      const labels = actionLabels[reminder.locale];
      let delivered = false;
      for (const subscription of settings.push) {
        const result = await this.push.send(subscription, {
          id: reminder.id,
          title: "TEMAN",
          body: message,
          url: `${this.appUrl}/${reminder.locale}/app`,
          actions: { snooze: labels.snooze, open: labels.open },
        });
        if (result === "gone") await repo.removePushEndpoint(subscription.endpoint);
        if (result === "sent") delivered = true;
      }
      if (delivered) channels.push("push");
    }

    if (this.telegram.isConfigured() && settings.telegramChatId) {
      const ok = await this.telegram.sendReminder(settings.telegramChatId, reminder.id, message, reminder.locale);
      if (ok) channels.push("telegram");
    }

    await repo.update(reminder.id, { status: "sent", sentAt: now.toISOString(), channels });
    return true;
  }
}
