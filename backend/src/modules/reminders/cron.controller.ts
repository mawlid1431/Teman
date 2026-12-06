import { Controller, Get, Headers, UnauthorizedException } from "@nestjs/common";
import { Public } from "../auth/public.decorator";
import { ReminderScheduler } from "./reminder.scheduler";

// Vercel Cron hits this every minute (see vercel.json). Local/Docker still use the in-process timer.
@Controller("cron")
export class CronController {
  constructor(private readonly scheduler: ReminderScheduler) {}

  @Public()
  @Get("reminders")
  async reminders(@Headers("authorization") authorization?: string): Promise<{ ok: true; sent: number }> {
    const secret = process.env.CRON_SECRET ?? "";
    // On Vercel, Cron sends Authorization: Bearer $CRON_SECRET. Locally, skip when unset.
    if (secret) {
      const expected = `Bearer ${secret}`;
      if (authorization !== expected) throw new UnauthorizedException("Invalid cron secret");
    } else if (process.env.VERCEL) {
      throw new UnauthorizedException("CRON_SECRET is not set");
    }
    const sent = await this.scheduler.tick();
    return { ok: true, sent };
  }
}
