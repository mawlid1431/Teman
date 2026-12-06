import { describe, expect, test } from "bun:test";
import { MemoryTaskRepository } from "./task.store";
import { TasksService } from "./tasks.service";

const steps = [
  { title: "Open the file", minutes: 5 },
  { title: "Write the intro", minutes: 10 },
];
const now = new Date("2026-12-06T10:00:00+08:00");
const due = "2026-12-10T23:59:00+08:00";

describe("TasksService.create", () => {
  test("the same task said twice is saved once", async () => {
    const service = new TasksService(new MemoryTaskRepository());
    const first = await service.create("device:a", { title: "Hantar assignment", deadline: due, steps }, now);
    const again = await service.create("device:a", { title: "  hantar   ASSIGNMENT ", deadline: due, steps }, now);
    expect(first.created).toBe(true);
    expect(again.created).toBe(false);
    expect(again.task.id).toBe(first.task.id);
    expect(await service.list("device:a")).toHaveLength(1);
  });

  test("a different due date is a different task", async () => {
    const service = new TasksService(new MemoryTaskRepository());
    await service.create("device:a", { title: "Hantar assignment", deadline: due, steps }, now);
    const other = await service.create("device:a", { title: "Hantar assignment", deadline: "2026-12-12T23:59:00+08:00", steps }, now);
    expect(other.created).toBe(true);
  });

  test("each user only sees their own tasks", async () => {
    const service = new TasksService(new MemoryTaskRepository());
    const { task } = await service.create("device:a", { title: "Bayar bil", steps }, now);
    await service.create("device:b", { title: "Bayar bil", steps }, now);
    expect(await service.list("device:a")).toHaveLength(1);
    expect(await service.list("device:b")).toHaveLength(1);
    await expect(service.remove("device:b", task.id)).rejects.toThrow();
    expect(await service.list("device:a")).toHaveLength(1);
  });
});

describe("TasksService list / reschedule / complete", () => {
  test("listByScope today includes undated and same-day tasks", async () => {
    const service = new TasksService(new MemoryTaskRepository());
    await service.create("device:a", { title: "Undated", steps }, now);
    await service.create("device:a", { title: "Due today", deadline: "2026-12-06T23:59:00+08:00", steps }, now);
    await service.create("device:a", { title: "Due tomorrow", deadline: "2026-12-07T23:59:00+08:00", steps }, now);
    const today = await service.listByScope("device:a", "today", now);
    const tomorrow = await service.listByScope("device:a", "tomorrow", now);
    expect(today.map((task) => task.title).sort()).toEqual(["Due today", "Undated"]);
    expect(tomorrow.map((task) => task.title)).toEqual(["Due tomorrow"]);
  });

  test("reschedule moves the deadline and completeTask closes every step", async () => {
    const service = new TasksService(new MemoryTaskRepository());
    const { task } = await service.create("device:a", { title: "Assignment database", deadline: due, steps }, now);
    const moved = await service.reschedule("device:a", task.id, "2026-12-12T17:00:00+08:00", now);
    expect(moved.deadline).toContain("2026-12-12");
    const found = await service.findOpen("device:a", { title: "assignment" });
    expect(found?.id).toBe(task.id);
    const done = await service.completeTask("device:a", task.id, now);
    expect(done.steps.every((step) => step.status === "done")).toBe(true);
    expect(await service.findOpen("device:a", { title: "assignment" })).toBeUndefined();
  });
});
