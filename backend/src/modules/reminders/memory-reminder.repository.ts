import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { ReminderRepository } from "./reminder.repository";
import type { ChannelSettings, PushSubscriptionRecord, Reminder, ReminderDraft, ReminderPatch } from "./reminder.types";

// In-memory adapter for demo mode (no DATABASE_URL). Resets when the API restarts.
@Injectable()
export class MemoryReminderRepository extends ReminderRepository {
  readonly kind = "memory" as const;
  private readonly reminders = new Map<string, Reminder>();
  private readonly telegram = new Map<string, string>(); // userId -> chatId
  private readonly push = new Map<string, PushSubscriptionRecord[]>();

  async listByUser(userId: string): Promise<Reminder[]> {
    return [...this.reminders.values()].filter((item) => item.userId === userId);
  }

  async get(id: string): Promise<Reminder | undefined> {
    return this.reminders.get(id);
  }

  async createMany(userId: string, drafts: readonly ReminderDraft[]): Promise<Reminder[]> {
    return drafts.map((draft) => {
      const reminder: Reminder = { id: randomUUID(), userId, ...draft, status: "pending", sentAt: null, channels: [] };
      this.reminders.set(reminder.id, reminder);
      return reminder;
    });
  }

  async due(now: Date, limit: number): Promise<Reminder[]> {
    return [...this.reminders.values()]
      .filter((item) => item.status === "pending" && new Date(item.scheduledAt) <= now)
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
      .slice(0, limit);
  }

  async update(id: string, patch: ReminderPatch): Promise<void> {
    const current = this.reminders.get(id);
    if (current) this.reminders.set(id, { ...current, ...patch });
  }

  async delete(ids: readonly string[]): Promise<void> {
    for (const id of ids) this.reminders.delete(id);
  }

  async deleteAll(userId: string): Promise<void> {
    for (const [id, item] of this.reminders) if (item.userId === userId) this.reminders.delete(id);
    this.telegram.delete(userId);
    this.push.delete(userId);
  }

  async channels(userId: string): Promise<ChannelSettings> {
    return { telegramChatId: this.telegram.get(userId) ?? null, push: this.push.get(userId) ?? [] };
  }

  async setTelegram(userId: string, chatId: string | null): Promise<void> {
    for (const [otherUser, otherChat] of this.telegram) if (otherChat === chatId) this.telegram.delete(otherUser);
    if (chatId) this.telegram.set(userId, chatId);
    else this.telegram.delete(userId);
  }

  async userByTelegram(chatId: string): Promise<string | undefined> {
    for (const [userId, linked] of this.telegram) if (linked === chatId) return userId;
    return undefined;
  }

  async addPush(userId: string, subscription: PushSubscriptionRecord): Promise<void> {
    await this.removePushEndpoint(subscription.endpoint);
    this.push.set(userId, [...(this.push.get(userId) ?? []), subscription]);
  }

  async removePush(userId: string, endpoint?: string): Promise<void> {
    if (!endpoint) {
      this.push.delete(userId);
      return;
    }
    this.push.set(userId, (this.push.get(userId) ?? []).filter((item) => item.endpoint !== endpoint));
  }

  async removePushEndpoint(endpoint: string): Promise<void> {
    for (const [userId, list] of this.push) this.push.set(userId, list.filter((item) => item.endpoint !== endpoint));
  }
}
