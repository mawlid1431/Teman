import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as webpush from "web-push";
import type { PushSubscriptionRecord } from "../reminder.types";

export type PushPayload = {
  id: string;
  title: string;
  body: string;
  url: string;
  actions: { snooze: string; open: string };
};

// Browser push (PRD F10). Enabled when VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are set.
@Injectable()
export class WebPushSender {
  private readonly logger = new Logger(WebPushSender.name);
  readonly publicKey: string;
  private readonly enabled: boolean;

  constructor(config: ConfigService) {
    this.publicKey = config.get<string>("reminders.vapidPublicKey") ?? "";
    const privateKey = config.get<string>("reminders.vapidPrivateKey") ?? "";
    const subject = config.get<string>("reminders.vapidSubject") ?? "https://localhost";
    this.enabled = Boolean(this.publicKey && privateKey);
    if (this.enabled) webpush.setVapidDetails(subject, this.publicKey, privateKey);
  }

  isConfigured(): boolean {
    return this.enabled;
  }

  /** Sends to one subscription. Returns "gone" when the browser unsubscribed (404/410). */
  async send(subscription: PushSubscriptionRecord, payload: PushPayload): Promise<"sent" | "gone" | "failed"> {
    if (!this.enabled) return "failed";
    try {
      await webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify(payload),
        { TTL: 60 * 60 },
      );
      return "sent";
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) return "gone";
      this.logger.warn(`push.failed status=${status ?? "unknown"}`);
      return "failed";
    }
  }
}
