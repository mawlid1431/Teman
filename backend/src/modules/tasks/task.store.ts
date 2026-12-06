import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { TaskRepository } from "./task.repository";
import type { Step, StepDraft, Task } from "./task.types";

// In-memory adapter, used when DATABASE_URL is empty. Data resets when the API restarts.
@Injectable()
export class MemoryTaskRepository extends TaskRepository {
  readonly kind = "memory" as const;
  private readonly tasksByUser = new Map<string, Task[]>();

  async list(userId: string): Promise<Task[]> {
    return this.tasksByUser.get(userId) ?? [];
  }

  async create(userId: string, title: string, deadline: string | null, drafts: readonly StepDraft[]): Promise<Task> {
    const taskId = randomUUID();
    const steps: Step[] = drafts.map((draft, index) => ({
      id: randomUUID(),
      taskId,
      order: index + 1,
      title: draft.title,
      minutes: draft.minutes,
      status: "todo",
      doneAt: null,
    }));
    const task: Task = { id: taskId, userId, title, deadline, createdAt: new Date().toISOString(), steps };
    this.tasksByUser.set(userId, [...(this.tasksByUser.get(userId) ?? []), task]);
    return task;
  }

  async setStepStatus(userId: string, stepId: string, status: Step["status"]): Promise<Step | undefined> {
    const step = (this.tasksByUser.get(userId) ?? []).flatMap((task) => task.steps).find((item) => item.id === stepId);
    if (!step) return undefined;
    step.status = status;
    step.doneAt = status === "done" ? new Date().toISOString() : null;
    return step;
  }

  async updateDeadline(userId: string, taskId: string, deadline: string | null): Promise<Task | undefined> {
    const task = (this.tasksByUser.get(userId) ?? []).find((item) => item.id === taskId);
    if (!task) return undefined;
    task.deadline = deadline;
    return task;
  }

  async completeTask(userId: string, taskId: string, doneAt: Date): Promise<Task | undefined> {
    const task = (this.tasksByUser.get(userId) ?? []).find((item) => item.id === taskId);
    if (!task) return undefined;
    const at = doneAt.toISOString();
    for (const step of task.steps) {
      if (step.status === "todo") {
        step.status = "done";
        step.doneAt = at;
      }
    }
    return task;
  }

  async deleteTask(userId: string, taskId: string): Promise<boolean> {
    const tasks = this.tasksByUser.get(userId) ?? [];
    const kept = tasks.filter((task) => task.id !== taskId);
    this.tasksByUser.set(userId, kept);
    return kept.length !== tasks.length;
  }

  async deleteAll(userId: string): Promise<void> {
    this.tasksByUser.delete(userId);
  }

}
