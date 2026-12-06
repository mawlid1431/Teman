import { createParamDecorator, type ExecutionContext } from "@nestjs/common";

export type AuthedRequest = { userId?: string; headers: Record<string, string | string[] | undefined> };

// The guard always sets userId on non-public routes.
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const request = context.switchToHttp().getRequest<AuthedRequest>();
  return request.userId ?? "";
});
