import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { CreateTaskDto, UpdateStepDto } from "./dto/task.dto";
import { TasksService } from "./tasks.service";
import type { Step, Task, TodayView } from "./task.types";

@Controller()
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get("today")
  today(@CurrentUser() userId: string): Promise<TodayView> {
    return this.tasks.today(userId);
  }

  @Get("tasks")
  list(@CurrentUser() userId: string): Promise<Task[]> {
    return this.tasks.list(userId);
  }

  @Post("tasks")
  async create(@CurrentUser() userId: string, @Body() body: CreateTaskDto): Promise<Task> {
    return (await this.tasks.create(userId, body)).task;
  }

  @Patch("steps/:id")
  updateStep(
    @CurrentUser() userId: string,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: UpdateStepDto,
  ): Promise<Step> {
    return this.tasks.setStepStatus(userId, id, body.status);
  }
}
