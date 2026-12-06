import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { DeviceGuard } from "./device.guard";

@Module({ providers: [{ provide: APP_GUARD, useClass: DeviceGuard }] })
export class AuthModule {}
