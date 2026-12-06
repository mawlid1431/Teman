import { type INestApplication, RequestMethod, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import helmet from "helmet";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";

// Global setup in one place, shared by main.ts and tests.
export function setupApp(app: INestApplication): void {
  const config = app.get(ConfigService);
  app.use(helmet());
  app.enableCors({ origin: config.getOrThrow<string | string[]>("app.corsOrigin") });
  // The root URL serves the status page (health.controller.ts); everything else lives under /v1.
  app.setGlobalPrefix("v1", { exclude: [{ path: "/", method: RequestMethod.GET }] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
}
