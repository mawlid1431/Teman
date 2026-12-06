import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthedRequest } from "./current-user.decorator";
import { IS_PUBLIC_KEY } from "./public.decorator";

/** Header the frontend sends: a random UUID kept in that browser's storage. */
export const DEVICE_HEADER = "x-teman-device";
const DEVICE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// No accounts, no sign-in: each browser is its own private user, identified by the random id it
// sends in the X-Teman-Device header. Nobody shares one account and no personal login data is kept.
@Injectable()
export class DeviceGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const device = request.headers[DEVICE_HEADER];
    if (typeof device !== "string" || !DEVICE_ID.test(device)) throw new UnauthorizedException("Missing device id");
    request.userId = `device:${device.toLowerCase()}`;
    return true;
  }
}
