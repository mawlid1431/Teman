import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from "@nestjs/common";
import { Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { CurrentUser } from "../auth/current-user.decorator";
import { ProfileService } from "../profile/profile.service";
import type { CheckIn, Profile } from "../profile/profile.types";
import { TasksService } from "../tasks/tasks.service";
import type { Task } from "../tasks/task.types";
import { NOTE_MAX, SNOOZE_MINUTES } from "./reminder-rules";
import type { Reminder, ReminderLocale, RemindersView } from "./reminder.types";
import { RemindersService } from "./reminders.service";
import { TelegramBot } from "./senders/telegram.bot";
import { WebPushSender } from "./senders/web-push.sender";

export class CreateReminderDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(43_200)
  minutesFromNow?: number;

  @IsOptional()
  @IsISO8601()
  at?: string;

  @IsOptional()
  @IsString()
  @MaxLength(NOTE_MAX)
  note?: string;

  @IsIn(["en", "ms"])
  locale: ReminderLocale = "en";
}

export class SnoozeDto {
  @IsOptional()
  @IsInt()
  @Min(SNOOZE_MINUTES.min)
  @Max(SNOOZE_MINUTES.max)
  minutes?: number;
}

class PushKeysDto {
  @IsString()
  @MaxLength(200)
  p256dh!: string;

  @IsString()
  @MaxLength(100)
  auth!: string;
}

export class PushSubscriptionDto {
  @IsUrl({ require_tld: false, protocols: ["https"] })
  @MaxLength(1000)
  endpoint!: string;

  @ValidateNested()
  @Type(() => PushKeysDto)
  keys!: PushKeysDto;
}

export class UnsubscribeDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  endpoint?: string;
}

export type NotificationSettings = {
  push: { available: boolean; publicKey: string | null; subscribed: number };
  telegram: { available: boolean; linked: boolean; botUsername: string | null };
  quietHours: { start: number; end: number };
};

@Controller("reminders")
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @Get()
  list(@CurrentUser() userId: string): Promise<RemindersView> {
    return this.reminders.list(userId);
  }

  @Post()
  async create(@CurrentUser() userId: string, @Body() body: CreateReminderDto): Promise<{ reminder: Reminder; movedForQuietHours: boolean }> {
    const at = body.at ? new Date(body.at) : new Date(Date.now() + (body.minutesFromNow ?? 1) * 60_000);
    return this.reminders.scheduleCustom(userId, { at, note: body.note, locale: body.locale });
  }

  @Post(":id/snooze")
  snooze(@CurrentUser() userId: string, @Param("id", new ParseUUIDPipe()) id: string, @Body() body: SnoozeDto): Promise<Reminder> {
    return this.reminders.snooze(userId, id, body.minutes);
  }

  @Delete(":id")
  @HttpCode(204)
  stop(@CurrentUser() userId: string, @Param("id", new ParseUUIDPipe()) id: string): Promise<void> {
    return this.reminders.stop(userId, id);
  }
}

@Controller("notifications")
export class NotificationsController {
  constructor(
    private readonly reminders: RemindersService,
    private readonly push: WebPushSender,
    private readonly telegram: TelegramBot,
  ) {}

  @Get()
  async settings(@CurrentUser() userId: string): Promise<NotificationSettings> {
    const channels = await this.reminders.repo.channels(userId);
    return {
      push: { available: this.push.isConfigured(), publicKey: this.push.publicKey || null, subscribed: channels.push.length },
      telegram: {
        available: this.telegram.isConfigured() && this.telegram.botUsername !== null,
        linked: channels.telegramChatId !== null,
        botUsername: this.telegram.botUsername,
      },
      quietHours: { start: 23, end: 7 },
    };
  }

  @Post("push")
  @HttpCode(204)
  async subscribe(@CurrentUser() userId: string, @Body() body: PushSubscriptionDto): Promise<void> {
    await this.reminders.repo.addPush(userId, { endpoint: body.endpoint, p256dh: body.keys.p256dh, auth: body.keys.auth });
  }

  @Post("push/remove")
  @HttpCode(204)
  async unsubscribe(@CurrentUser() userId: string, @Body() body: UnsubscribeDto): Promise<void> {
    await this.reminders.repo.removePush(userId, body.endpoint);
  }

  @Post("telegram/link")
  link(@CurrentUser() userId: string): { url: string | null } {
    return { url: this.telegram.createLinkCode(userId).url };
  }

  @Delete("telegram")
  @HttpCode(204)
  async unlink(@CurrentUser() userId: string): Promise<void> {
    await this.reminders.repo.setTelegram(userId, null);
  }
}

// RULES.md 2.6: export and delete everything (tasks, reminders, notification channels).
@Controller("me")
export class MeController {
  constructor(
    private readonly tasks: TasksService,
    private readonly reminders: RemindersService,
    private readonly profiles: ProfileService,
  ) {}

  @Get("export")
  async export(@CurrentUser() userId: string): Promise<{
    profile: Profile | null;
    checkIns: CheckIn[];
    tasks: Task[];
    reminders: Reminder[];
    notifications: { telegramLinked: boolean; pushSubscriptions: number };
    exportedAt: string;
  }> {
    const [{ profile, checkIns }, tasks, reminders, channels] = await Promise.all([
      this.profiles.exportData(userId),
      this.tasks.list(userId),
      this.reminders.repo.listByUser(userId),
      this.reminders.repo.channels(userId),
    ]);
    return {
      profile,
      checkIns,
      tasks,
      reminders,
      notifications: { telegramLinked: channels.telegramChatId !== null, pushSubscriptions: channels.push.length },
      exportedAt: new Date().toISOString(),
    };
  }

  @Delete()
  @HttpCode(204)
  async deleteAll(@CurrentUser() userId: string): Promise<void> {
    // One after another: started together, the transactions time out waiting for connections (P2028).
    await this.tasks.deleteAll(userId);
    await this.reminders.deleteAll(userId);
    await this.profiles.deleteAll(userId);
  }
}

// Everything the calendar screen shows, in one call: the user's tasks (with steps) and their
// pending reminders. Only this user's rows are ever read.
@Controller("calendar")
export class CalendarController {
  constructor(
    private readonly tasks: TasksService,
    private readonly reminders: RemindersService,
  ) {}

  @Get()
  async calendar(@CurrentUser() userId: string): Promise<{ tasks: Task[]; reminders: RemindersView["upcoming"] }> {
    const [tasks, view] = await Promise.all([this.tasks.list(userId), this.reminders.list(userId)]);
    return { tasks, reminders: view.upcoming };
  }

  @Delete("tasks/:id")
  @HttpCode(204)
  removeTask(@CurrentUser() userId: string, @Param("id", new ParseUUIDPipe()) id: string): Promise<void> {
    return this.reminders.removeTask(userId, id);
  }
}
