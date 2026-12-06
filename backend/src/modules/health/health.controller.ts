import { Controller, Get, Header, HttpStatus, Res } from "@nestjs/common";
import type { Response } from "express";
import { Public } from "../auth/public.decorator";
import { type HealthReport, HealthService } from "./health.service";
import { renderStatusPage } from "./status-page";

@Controller()
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** Full check. 200 when ok, 503 when a configured dependency (e.g. the database) is down. */
  @Public()
  @Get("health")
  async check(@Res({ passthrough: true }) res: Response): Promise<HealthReport> {
    const report = await this.health.report();
    res.status(report.status === "ok" ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return report;
  }

  /** Liveness only: the process is up. Use this for platform health checks (no restart loops). */
  @Public()
  @Get("health/live")
  live(): { status: "ok" } {
    return { status: "ok" };
  }

  /** Human-readable status page at the root URL (excluded from the /v1 prefix in app.setup.ts). */
  @Public()
  @Get("/")
  @Header("Content-Type", "text/html; charset=utf-8")
  @Header("Cache-Control", "no-store")
  async page(): Promise<string> {
    return renderStatusPage(await this.health.report());
  }
}
