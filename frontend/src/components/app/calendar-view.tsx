"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, Check, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useApi } from "@/lib/api/use-api";
import { temanContent } from "@/content/teman";
import type { CalendarView as CalendarData, Reminder, Task } from "@/lib/api/types";
import {
  dayKey,
  dayLabel,
  groupByDay,
  monthGrid,
  monthLabel,
  monthOf,
  shiftMonth,
  weekdayLabels,
  type MonthRef,
} from "@/lib/calendar";
import { formatClock } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/shared/button";

// Everything TEMAN saved lives here: tasks on their due day, reminders at their time.
// Tap a day to see it; tick steps off; delete what is no longer needed.
export function CalendarView({ locale }: { locale: Locale }) {
  const copy = temanContent[locale].calendar;
  const api = useApi();
  const today = dayKey(new Date());

  const [data, setData] = useState<CalendarData | null>(null);
  const [failed, setFailed] = useState(false);
  const [month, setMonth] = useState<MonthRef>(() => monthOf(today));
  const [selected, setSelected] = useState(today);

  const load = useCallback(async () => {
    try {
      setData(await api.calendar());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [api]);

  useEffect(() => {
    let cancelled = false;
    api
      .calendar()
      .then((view) => {
        if (!cancelled) setData(view);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [api]);

  // Reload when the tab is focused again so edits from a call/home stay live here too.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [load]);

  const grouped = useMemo(() => (data ? groupByDay(data) : null), [data]);
  const day = grouped?.byDay.get(selected);
  const weeks = monthGrid(month);

  const toggleStep = async (stepId: string, done: boolean) => {
    try {
      await api.setStepStatus(stepId, done ? "todo" : "done");
      await load();
    } catch {
      setFailed(true);
    }
  };

  const deleteTask = async (task: Task) => {
    if (!window.confirm(copy.deleteTaskConfirm(task.title))) return;
    try {
      await api.deleteTask(task.id);
      await load();
    } catch {
      setFailed(true);
    }
  };

  const deleteReminder = async (reminder: Reminder) => {
    try {
      await api.stopReminder(reminder.id);
      await load();
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="flex w-full max-w-xl min-w-0 flex-col gap-4 sm:gap-6 xl:max-w-2xl">
      <section className="card rounded-frame p-3 sm:p-4 md:p-5">
        <div className="flex items-center justify-between gap-2">
          <Button size="icon" onClick={() => setMonth((current) => shiftMonth(current, -1))} aria-label={copy.previous}>
            <ChevronLeft aria-hidden />
          </Button>
          <h2 className="min-w-0 truncate text-lg font-semibold capitalize text-navy sm:text-xl">{monthLabel(month, locale)}</h2>
          <Button size="icon" onClick={() => setMonth((current) => shiftMonth(current, 1))} aria-label={copy.next}>
            <ChevronRight aria-hidden />
          </Button>
        </div>

        <div className="mt-4 w-full overflow-x-auto">
        <table className="w-full min-w-[17.5rem] table-fixed border-separate border-spacing-1 text-center">
          <thead>
            <tr>
              {weekdayLabels(locale).map((label) => (
                <th key={label} scope="col" className="pb-1 text-xs font-medium text-slate/70 sm:text-sm">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, index) => (
              <tr key={index}>
                {week.map((key, column) =>
                  key ? (
                    <td key={key}>
                      <button
                        type="button"
                        onClick={() => setSelected(key)}
                        aria-pressed={key === selected}
                        aria-label={dayLabel(key, locale)}
                        className={cn(
                          "relative flex aspect-square w-full min-h-9 flex-col items-center justify-center rounded-xl text-base transition-colors sm:min-h-11 sm:text-lg",
                          key === selected ? "bg-navy text-white" : key === today ? "bg-mint" : "hover:bg-surface",
                        )}
                      >
                        {Number(key.slice(8))}
                        {grouped?.byDay.has(key) && (
                          <span
                            aria-hidden
                            className={cn("absolute bottom-1.5 size-1.5 rounded-full", key === selected ? "bg-white" : "bg-coral")}
                          />
                        )}
                      </button>
                    </td>
                  ) : (
                    <td key={`empty-${column}`} />
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
        </div>

        {selected !== today && (
          <Button
            size="sm"
            onClick={() => {
              setSelected(today);
              setMonth(monthOf(today));
            }}
            className="mt-3"
          >
            {copy.today}
          </Button>
        )}
      </section>

      <section aria-live="polite" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold capitalize text-navy">{dayLabel(selected, locale)}</h2>
        {failed && <p className="text-lg text-danger">{copy.offline}</p>}
        {!data && !failed && <p className="text-lg text-slate">{copy.loading}</p>}
        {data && !day && <p className="text-lg text-slate">{copy.emptyDay}</p>}
        {day?.reminders.map((reminder) => (
          <ReminderCard key={reminder.id} reminder={reminder} locale={locale} onDelete={() => void deleteReminder(reminder)} />
        ))}
        {day?.tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            locale={locale}
            onToggle={(stepId, done) => void toggleStep(stepId, done)}
            onDelete={() => void deleteTask(task)}
          />
        ))}
      </section>

      {grouped && grouped.undated.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold text-navy">{copy.noDate}</h2>
          {grouped.undated.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              locale={locale}
              onToggle={(stepId, done) => void toggleStep(stepId, done)}
              onDelete={() => void deleteTask(task)}
            />
          ))}
        </section>
      )}

      <p className="text-center text-base text-slate">{copy.addHint}</p>
    </div>
  );
}

function ReminderCard({ reminder, locale, onDelete }: { reminder: Reminder; locale: Locale; onDelete: () => void }) {
  const copy = temanContent[locale].calendar;
  return (
    <article className="card flex items-start gap-4 rounded-frame p-4">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-tile-orange text-white">
        <Bell size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-base text-slate">
          {copy.reminder} · {formatClock(reminder.scheduledAt, locale)}
        </p>
        <p className="text-lg">{reminder.note ?? reminder.message}</p>
      </div>
      <Button size="icon" onClick={onDelete} aria-label={copy.deleteReminder}>
        <Trash2 aria-hidden size={20} />
      </Button>
    </article>
  );
}

type TaskCardProps = {
  task: Task;
  locale: Locale;
  onToggle: (stepId: string, done: boolean) => void;
  onDelete: () => void;
};

function TaskCard({ task, locale, onToggle, onDelete }: TaskCardProps) {
  const copy = temanContent[locale].calendar;
  const done = task.steps.filter((step) => step.status === "done").length;
  return (
    <article className="card rounded-frame p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold">{task.title}</h3>
          <p className="text-base text-slate">
            {task.deadline && `${copy.due} ${formatClock(task.deadline, locale)} · `}
            {copy.steps(done, task.steps.length)}
          </p>
        </div>
        <Button size="sm" onClick={onDelete} className="shrink-0">
          <Trash2 aria-hidden size={18} />
          {copy.deleteTask}
        </Button>
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {task.steps.map((step) => {
          const isDone = step.status === "done";
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onToggle(step.id, isDone)}
                aria-pressed={isDone}
                aria-label={`${step.title}: ${isDone ? copy.markTodo : copy.markDone}`}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface"
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-lg border-2",
                    isDone ? "border-teal bg-teal text-white" : "border-navy/30",
                  )}
                >
                  {isDone && <Check size={16} strokeWidth={3} />}
                </span>
                <span className={cn("text-lg", isDone && "text-slate/70 line-through")}>{step.title}</span>
                <span className="ml-auto shrink-0 text-base text-slate/70">{step.minutes} min</span>
              </button>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
