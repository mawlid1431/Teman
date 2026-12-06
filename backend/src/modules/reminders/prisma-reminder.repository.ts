import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";
import { ReminderRepository } from "./reminder.repository";
import type {
  ChannelSettings,
  PushSubscriptionRecord,
  Reminder,
  ReminderChannel,
  ReminderDraft,
  ReminderKind,
  ReminderPatch,
  ReminderStatus,
} from "./reminder.types";

type ReminderRow = {
  id: string;
  userId: string;
  taskId: string | null;
  kind: string;
  locale: string;
  note: string | null;
  scheduledAt: Date;
  status: string;
  sentAt: Date | null;
  channels: string[];
};

const toReminder = (row: ReminderRow): Reminder => ({
  id: row.id,
  userId: row.userId,
  taskId: row.taskId,
  kind: row.kind as ReminderKind,
  locale: row.locale === "ms" ? "ms" : "en",
  note: row.note,
  scheduledAt: row.scheduledAt.toISOString(),
  status: row.status as ReminderStatus,
  sentAt: row.sentAt?.toISOString() ?? null,
  channels: row.channels as ReminderChannel[],
});

// Neon adapter, used when DATABASE_URL is set.
@Injectable()
export class PrismaReminderRepository extends ReminderRepository implements OnModuleDestroy {
  readonly kind = "neon" as const;
  private readonly prisma: PrismaClient;

  constructor(connectionString: string) {
    super();
    this.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  }

  async listByUser(userId: string): Promise<Reminder[]> {
    return (await this.prisma.reminder.findMany({ where: { userId }, orderBy: { scheduledAt: "asc" } })).map(toReminder);
  }

  async get(id: string): Promise<Reminder | undefined> {
    const row = await this.prisma.reminder.findUnique({ where: { id } });
    return row ? toReminder(row) : undefined;
  }

  async createMany(userId: string, drafts: readonly ReminderDraft[]): Promise<Reminder[]> {
    const rows = await this.prisma.$transaction(
      drafts.map((draft) =>
        this.prisma.reminder.create({ data: { userId, ...draft, scheduledAt: new Date(draft.scheduledAt) } }),
      ),
    );
    return rows.map(toReminder);
  }

  async due(now: Date, limit: number): Promise<Reminder[]> {
    const rows = await this.prisma.reminder.findMany({
      where: { status: "pending", scheduledAt: { lte: now } },
      orderBy: { scheduledAt: "asc" },
      take: limit,
    });
    return rows.map(toReminder);
  }

  async update(id: string, patch: ReminderPatch): Promise<void> {
    await this.prisma.reminder.update({
      where: { id },
      data: {
        status: patch.status,
        channels: patch.channels,
        scheduledAt: patch.scheduledAt ? new Date(patch.scheduledAt) : undefined,
        sentAt: patch.sentAt === undefined ? undefined : patch.sentAt ? new Date(patch.sentAt) : null,
      },
    });
  }

  async delete(ids: readonly string[]): Promise<void> {
    if (ids.length > 0) await this.prisma.reminder.deleteMany({ where: { id: { in: [...ids] } } });
  }

  async deleteAll(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.reminder.deleteMany({ where: { userId } }),
      this.prisma.telegramLink.deleteMany({ where: { userId } }),
      this.prisma.pushSubscription.deleteMany({ where: { userId } }),
    ], { maxWait: 10_000 });
  }

  async channels(userId: string): Promise<ChannelSettings> {
    const [link, push] = await Promise.all([
      this.prisma.telegramLink.findUnique({ where: { userId } }),
      this.prisma.pushSubscription.findMany({ where: { userId } }),
    ]);
    return {
      telegramChatId: link?.chatId ?? null,
      push: push.map(({ endpoint, p256dh, auth }) => ({ endpoint, p256dh, auth })),
    };
  }

  async setTelegram(userId: string, chatId: string | null): Promise<void> {
    if (!chatId) {
      await this.prisma.telegramLink.deleteMany({ where: { userId } });
      return;
    }
    await this.prisma.$transaction([
      this.prisma.telegramLink.deleteMany({ where: { chatId, NOT: { userId } } }),
      this.prisma.telegramLink.upsert({ where: { userId }, create: { userId, chatId }, update: { chatId } }),
    ]);
  }

  async userByTelegram(chatId: string): Promise<string | undefined> {
    return (await this.prisma.telegramLink.findUnique({ where: { chatId } }))?.userId;
  }

  async addPush(userId: string, subscription: PushSubscriptionRecord): Promise<void> {
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: subscription.endpoint },
      create: { userId, ...subscription },
      update: { userId, p256dh: subscription.p256dh, auth: subscription.auth },
    });
  }

  async removePush(userId: string, endpoint?: string): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({ where: endpoint ? { userId, endpoint } : { userId } });
  }

  async removePushEndpoint(endpoint: string): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({ where: { endpoint } });
  }

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
