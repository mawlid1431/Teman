import type { Step, StepDraft, Task } from "./task.types";

// Storage port for tasks. Two adapters: Prisma + Neon when DATABASE_URL is set,
// in-memory otherwise (demo never breaks without a database).
export abstract class TaskRepository {
  abstract readonly kind: "neon" | "memory";
  abstract list(userId: string): Promise<Task[]>;
  abstract create(userId: string, title: string, deadline: string | null, drafts: readonly StepDraft[]): Promise<Task>;
  abstract setStepStatus(userId: string, stepId: string, status: Step["status"]): Promise<Step | undefined>;
  /** Moves a task deadline. Null clears it. False when the task is not theirs. */
  abstract updateDeadline(userId: string, taskId: string, deadline: string | null): Promise<Task | undefined>;
  /** Marks every remaining todo step on the task as done. */
  abstract completeTask(userId: string, taskId: string, doneAt: Date): Promise<Task | undefined>;
  abstract deleteAll(userId: string): Promise<void>;
  /** Deletes one of the user's tasks (and its steps). False when it is not theirs or not found. */
  abstract deleteTask(userId: string, taskId: string): Promise<boolean>;
}
