import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";
import { TaskRepository } from "./task.repository";
import type { Step, StepDraft, StepStatus, Task } from "./task.types";

type StepRow = { id: string; taskId: string; order: number; title: string; minutes: number; status: string; doneAt: Date | null };
type TaskRow = { id: string; userId: string; title: string; deadline: Date | null; createdAt: Date; steps: StepRow[] };

const toStep = (row: StepRow): Step => ({
  id: row.id,
  taskId: row.taskId,
  order: row.order,
  title: row.title,
  minutes: row.minutes,
  status: (row.status === "done" ? "done" : "todo") satisfies StepStatus,
  doneAt: row.doneAt?.toISOString() ?? null,
});

const toTask = (row: TaskRow): Task => ({
  id: row.id,
  userId: row.userId,
  title: row.title,
  deadline: row.deadline?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
  steps: row.steps.map(toStep),
});

// Neon (Postgres) adapter, used when DATABASE_URL is set. Every query is scoped to the user id.
@Injectable()
export class PrismaTaskRepository extends TaskRepository implements OnModuleDestroy {
  readonly kind = "neon" as const;
  private readonly prisma: PrismaClient;

  constructor(connectionString: string) {
    super();
    this.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  }

  async list(userId: string): Promise<Task[]> {
    const rows = await this.prisma.task.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    return rows.map(toTask);
  }

  async create(userId: string, title: string, deadline: string | null, drafts: readonly StepDraft[]): Promise<Task> {
    const row = await this.prisma.task.create({
      data: {
        userId,
        title,
        deadline: deadline ? new Date(deadline) : null,
        steps: { create: drafts.map((draft, index) => ({ order: index + 1, title: draft.title, minutes: draft.minutes })) },
      },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    return toTask(row);
  }

  async setStepStatus(userId: string, stepId: string, status: Step["status"]): Promise<Step | undefined> {
    const owned = await this.prisma.step.findFirst({ where: { id: stepId, task: { userId } } });
    if (!owned) return undefined;
    const row = await this.prisma.step.update({
      where: { id: stepId },
      data: { status, doneAt: status === "done" ? new Date() : null },
    });
    return toStep(row);
  }

  async updateDeadline(userId: string, taskId: string, deadline: string | null): Promise<Task | undefined> {
    const owned = await this.prisma.task.findFirst({
      where: { id: taskId, userId },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    if (!owned) return undefined;
    const row = await this.prisma.task.update({
      where: { id: taskId },
      data: { deadline: deadline ? new Date(deadline) : null },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    return toTask(row);
  }

  async completeTask(userId: string, taskId: string, doneAt: Date): Promise<Task | undefined> {
    const owned = await this.prisma.task.findFirst({
      where: { id: taskId, userId },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    if (!owned) return undefined;
    await this.prisma.step.updateMany({
      where: { taskId, status: "todo" },
      data: { status: "done", doneAt },
    });
    const row = await this.prisma.task.findFirst({
      where: { id: taskId, userId },
      include: { steps: { orderBy: { order: "asc" } } },
    });
    return row ? toTask(row) : undefined;
  }

  async deleteTask(userId: string, taskId: string): Promise<boolean> {
    const { count } = await this.prisma.task.deleteMany({ where: { id: taskId, userId } });
    return count > 0;
  }

  async deleteAll(userId: string): Promise<void> {
    await this.prisma.task.deleteMany({ where: { userId } });
  }

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
