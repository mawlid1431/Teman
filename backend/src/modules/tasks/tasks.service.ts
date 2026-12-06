import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { cleanTitle, MAX_VISIBLE_STEPS, normaliseDeadline, normaliseSteps } from "./task-rules";
import { TaskRepository } from "./task.repository";
import type { Step, Task, TaskDraft, TodayView } from "./task.types";

export type TaskListScope = "today" | "tomorrow" | "upcoming" | "all";

const MYT_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class TasksService {
  constructor(private readonly repository: TaskRepository) {}

  get storage(): TaskRepository["kind"] {
    return this.repository.kind;
  }

  list(userId: string): Promise<Task[]> {
    return this.repository.list(userId);
  }

  /**
   * Creates a task, unless the user already has an unfinished task with the same title and the
   * same due date: then that one is returned and nothing is added (no duplicates in the calendar).
   */
  async create(userId: string, draft: TaskDraft, now = new Date()): Promise<{ task: Task; created: boolean }> {
    const title = cleanTitle(draft.title);
    const deadline = normaliseDeadline(draft.deadline, now);
    const existing = (await this.repository.list(userId)).find(
      (task) =>
        sameTitle(task.title, title) &&
        task.deadline === deadline &&
        task.steps.some((step) => step.status === "todo"),
    );
    if (existing) return { task: existing, created: false };
    const task = await this.repository.create(userId, title, deadline, normaliseSteps(draft.steps));
    return { task, created: true };
  }

  async remove(userId: string, taskId: string): Promise<void> {
    if (!(await this.repository.deleteTask(userId, taskId))) throw new NotFoundException("Task not found");
  }

  async setStepStatus(userId: string, stepId: string, status: Step["status"]): Promise<Step> {
    const step = await this.repository.setStepStatus(userId, stepId, status);
    if (!step) throw new NotFoundException("Step not found");
    return step;
  }

  /** Find an open task by id or fuzzy title (for voice/text "move that assignment"). */
  async findOpen(userId: string, query: { taskId?: string | null; title?: string | null }): Promise<Task | undefined> {
    const tasks = (await this.repository.list(userId)).filter((task) => task.steps.some((step) => step.status === "todo"));
    if (query.taskId) return tasks.find((task) => task.id === query.taskId);
    const title = typeof query.title === "string" ? query.title.trim() : "";
    if (!title) return tasks[0];
    const exact = tasks.find((task) => sameTitle(task.title, title));
    if (exact) return exact;
    const key = titleKey(title);
    return tasks.find((task) => titleKey(task.title).includes(key) || key.includes(titleKey(task.title)));
  }

  async reschedule(userId: string, taskId: string, deadline: string | null, now = new Date()): Promise<Task> {
    const normalised = normaliseDeadline(deadline, now);
    // Allow clearing the deadline even when normaliseDeadline would drop a past date.
    const next = deadline === null || deadline === "" ? null : normalised;
    if (deadline && !next) throw new BadRequestException("Deadline must be in the future");
    const task = await this.repository.updateDeadline(userId, taskId, next);
    if (!task) throw new NotFoundException("Task not found");
    return task;
  }

  async completeTask(userId: string, taskId: string, now = new Date()): Promise<Task> {
    const task = await this.repository.completeTask(userId, taskId, now);
    if (!task) throw new NotFoundException("Task not found");
    return task;
  }

  /** Open tasks filtered by when they are due (Malaysia calendar day). */
  async listByScope(userId: string, scope: TaskListScope, now = new Date()): Promise<Task[]> {
    const tasks = (await this.repository.list(userId))
      .filter((task) => task.steps.some((step) => step.status === "todo"))
      .sort((a, b) => deadlineValue(a) - deadlineValue(b));
    if (scope === "all") return tasks;
    const { start, end } = mytDayWindow(now, scope === "tomorrow" ? 1 : 0);
    if (scope === "today") {
      return tasks.filter((task) => {
        if (!task.deadline) return true;
        const at = new Date(task.deadline).getTime();
        return at >= start && at < end;
      });
    }
    if (scope === "tomorrow") {
      return tasks.filter((task) => {
        if (!task.deadline) return false;
        const at = new Date(task.deadline).getTime();
        return at >= start && at < end;
      });
    }
    // upcoming: due after end of today, or undated
    const todayEnd = mytDayWindow(now, 0).end;
    return tasks.filter((task) => !task.deadline || new Date(task.deadline).getTime() >= todayEnd);
  }

  /** The step the user should do next (first undone step of the most urgent task). */
  async currentStep(userId: string): Promise<Step | undefined> {
    return (await this.today(userId)).nextSteps[0];
  }

  async today(userId: string, now = new Date()): Promise<TodayView> {
    const tasks = await this.repository.list(userId);
    return buildToday(tasks, now);
  }

  deleteAll(userId: string): Promise<void> {
    return this.repository.deleteAll(userId);
  }
}

export function buildToday(tasks: Task[], now: Date): TodayView {
  const byUrgency = [...tasks].sort((a, b) => deadlineValue(a) - deadlineValue(b));
  const nextSteps = byUrgency
    .flatMap((task) =>
      task.steps
        .filter((step) => step.status === "todo")
        .map((step) => ({ ...step, taskTitle: task.title, deadline: task.deadline })),
    )
    .slice(0, MAX_VISIBLE_STEPS);
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const doneToday = tasks
    .flatMap((task) => task.steps)
    .filter((step) => step.doneAt !== null && new Date(step.doneAt) >= startOfDay).length;
  return { nextSteps, doneToday, tasks };
}

function sameTitle(a: string, b: string): boolean {
  return titleKey(a) === titleKey(b);
}

function titleKey(value: string): string {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function deadlineValue(task: Task): number {
  return task.deadline ? new Date(task.deadline).getTime() : Number.MAX_SAFE_INTEGER;
}

/** Start/end of a Malaysia calendar day as UTC ms, offsetDays=0 today, 1 tomorrow. */
function mytDayWindow(now: Date, offsetDays: number): { start: number; end: number } {
  const myt = new Date(now.getTime() + MYT_OFFSET_MS);
  const startMyt = Date.UTC(myt.getUTCFullYear(), myt.getUTCMonth(), myt.getUTCDate() + offsetDays, 0, 0, 0);
  return { start: startMyt - MYT_OFFSET_MS, end: startMyt - MYT_OFFSET_MS + DAY_MS };
}
