import type { ChannelSettings, PushSubscriptionRecord, Reminder, ReminderDraft, ReminderPatch } from "./reminder.types";

// Storage port for reminders and the user's notification channels. Memory or Neon (Prisma),
// picked in RemindersModule the same way as tasks.
export abstract class ReminderRepository {
  abstract readonly kind: "neon" | "memory";
  abstract listByUser(userId: string): Promise<Reminder[]>;
  abstract get(id: string): Promise<Reminder | undefined>;
  abstract createMany(userId: string, drafts: readonly ReminderDraft[]): Promise<Reminder[]>;
  abstract due(now: Date, limit: number): Promise<Reminder[]>;
  abstract update(id: string, patch: ReminderPatch): Promise<void>;
  /** Deletes reminders by id (stopped ones, or those of a removed task): nothing is kept. */
  abstract delete(ids: readonly string[]): Promise<void>;
  abstract deleteAll(userId: string): Promise<void>;

  abstract channels(userId: string): Promise<ChannelSettings>;
  abstract setTelegram(userId: string, chatId: string | null): Promise<void>;
  abstract userByTelegram(chatId: string): Promise<string | undefined>;
  abstract addPush(userId: string, subscription: PushSubscriptionRecord): Promise<void>;
  abstract removePush(userId: string, endpoint?: string): Promise<void>;
  abstract removePushEndpoint(endpoint: string): Promise<void>;
}
