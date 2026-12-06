import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MemoryTaskRepository } from "./task.store";
import { TaskRepository } from "./task.repository";
import { PrismaTaskRepository } from "./prisma-task.repository";
import { TasksController } from "./tasks.controller";
import { TasksService } from "./tasks.service";

@Module({
  controllers: [TasksController],
  providers: [
    {
      // Neon when DATABASE_URL is set, otherwise in-memory (demo).
      provide: TaskRepository,
      inject: [ConfigService],
      useFactory: (config: ConfigService): TaskRepository => {
        const url = config.get<string>("db.url");
        return url ? new PrismaTaskRepository(url) : new MemoryTaskRepository();
      },
    },
    TasksService,
  ],
  exports: [TasksService],
})
export class TasksModule {}
