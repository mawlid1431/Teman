import { Injectable, Logger } from "@nestjs/common";
import { formatWhen } from "../reminders/reminder-rules";
import { ProfileService } from "../profile/profile.service";
import { RemindersService } from "../reminders/reminders.service";
import { clampFocusMinutes } from "../tasks/task-rules";
import { TasksService } from "../tasks/tasks.service";
import type { StepDraft } from "../tasks/task.types";
import type { AgentAction, AgentReply, Locale, ReplyLanguage } from "./agent.types";
import { mytDateGuide, mytNowLabel, parseDeadline } from "./deadline";
import {
  CAMERA_OFF_SIGNAL,
  COMPLETE_TASK_SIGNAL,
  DONE_SIGNAL,
  extractTitle,
  fallbackCopy,
  FOCUS_SIGNAL,
  isFeeling,
  LATER_SIGNAL,
  LIST_TODAY_SIGNAL,
  LIST_TOMORROW_SIGNAL,
  planSteps,
  RESCHEDULE_SIGNAL,
  TASK_SIGNAL,
} from "./fallback-planner";
import type { ChatMessage, ToolCall } from "../ai/chat.types";
import { ModelRouter } from "../ai/model-router";
import { detectLanguage } from "./language";
import { fallbackCallOpeners, FishAgentClient, greetingVariables } from "./fish-agent";
import { buildContext, buildSystemPrompt } from "./prompts/system-prompt";
import { checkInput, checkOutput } from "./safety.guard";
import { AGENT_TOOLS, CALL_TOOL_NAMES } from "./tools";

export type AgentChannel = "voice" | "call";

const MAX_TOOL_ROUNDS = 4;
/** User+assistant pairs kept in-process for this session (text and call share it). */
const HISTORY_TURNS = 10;
const REMINDER_PROMISE = /\b(remind|reminder|ingatkan|peringatan|ingatan)\b/i;
/** Pure feelings/consulting venting: no calendar writes except energy check-in. */
const FEELING_BLOCKED_TOOLS = new Set([
  "create_task",
  "reschedule_task",
  "complete_task",
  "complete_current_step",
  "schedule_reminder",
]);

const LANGUAGE_NAME: Record<ReplyLanguage, string> = {
  ms: "Bahasa Melayu",
  en: "English",
  mixed: "Malaysian rojak (BM and English mixed)",
};

@Injectable()
export class AgentService {
  private readonly logger = new Logger(AgentService.name);
  // Short-term context only, kept in memory for the session and never logged or persisted
  // (RULES.md 2.3: transcripts are stored only if the user turns history on).
  private readonly history = new Map<string, ChatMessage[]>();

  constructor(
    private readonly tasks: TasksService,
    private readonly router: ModelRouter,
    private readonly reminders: RemindersService,
    private readonly profiles: ProfileService,
    private readonly fish: FishAgentClient,
  ) {}

  async handle(userId: string, text: string, locale: Locale, channel: AgentChannel = "voice", now = new Date()): Promise<AgentReply> {
    const language = detectLanguage(text, locale);

    // 1–2. Safety guard first: a crisis stops coaching for this turn; never diagnose or advise on
    // medication, whatever the model would say.
    const safety = checkInput(text, language);
    if (safety.verdict === "crisis") {
      this.logger.warn("safety.escalated");
      return { reply: safety.reply, language, actions: [], safety: "escalated", source: "fallback" };
    }
    if (safety.verdict === "health") {
      return { reply: safety.reply, language, actions: [], safety: "ok", source: "fallback" };
    }
    // 3. Camera off is handled instantly, without waiting for the model (PRD F13: under 1 s).
    if (CAMERA_OFF_SIGNAL.test(text)) {
      return { reply: fallbackCopy.cameraOff[language], language, actions: [{ type: "camera.off" }], safety: "ok", source: "fallback" };
    }

    if (this.router.isConfigured()) {
      try {
        return await this.runModel(userId, text, locale, language, channel, now);
      } catch (error) {
        this.logger.warn(`ai.failed ${error instanceof Error ? error.message : "unknown"}`);
      }
    }
    return await this.runFallback(userId, text, locale, language, now);
  }

  /** Warm, varied opener for the free companion call (browser mic + free TTS). */
  async openCall(userId: string, locale: Locale, now = new Date()): Promise<AgentReply> {
    const language: ReplyLanguage = locale;
    const [userName, today] = await Promise.all([this.profiles.nameOf(userId), this.tasks.today(userId, now)]);
    const agentName = this.fish.agentName();
    const { time_of_day, opener_angle } = greetingVariables(now);

    if (this.router.isConfigured()) {
      try {
        const result = await this.router.complete(
          "tool-planning",
          [
            {
              role: "system",
              content: `${buildSystemPrompt(locale, `${mytNowLabel(now)}
- Dates: ${mytDateGuide(now)}`, today, "call")}${(await this.profiles.contextFor(userId, now))}${this.recentHistoryContext(userId)}

Open this call in ${LANGUAGE_NAME[locale]}. Introduce yourself as ${agentName}. Style: ${opener_angle}. It is ${time_of_day} in Malaysia.
At most three short sentences, about 40 words. Ask ONE question about how they are feeling. Do not say "I'm here to help". If recent conversation mentions something unfinished, you may nod to it once.`,
            },
            {
              role: "user",
              content: userName?.trim() ? `The caller's name is ${userName.trim()}. Open the call.` : "Open the call. You do not know their name yet.",
            },
          ],
          [],
        );
        const raw = result.content?.trim() ?? "";
        if (raw) {
          const { display, spoken } = checkOutput(raw, language);
          this.history.set(userId, [{ role: "assistant", content: display }]);
          return { reply: display, ...(spoken !== display && { spoken }), language, actions: [], safety: "ok", source: "openrouter" };
        }
      } catch (error) {
        this.logger.warn(`call.open.failed ${error instanceof Error ? error.message : "unknown"}`);
      }
    }

    const openers = fallbackCallOpeners(locale, agentName, userName, time_of_day);
    const raw = openers[Math.floor(Math.random() * openers.length)] ?? openers[0] ?? "";
    const { display, spoken } = checkOutput(raw, language);
    this.history.set(userId, [{ role: "assistant", content: display }]);
    return { reply: display, ...(spoken !== display && { spoken }), language, actions: [], safety: "ok", source: "fallback" };
  }

  /** What TEMAN knows about this user right now, for a Fish Audio call. */
  async callContext(userId: string, locale: Locale, now = new Date()): Promise<string> {
    return (
      buildContext(locale, `${mytNowLabel(now)}
- Dates: ${mytDateGuide(now)}`, await this.tasks.today(userId, now)) +
      (await this.profiles.contextFor(userId, now)) +
      this.recentHistoryContext(userId)
    );
  }

  /**
   * Runs one tool for a Fish Audio call: the browser relays the call agent's tool call here, so a
   * call saves to the calendar exactly like a typed message (same validation and no duplicates).
   */
  async runCallTool(userId: string, name: string, args: Record<string, unknown>, locale: Locale, now = new Date()): Promise<Record<string, unknown>> {
    if (!(CALL_TOOL_NAMES as readonly string[]).includes(name)) return { ok: false, reason: "unknown tool" };
    const call: ToolCall = { id: "call", type: "function", function: { name, arguments: JSON.stringify(args) } };
    const output = await this.executeTool(userId, call, locale, now, []);
    this.noteCallTool(userId, name, output);
    return output;
  }

  clearHistory(userId: string): void {
    this.history.delete(userId);
  }

  /** Short recent turns for Fish / system context (session only, never persisted). */
  private recentHistoryContext(userId: string): string {
    const past = this.history.get(userId) ?? [];
    if (past.length === 0) return "";
    const lines = past
      .slice(-HISTORY_TURNS * 2)
      .map((message) => {
        const who = message.role === "user" ? "User" : message.role === "assistant" ? "TEMAN" : null;
        if (!who || typeof message.content !== "string" || !message.content.trim()) return null;
        return `- ${who}: ${message.content.replace(/\s+/g, " ").trim().slice(0, 220)}`;
      })
      .filter(Boolean);
    if (lines.length === 0) return "";
    return `
- Recent conversation this session (use it; do not re-ask what is already here):
${lines.join("\n")}`;
  }

  /** Keep text chat and the next call aware of what a live call just saved. */
  private noteCallTool(userId: string, name: string, output: Record<string, unknown>): void {
    if (output.ok !== true) return;
    let note: string | null = null;
    if (name === "create_task" && typeof output.title === "string") {
      note = output.alreadyInCalendar
        ? `Noted during the call: "${output.title}" was already in the calendar.`
        : `Saved during the call: task "${output.title}".`;
    } else if (name === "reschedule_task" && typeof output.title === "string") {
      note = `During the call, moved "${output.title}" to ${typeof output.deadline === "string" ? output.deadline : "a new time"}.`;
    } else if (name === "complete_task" && typeof output.title === "string") {
      note = `During the call, marked "${output.title}" as done.`;
    } else if (name === "schedule_reminder" && typeof output.at === "string") {
      note = `During the call, set a reminder for ${output.at}.`;
    } else if (name === "complete_current_step") {
      note = typeof output.next === "string" && output.next
        ? `During the call, finished a step. Next: ${output.next}.`
        : "During the call, finished the current step.";
    }
    if (!note) return;
    const past = this.history.get(userId) ?? [];
    const next: ChatMessage[] = [...past, { role: "assistant", content: note }];
    this.history.set(userId, next.slice(-HISTORY_TURNS * 2));
  }

  private async runModel(
    userId: string,
    text: string,
    locale: Locale,
    language: ReplyLanguage,
    channel: AgentChannel,
    now: Date,
  ): Promise<AgentReply> {
    const past = this.history.get(userId) ?? [];
    const messages: ChatMessage[] = [
      {
        role: "system",
        content:
          buildSystemPrompt(
            locale,
            `${mytNowLabel(now)}
- Dates: ${mytDateGuide(now)}`,
            await this.tasks.today(userId, now),
            channel,
          ) + (await this.profiles.contextFor(userId, now)),
      },
      // past already carries recent turns; keep them so text and free-call share continuity.
      ...past,
      // Right before the message, where models follow it best (they drift to BM otherwise).
      {
        role: "system",
        content: `The next message is in ${LANGUAGE_NAME[language]}. Reply entirely in ${LANGUAGE_NAME[language]} — including consulting, feelings, career or planning talk. Write task, step and reminder titles in that language too. Do not answer in Bahasa Melayu if this turn is English. Never write placeholders like {user} or {name}.${
          isFeeling(text)
            ? " This turn is feelings/venting only: do not create, reschedule, complete or remind about tasks. You may log_checkin if they named their energy."
            : ""
        }`,
      },
      { role: "user", content: text },
    ];
    const actions: AgentAction[] = [];
    let reply = "";
    const toolsForTurn = isFeeling(text)
      ? AGENT_TOOLS.filter((tool) => !FEELING_BLOCKED_TOOLS.has(tool.function.name))
      : AGENT_TOOLS;

    let checkedPromise = false;
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
      // Last round: tools off, so the model has to say something after what it saved.
      const result = await this.router.complete("tool-planning", messages, round === MAX_TOOL_ROUNDS ? [] : toolsForTurn);
      if (result.toolCalls.length === 0) {
        reply = result.content ?? "";
        // Free models sometimes say "I'll remind you at 9" without saving it. Catch that once,
        // before the user hears a promise the calendar doesn't keep.
        const promisedReminder = REMINDER_PROMISE.test(reply) && !actions.some((action) => action.type === "reminder.scheduled");
        if (promisedReminder && !checkedPromise && round < MAX_TOOL_ROUNDS - 1) {
          checkedPromise = true;
          messages.push(
            { role: "assistant", content: reply },
            {
              role: "system",
              content:
                "Check: no reminder was saved this turn. If your reply tells the user a reminder is set, call schedule_reminder now, then reply again. If you were only asking or offering, repeat your reply unchanged.",
            },
          );
          continue;
        }
        break;
      }
      messages.push({ role: "assistant", content: result.content, tool_calls: result.toolCalls });
      for (const call of result.toolCalls) {
        const output = await this.executeTool(userId, call, locale, now, actions);
        messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(output) });
      }
    }

    if (!reply.trim()) reply = fallbackCopy.prompt[language];
    // Voice cues ("[happy]") go to the speech voice only; the screen and history get clean text.
    const { display, spoken } = checkOutput(reply, language);
    reply = display;

    const turn: ChatMessage[] = [
      { role: "user", content: text },
      { role: "assistant", content: reply },
    ];
    this.history.set(userId, [...past, ...turn].slice(-HISTORY_TURNS * 2));
    return { reply, ...(spoken !== reply && { spoken }), language, actions, safety: "ok", source: "openrouter" };
  }

  // Every tool call is validated server-side by TasksService / task-rules (RULES.md 3.3).
  private async executeTool(
    userId: string,
    call: ToolCall,
    locale: Locale,
    now: Date,
    actions: AgentAction[],
  ): Promise<Record<string, unknown>> {
    const args = parseArgs(call.function.arguments);
    switch (call.function.name) {
      case "create_task": {
        const steps = Array.isArray(args.steps) ? args.steps.filter(isStepDraft) : [];
        const title = typeof args.title === "string" ? args.title : "New task";
        const deadline = typeof args.deadline === "string" ? args.deadline : null;
        const { task, created } = await this.tasks.create(userId, { title, deadline, steps }, now);
        if (!created) return { ok: true, alreadyInCalendar: true, taskId: task.id, title: task.title };
        actions.push({ type: "task.created", taskId: task.id, title: task.title, stepCount: task.steps.length });
        // Automatic reminders before the deadline (SYSTEM_DESIGN.md 8).
        const reminders = await this.reminders.scheduleForTask(userId, task, locale, now);
        return {
          ok: true,
          taskId: task.id,
          title: task.title,
          steps: task.steps.map((step) => ({ title: step.title, minutes: step.minutes })),
          // Malaysia-time labels, so the model never reads UTC as local time.
          remindersScheduled: reminders.map((item) => formatWhen(item.scheduledAt, locale)),
        };
      }
      case "complete_current_step": {
        const step = await this.tasks.currentStep(userId);
        if (!step) return { ok: false, reason: "no step in progress" };
        await this.tasks.setStepStatus(userId, step.id, "done");
        actions.push({ type: "step.completed", stepId: step.id });
        return { ok: true, next: (await this.tasks.currentStep(userId))?.title ?? null };
      }
      case "list_tasks": {
        const scopes = ["today", "tomorrow", "upcoming", "all"] as const;
        const scopeRaw = typeof args.scope === "string" ? args.scope : "today";
        const scope = scopes.includes(scopeRaw as (typeof scopes)[number]) ? (scopeRaw as (typeof scopes)[number]) : "today";
        const tasks = await this.tasks.listByScope(userId, scope, now);
        return {
          ok: true,
          scope,
          count: tasks.length,
          tasks: tasks.map((task) => ({
            taskId: task.id,
            title: task.title,
            deadline: task.deadline,
            openSteps: task.steps.filter((step) => step.status === "todo").length,
            nextStep: task.steps.find((step) => step.status === "todo")?.title ?? null,
          })),
        };
      }
      case "reschedule_task": {
        const found = await this.tasks.findOpen(userId, {
          taskId: typeof args.taskId === "string" ? args.taskId : null,
          title: typeof args.title === "string" ? args.title : null,
        });
        if (!found) return { ok: false, reason: "no matching open task" };
        const deadline = typeof args.deadline === "string" ? args.deadline : null;
        if (!deadline) return { ok: false, reason: "deadline required" };
        try {
          const task = await this.tasks.reschedule(userId, found.id, deadline, now);
          const reminders = await this.reminders.rescheduleForTask(userId, task, locale, now);
          actions.push({ type: "task.rescheduled", taskId: task.id, title: task.title, deadline: task.deadline });
          return {
            ok: true,
            taskId: task.id,
            title: task.title,
            deadline: task.deadline,
            remindersScheduled: reminders.map((item) => formatWhen(item.scheduledAt, locale)),
          };
        } catch {
          return { ok: false, reason: "deadline must be in the future" };
        }
      }
      case "complete_task": {
        const found = await this.tasks.findOpen(userId, {
          taskId: typeof args.taskId === "string" ? args.taskId : null,
          title: typeof args.title === "string" ? args.title : null,
        });
        if (!found) return { ok: false, reason: "no matching open task" };
        const task = await this.tasks.completeTask(userId, found.id, now);
        actions.push({ type: "task.completed", taskId: task.id, title: task.title });
        return { ok: true, taskId: task.id, title: task.title };
      }
      case "start_focus_session": {
        const minutes = clampFocusMinutes(typeof args.minutes === "number" ? args.minutes : undefined);
        const step = await this.tasks.currentStep(userId);
        actions.push({ type: "focus.start", minutes, stepId: step?.id ?? null });
        return { ok: true, minutes, step: step?.title ?? null };
      }
      case "schedule_reminder": {
        const at = typeof args.time === "string" ? new Date(args.time) : null;
        if (!at || Number.isNaN(at.getTime())) return { ok: false, reason: "invalid time" };
        try {
          const note = typeof args.note === "string" ? args.note : null;
          const { reminder, movedForQuietHours } = await this.reminders.scheduleCustom(userId, { at, note, locale }, now);
          actions.push({ type: "reminder.scheduled", reminderId: reminder.id, at: reminder.scheduledAt });
          return { ok: true, at: formatWhen(reminder.scheduledAt, locale), movedForQuietHours };
        } catch {
          return { ok: false, reason: "time must be between 1 minute and 30 days from now" };
        }
      }
      case "log_checkin": {
        const energy = typeof args.energy === "number" ? args.energy : Number(args.energy);
        if (!Number.isFinite(energy)) return { ok: false, reason: "energy must be 1-5" };
        const checkIn = await this.profiles.checkIn(userId, energy, now);
        actions.push({ type: "checkin.logged", energy: checkIn.energy });
        return { ok: true, energy: checkIn.energy };
      }
      case "set_camera": {
        if (args.on === false) actions.push({ type: "camera.off" });
        // Turning the camera on is a stretch feature and stays off for now (FEATURE_CAMERA).
        return { ok: args.on === false, camera: "off" };
      }
      default:
        return { ok: false, reason: "unknown tool" };
    }
  }

  /** Session-only notes from a Fish call so the next text/free-call turn still remembers. */
  rememberCall(userId: string, turns: readonly { role: "user" | "assistant"; content: string }[]): void {
    if (turns.length === 0) return;
    const past = this.history.get(userId) ?? [];
    const added: ChatMessage[] = turns
      .filter((turn) => turn.content.trim())
      .slice(-HISTORY_TURNS * 2)
      .map((turn) => ({ role: turn.role, content: turn.content.trim().slice(0, 500) }));
    this.history.set(userId, [...past, ...added].slice(-HISTORY_TURNS * 2));
  }

  private async runFallback(
    userId: string,
    text: string,
    locale: Locale,
    language: ReplyLanguage,
    now: Date,
  ): Promise<AgentReply> {
    const current = await this.tasks.currentStep(userId);
    const reply = (value: string, actions: AgentAction[] = []): AgentReply => ({
      reply: value,
      language,
      actions,
      safety: "ok",
      source: "fallback",
    });

    if (LIST_TOMORROW_SIGNAL.test(text) || LIST_TODAY_SIGNAL.test(text)) {
      const scope = LIST_TOMORROW_SIGNAL.test(text) ? "tomorrow" : "today";
      const tasks = await this.tasks.listByScope(userId, scope, now);
      if (tasks.length === 0) return reply(fallbackCopy.listEmpty(scope)[language]);
      return reply(fallbackCopy.listTasks(scope, tasks.map((task) => task.title))[language]);
    }

    if (COMPLETE_TASK_SIGNAL.test(text)) {
      const found = await this.tasks.findOpen(userId, { taskId: null, title: extractTitle(text) });
      if (!found) {
        const only = await this.tasks.listByScope(userId, "today", now);
        if (only.length === 1 && only[0]) {
          const task = await this.tasks.completeTask(userId, only[0].id, now);
          return reply(fallbackCopy.taskCompleted(task.title)[language], [{ type: "task.completed", taskId: task.id, title: task.title }]);
        }
        return reply(fallbackCopy.needWhichTask[language]);
      }
      const task = await this.tasks.completeTask(userId, found.id, now);
      return reply(fallbackCopy.taskCompleted(task.title)[language], [{ type: "task.completed", taskId: task.id, title: task.title }]);
    }

    if (RESCHEDULE_SIGNAL.test(text)) {
      const deadline = parseDeadline(text, now);
      if (!deadline) return reply(fallbackCopy.askDeadline[language]);
      const open = await this.tasks.listByScope(userId, "all", now);
      const found =
        (await this.tasks.findOpen(userId, { taskId: null, title: extractTitle(text) })) ??
        (open.length === 1 ? open[0] : null);
      if (!found) return reply(fallbackCopy.needWhichTask[language]);
      try {
        const task = await this.tasks.reschedule(userId, found.id, deadline, now);
        await this.reminders.rescheduleForTask(userId, task, locale, now);
        const whenLabel = task.deadline ? formatWhen(task.deadline, locale) : deadline;
        return reply(fallbackCopy.taskRescheduled(task.title, whenLabel)[language], [
          { type: "task.rescheduled", taskId: task.id, title: task.title, deadline: task.deadline },
        ]);
      } catch {
        return reply(fallbackCopy.askDeadline[language]);
      }
    }

    if (current && DONE_SIGNAL.test(text)) {
      await this.tasks.setStepStatus(userId, current.id, "done");
      const next = await this.tasks.currentStep(userId);
      return reply(fallbackCopy.stepDone(next?.title ?? null)[language], [{ type: "step.completed", stepId: current.id }]);
    }
    if (current && LATER_SIGNAL.test(text)) return reply(fallbackCopy.later[language]);
    if (current && FOCUS_SIGNAL.test(text) && text.split(/\s+/).length <= 6) {
      const minutes = clampFocusMinutes(undefined);
      return reply(fallbackCopy.focusStart(minutes, current.title)[language], [{ type: "focus.start", minutes, stepId: current.id }]);
    }
    if (isFeeling(text)) return reply(fallbackCopy.feeling[language]);
    if (TASK_SIGNAL.test(text) || text.split(/\s+/).length > 4) {
      // Ask for a date before creating when none is clear — same habit as the live model.
      if (!parseDeadline(text, now) && !/\b(tak tahu|don't know|dont know|tiada tarikh|no date|no deadline)\b/i.test(text)) {
        return reply(fallbackCopy.askDeadline[language]);
      }
      const steps: StepDraft[] = planSteps(text, language);
      const { task } = await this.tasks.create(userId, { title: extractTitle(text), deadline: parseDeadline(text, now), steps }, now);
      await this.reminders.scheduleForTask(userId, task, locale, now);
      const first = task.steps[0];
      if (!first) return reply(fallbackCopy.prompt[language]);
      return reply(fallbackCopy.taskCreated(task.title, first, task.steps.length)[language], [
        { type: "task.created", taskId: task.id, title: task.title, stepCount: task.steps.length },
      ]);
    }
    return reply(fallbackCopy.prompt[language]);
  }
}

function parseArgs(raw: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(raw || "{}");
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    // Malformed tool arguments from the model are treated as empty; validation does the rest.
    return {};
  }
}

function isStepDraft(value: unknown): value is StepDraft {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.title === "string" && typeof candidate.minutes === "number";
}
