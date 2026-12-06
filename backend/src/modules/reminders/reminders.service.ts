import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { TasksService } from "../tasks/tasks.service";
import type { Task } from "../tasks/task.types";
import { ReminderRepository } from "./reminder.repository";
import {
  clampSnooze,
  CUSTOM_WINDOW,
  ladderForDeadline,
  NOTE_MAX,
  outOfQuietHours,
  type ReminderContext,
  reminderMessage,
  shouldSend,
} from "./reminder-rules";
import type { Reminder, ReminderLocale, RemindersView, ReminderView } from "./reminder.types";

const RECENT_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class RemindersService {
  constructor(
    private readonly repository: ReminderRepository,
    private readonly tasks: TasksService,
  ) {}

  get storage(): ReminderRepository["kind"] {
    return this.repository.kind;
  }

  get repo(): ReminderRepository {
    return this.repository;
  }

  /** Automatic ladder for a new task with a deadline. Returns the reminders created. */
  async scheduleForTask(userId: string, task: Task, locale: ReminderLocale, now = new Date()): Promise<Reminder[]> {
    if (!task.deadline) return [];
    const existing = await this.repository.listByUser(userId);
    if (existing.some((item) => item.taskId === task.id && item.status === "pending")) return [];
    const drafts = ladderForDeadline(new Date(task.deadline), now).map((item) => ({
      taskId: task.id,
      kind: item.kind,
      locale,
      note: null,
      scheduledAt: item.scheduledAt.toISOString(),
    }));
    return drafts.length ? this.repository.createMany(userId, drafts) : [];
  }

  /** After a deadline move: drop pending ladder reminders for the task, then schedule fresh ones. */
  async rescheduleForTask(userId: string, task: Task, locale: ReminderLocale, now = new Date()): Promise<Reminder[]> {
    const existing = await this.repository.listByUser(userId);
    const stale = existing
      .filter((item) => item.taskId === task.id && item.status === "pending" && item.kind !== "custom")
      .map((item) => item.id);
    if (stale.length) await this.repository.delete(stale);
    return this.scheduleForTask(userId, task, locale, now);
  }

  /** A reminder the user asked for ("remind me at 8 pm"). Quiet hours move it to 07:00. */
  async scheduleCustom(
    userId: string,
    input: { at: Date; note?: string | null; locale: ReminderLocale; taskId?: string | null },
    now = new Date(),
  ): Promise<{ reminder: Reminder; movedForQuietHours: boolean }> {
    const delta = input.at.getTime() - now.getTime();
    if (Number.isNaN(delta) || delta < CUSTOM_WINDOW.minMs - 1000 || delta > CUSTOM_WINDOW.maxMs) {
      throw new BadRequestException("Reminder time must be between 1 minute and 30 days from now");
    }
    const scheduledAt = outOfQuietHours(input.at);
    const note = input.note?.replace(/\s+/g, " ").trim().slice(0, NOTE_MAX) || null;
    // Same time (to the minute) and same note already pending: keep the one that exists.
    const minute = (iso: string) => Math.floor(Date.parse(iso) / 60_000);
    const duplicate = (await this.repository.listByUser(userId)).find(
      (item) =>
        item.status === "pending" &&
        minute(item.scheduledAt) === minute(scheduledAt.toISOString()) &&
        (item.note ?? "").toLocaleLowerCase() === (note ?? "").toLocaleLowerCase(),
    );
    if (duplicate) return { reminder: duplicate, movedForQuietHours: scheduledAt.getTime() !== input.at.getTime() };
    const [reminder] = await this.repository.createMany(userId, [
      { taskId: input.taskId ?? null, kind: "custom", locale: input.locale, note, scheduledAt: scheduledAt.toISOString() },
    ]);
    if (!reminder) throw new BadRequestException("Could not create reminder");
    return { reminder, movedForQuietHours: scheduledAt.getTime() !== input.at.getTime() };
  }

  async list(userId: string, now = new Date()): Promise<RemindersView> {
    const [reminders, tasks] = await Promise.all([this.repository.listByUser(userId), this.tasks.list(userId)]);
    const view = (item: Reminder): ReminderView => {
      const context = contextFor(item, tasks);
      return { ...item, message: reminderMessage(item, context), taskTitle: context.taskTitle };
    };
    const upcoming = reminders
      .filter((item) => item.status === "pending")
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
      .map(view);
    const recent = reminders
      .filter((item) => item.status === "sent" && item.sentAt && now.getTime() - new Date(item.sentAt).getTime() < RECENT_MS)
      .sort((a, b) => (b.sentAt ?? "").localeCompare(a.sentAt ?? ""))
      .map(view);
    return { upcoming, recent };
  }

  async snooze(userId: string, id: string, minutes?: number, now = new Date()): Promise<Reminder> {
    const reminder = await this.owned(userId, id);
    const scheduledAt = outOfQuietHours(new Date(now.getTime() + clampSnooze(minutes) * 60_000)).toISOString();
    await this.repository.update(id, { status: "pending", scheduledAt, sentAt: null, channels: [] });
    return { ...reminder, status: "pending", scheduledAt, sentAt: null, channels: [] };
  }

  async stop(userId: string, id: string): Promise<void> {
    await this.owned(userId, id);
    await this.repository.delete([id]);
  }

  /** Removes a task from the calendar together with its reminders. */
  async removeTask(userId: string, taskId: string): Promise<void> {
    await this.tasks.remove(userId, taskId);
    const reminders = await this.repository.listByUser(userId);
    await this.repository.delete(reminders.filter((item) => item.taskId === taskId).map((item) => item.id));
  }

  deleteAll(userId: string): Promise<void> {
    return this.repository.deleteAll(userId);
  }

  /** Builds the message for a due reminder, or null when it should not be sent any more. */
  async messageFor(reminder: Reminder): Promise<{ message: string; send: boolean }> {
    const tasks = await this.tasks.list(reminder.userId);
    const context = contextFor(reminder, tasks);
    const task = reminder.taskId ? tasks.find((item) => item.id === reminder.taskId) : undefined;
    const progress = task ? { done: task.steps.filter((step) => step.status === "done").length, total: task.steps.length } : null;
    return { message: reminderMessage(reminder, context), send: shouldSend(reminder.kind, progress) };
  }

  private async owned(userId: string, id: string): Promise<Reminder> {
    const reminder = await this.repository.get(id);
    if (!reminder || reminder.userId !== userId) throw new NotFoundException("Reminder not found");
    return reminder;
  }
}

function contextFor(reminder: Reminder, tasks: readonly Task[]): ReminderContext {
  const task = reminder.taskId ? tasks.find((item) => item.id === reminder.taskId) : undefined;
  if (task) {
    const step = task.steps.find((item) => item.status === "todo");
    return { taskTitle: task.title, deadline: task.deadline, step: step ? { title: step.title, minutes: step.minutes } : null };
  }
  // Not tied to a task: point at the most urgent next step, if there is one.
  const sorted = [...tasks].sort(
    (a, b) => (a.deadline ? Date.parse(a.deadline) : Infinity) - (b.deadline ? Date.parse(b.deadline) : Infinity),
  );
  for (const candidate of sorted) {
    const step = candidate.steps.find((item) => item.status === "todo");
    if (step) return { taskTitle: null, deadline: null, step: { title: step.title, minutes: step.minutes } };
  }
  return { taskTitle: null, deadline: null, step: null };
}
