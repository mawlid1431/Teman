import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomBytes } from "node:crypto";
import { actionLabels } from "../reminder-rules";
import type { ReminderLocale } from "../reminder.types";
import { RemindersService } from "../reminders.service";

const API = "https://api.telegram.org";
const LINK_CODE_TTL_MS = 10 * 60 * 1000;
const POLL_TIMEOUT_S = 25;
const RETRY_MS = 5000;

type TelegramUpdate = {
  update_id: number;
  message?: { chat: { id: number }; text?: string };
  callback_query?: { id: string; data?: string; message?: { chat: { id: number } } };
};

const copy = {
  linked: "TEMAN is connected. I'll send gentle reminders here.\nTEMAN dah disambung. Saya akan hantar peringatan di sini.",
  unlinked: "Reminders on Telegram are off.\nPeringatan Telegram dimatikan.",
  badCode:
    "That link has expired. Open TEMAN and press Connect Telegram again.\nPautan dah tamat. Buka TEMAN dan tekan Sambung Telegram sekali lagi.",
  hello:
    "Hi! Open TEMAN and press Connect Telegram to get reminders here.\nHai! Buka TEMAN dan tekan Sambung Telegram untuk terima peringatan.",
  snoozed: { en: "Snoozed. I'll remind you again soon.", ms: "Ditunda. Saya ingatkan lagi nanti." },
  stopped: { en: "Okay, this reminder is stopped.", ms: "Baik, peringatan ini dihentikan." },
  gone: { en: "This reminder is no longer active.", ms: "Peringatan ini tidak aktif lagi." },
} as const;

// Telegram reminders (PRD F10). Enabled when TELEGRAM_BOT_TOKEN is set. Long polling, so it works
// on localhost without a public webhook. Linking: the app gets a one-time code, the user opens
// t.me/<bot>?start=<code>, and the bot stores the chat id. No phone number is stored.
@Injectable()
export class TelegramBot implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramBot.name);
  private readonly token: string;
  private readonly appUrl: string;
  private username: string | null = null;
  private readonly codes = new Map<string, { userId: string; expires: number }>();
  private offset = 0;
  private running = false;
  private abort: AbortController | null = null;

  constructor(
    config: ConfigService,
    private readonly reminders: RemindersService,
  ) {
    this.token = config.get<string>("reminders.telegramBotToken") ?? "";
    this.appUrl = config.get<string>("reminders.appUrl") ?? "";
  }

  isConfigured(): boolean {
    return Boolean(this.token);
  }

  get botUsername(): string | null {
    return this.username;
  }

  async onModuleInit(): Promise<void> {
    if (!this.token || process.env.NODE_ENV === "test") return;
    try {
      const me = await this.call<{ username: string }>("getMe", {});
      this.username = me.username;
      // Long polling needs a process that stays up. On Vercel, resolve the bot username for
      // link URLs only; inbound Telegram updates need a webhook (post-hackathon).
      if (process.env.VERCEL) {
        this.logger.log(`telegram.ready @${this.username} (send-only on Vercel)`);
        return;
      }
      this.running = true;
      void this.poll();
      this.logger.log(`telegram.ready @${this.username}`);
    } catch (error) {
      this.logger.warn(`telegram.unavailable ${error instanceof Error ? error.message : "unknown"}`);
    }
  }

  onModuleDestroy(): void {
    this.running = false;
    this.abort?.abort();
  }

  createLinkCode(userId: string): { code: string; url: string | null } {
    const code = randomBytes(9).toString("base64url");
    this.codes.set(code, { userId, expires: Date.now() + LINK_CODE_TTL_MS });
    return { code, url: this.username ? `https://t.me/${this.username}?start=${code}` : null };
  }

  async sendReminder(chatId: string, reminderId: string, text: string, locale: ReminderLocale): Promise<boolean> {
    const labels = actionLabels[locale];
    const keyboard: { text: string; callback_data?: string; url?: string }[][] = [
      [
        { text: labels.snooze, callback_data: `snooze:${reminderId}` },
        { text: labels.stop, callback_data: `stop:${reminderId}` },
      ],
    ];
    // Telegram refuses localhost links in buttons, so "Open" only appears for a deployed app.
    if (this.appUrl.startsWith("https://")) keyboard.push([{ text: labels.open, url: `${this.appUrl}/${locale}/app` }]);
    try {
      await this.call("sendMessage", { chat_id: chatId, text: `TEMAN · ${text}`, reply_markup: { inline_keyboard: keyboard } });
      return true;
    } catch (error) {
      this.logger.warn(`telegram.send_failed ${error instanceof Error ? error.message : "unknown"}`);
      return false;
    }
  }

  private async poll(): Promise<void> {
    while (this.running) {
      try {
        this.abort = new AbortController();
        const updates = await this.call<TelegramUpdate[]>(
          "getUpdates",
          { offset: this.offset, timeout: POLL_TIMEOUT_S, allowed_updates: ["message", "callback_query"] },
          this.abort.signal,
        );
        for (const update of updates) {
          this.offset = update.update_id + 1;
          await this.handle(update).catch((error: unknown) =>
            this.logger.warn(`telegram.update_failed ${error instanceof Error ? error.message : "unknown"}`),
          );
        }
      } catch (error) {
        if (!this.running) return;
        this.logger.warn(`telegram.poll_failed ${error instanceof Error ? error.message : "unknown"}`);
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
      }
    }
  }

  private async handle(update: TelegramUpdate): Promise<void> {
    const repo = this.reminders.repo;
    if (update.message) {
      const chatId = String(update.message.chat.id);
      const text = update.message.text?.trim() ?? "";
      const start = /^\/start(?:\s+(\S+))?$/.exec(text);
      if (start?.[1]) {
        const entry = this.codes.get(start[1]);
        this.codes.delete(start[1]);
        if (!entry || entry.expires < Date.now()) {
          await this.reply(chatId, copy.badCode);
          return;
        }
        await repo.setTelegram(entry.userId, chatId);
        await this.reply(chatId, copy.linked);
        return;
      }
      if (text === "/stop") {
        const userId = await repo.userByTelegram(chatId);
        if (userId) await repo.setTelegram(userId, null);
        await this.reply(chatId, copy.unlinked);
        return;
      }
      await this.reply(chatId, copy.hello);
      return;
    }

    const query = update.callback_query;
    if (!query?.data || !query.message) return;
    const chatId = String(query.message.chat.id);
    const [action, reminderId] = query.data.split(":");
    const userId = await repo.userByTelegram(chatId);
    const reminder = reminderId ? await repo.get(reminderId) : undefined;
    const locale: ReminderLocale = reminder?.locale ?? "en";
    if (!userId || !reminder || reminder.userId !== userId) {
      await this.call("answerCallbackQuery", { callback_query_id: query.id, text: copy.gone[locale] });
      return;
    }
    if (action === "snooze") await this.reminders.snooze(userId, reminder.id);
    if (action === "stop") await this.reminders.stop(userId, reminder.id);
    await this.call("answerCallbackQuery", {
      callback_query_id: query.id,
      text: action === "snooze" ? copy.snoozed[locale] : copy.stopped[locale],
    });
  }

  private async reply(chatId: string, text: string): Promise<void> {
    await this.call("sendMessage", { chat_id: chatId, text });
  }

  private async call<T>(method: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
    const response = await fetch(`${API}/bot${this.token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: signal ?? AbortSignal.timeout(15_000),
    });
    const data = (await response.json()) as { ok: boolean; result: T; description?: string };
    if (!data.ok) throw new Error(`${method}: ${data.description ?? response.status}`);
    return data.result;
  }
}
