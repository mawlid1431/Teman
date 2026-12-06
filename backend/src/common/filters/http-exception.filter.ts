import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Response } from "express";

type ErrorBody = { code: string; message: string; retryable: boolean };

// One error shape for the whole API (TECH_STACK.md): { code, message, retryable }.
// Logs carry the status and path only, never request bodies (RULES.md 2.7).
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<{ url: string }>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= 500) {
      const reason = exception instanceof Error ? exception.name : "unknown";
      this.logger.error(`${status} ${request.url} ${reason}`);
    }

    const body: ErrorBody = {
      code: HttpStatus[status] ?? "ERROR",
      message: exception instanceof HttpException ? readMessage(exception) : "Something went wrong",
      retryable: status >= 500 || status === HttpStatus.TOO_MANY_REQUESTS,
    };
    response.status(status).json(body);
  }
}

function readMessage(exception: HttpException): string {
  const response = exception.getResponse();
  if (typeof response === "string") return response;
  if (typeof response === "object" && response !== null && "message" in response) {
    const { message } = response as { message: unknown };
    if (Array.isArray(message)) return message.join("; ");
    if (typeof message === "string") return message;
  }
  return exception.message;
}
