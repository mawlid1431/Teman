import { getDeviceId } from "@/lib/device";
import type { SessionToken } from "@fishaudio/agent-client";
import { env } from "@/lib/env";
import type { Locale } from "@/lib/i18n";
import type {
  OnboardingAnswers,
  Profile,
  ProfileView,
  AgentReply,
  CalendarView,
  ApiError,
  NotificationSettings,
  PushSubscriptionJson,
  RemindersView,
  Step,
  StepStatus,
  Task,
  TodayView,
} from "./types";


export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiError | null,
  ) {
    super(body?.message ?? `Request failed (${status})`);
  }

  get retryable(): boolean {
    return this.status === 0 || this.status >= 500 || (this.body?.retryable ?? false);
  }
}

// One place for every backend call. There is no sign-in: each browser is its own private user,
// identified by a random id kept on this device (lib/device.ts).
export function createApiClient() {
  async function send(path: string, init: RequestInit): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("Content-Type", "application/json");
    const device = getDeviceId();
    if (device) headers.set("X-Teman-Device", device);

    let response: Response;
    try {
      response = await fetch(`${env.apiUrl}${path}`, { ...init, headers });
    } catch {
      throw new ApiRequestError(0, null);
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as ApiError | null;
      throw new ApiRequestError(response.status, body);
    }
    return response;
  }

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await send(path, init);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  return {
    today: () => request<TodayView>("/today"),
    /** TEMAN's reply as natural speech (mp3), in the chosen voice. */
    speak: async (text: string, voice: string, signal?: AbortSignal) =>
      (await send("/voice/speak", { method: "POST", body: JSON.stringify({ text, voice }), signal })).blob(),
    calendar: () => request<CalendarView>("/calendar"),
    /** A one-time token to start a live call with the Fish Audio agent, and the agent's name. */
    callSession: (locale: string, voice: string) =>
      request<{ token: SessionToken; agentName: string }>("/agent/call/session", { method: "POST", body: JSON.stringify({ locale, voice }) }),
    /** Name, language and calendar summary for a call started with the public agent id. */
    callContext: (locale: string) => request<Record<string, string>>(`/agent/call/context?locale=${locale}`),
    /** Runs a tool the call agent asked for (save a task, a reminder, ...). */
    callTool: (name: string, args: Record<string, unknown>, locale: string) =>
      request<Record<string, unknown>>("/agent/call/tool", { method: "POST", body: JSON.stringify({ name, args, locale }) }),
    deleteTask: (taskId: string) => request<void>(`/calendar/tasks/${taskId}`, { method: "DELETE" }),
    sendMessage: (text: string, locale: Locale, channel: "voice" | "call" = "voice") =>
      request<AgentReply>("/agent/message", { method: "POST", body: JSON.stringify({ text, locale, channel }) }),
    /** Warm opener for the free companion call. */
    callOpen: (locale: Locale) =>
      request<AgentReply>("/agent/call/open", { method: "POST", body: JSON.stringify({ locale }) }),
    /** Keep short Fish-call captions in session memory for the next text turn. */
    callMemory: (turns: readonly { role: "user" | "assistant"; content: string }[]) =>
      request<{ ok: true }>("/agent/call/memory", { method: "POST", body: JSON.stringify({ turns }) }),
    setStepStatus: (stepId: string, status: StepStatus) =>
      request<Step>(`/steps/${stepId}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    exportData: () => request<{ tasks: Task[]; exportedAt: string }>("/me/export"),
    reminders: () => request<RemindersView>("/reminders"),
    createReminder: (input: { minutesFromNow?: number; at?: string; note?: string; locale: Locale }) =>
      request<{ movedForQuietHours: boolean }>("/reminders", { method: "POST", body: JSON.stringify(input) }),
    snoozeReminder: (id: string, minutes?: number) =>
      request<void>(`/reminders/${id}/snooze`, { method: "POST", body: JSON.stringify({ minutes }) }),
    stopReminder: (id: string) => request<void>(`/reminders/${id}`, { method: "DELETE" }),
    notificationSettings: () => request<NotificationSettings>("/notifications"),
    subscribePush: (subscription: PushSubscriptionJson) =>
      request<void>("/notifications/push", { method: "POST", body: JSON.stringify(subscription) }),
    unsubscribePush: (endpoint?: string) =>
      request<void>("/notifications/push/remove", { method: "POST", body: JSON.stringify({ endpoint }) }),
    linkTelegram: () => request<{ url: string | null }>("/notifications/telegram/link", { method: "POST" }),
    unlinkTelegram: () => request<void>("/notifications/telegram", { method: "DELETE" }),
    deleteAll: () => request<void>("/me", { method: "DELETE" }),
    profile: () => request<ProfileView>("/profile"),
    saveProfile: (answers: OnboardingAnswers) => request<Profile>("/profile", { method: "PUT", body: JSON.stringify(answers) }),
    checkIn: (energy: number) => request<{ energy: number }>("/checkins", { method: "POST", body: JSON.stringify({ energy }) }),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
