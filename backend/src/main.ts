import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { setupApp } from "./app.setup";
import { HealthService } from "./modules/health/health.service";

const logger = new Logger("Bootstrap");

// Any crash prints one clear line (name + message only, never request data) and exits non-zero,
// so the terminal / Vercel / Railway logs show "CRASHED" and the platform can restart the service.
function crash(kind: string, error: unknown): never {
  const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  logger.error(`✖ TEMAN API CRASHED (${kind}) — ${reason}`);
  if (error instanceof Error && error.stack && process.env.NODE_ENV !== "production") console.error(error.stack);
  process.exit(1);
}

process.on("uncaughtException", (error) => crash("uncaught exception", error));
process.on("unhandledRejection", (error) => crash("unhandled promise rejection", error));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => logger.warn(`■ TEMAN API stopping (${signal})`));
}

async function bootstrap(): Promise<void> {
  // abortOnError: false so a failed start reaches crash() below instead of Nest killing the process.
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  setupApp(app);
  app.enableShutdownHooks();
  const port = app.get(ConfigService).getOrThrow<number>("app.port");
  await app.listen(port);

  const report = await app.get(HealthService).report();
  const line = Object.entries(report.checks)
    .map(([name, state]) => `${name}=${state}`)
    .join("  ");
  logger.log(`✔ TEMAN API RUNNING on http://localhost:${port}  (status page: /  ·  JSON: /v1/health)`);
  if (report.status === "ok") logger.log(`  checks: ${line}`);
  else logger.warn(`  DEGRADED — checks: ${line}`);
}

bootstrap().catch((error: unknown) => crash("failed to start", error));
