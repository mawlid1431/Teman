export type Locale = "en" | "ms";
export type ReplyLanguage = "en" | "ms" | "mixed";

export type AgentAction =
  | { type: "task.created"; taskId: string; title: string; stepCount: number }
  | { type: "task.rescheduled"; taskId: string; title: string; deadline: string | null }
  | { type: "task.completed"; taskId: string; title: string }
  | { type: "step.completed"; stepId: string }
  | { type: "focus.start"; minutes: number; stepId: string | null }
  | { type: "camera.off" }
  | { type: "reminder.scheduled"; reminderId: string; at: string }
  | { type: "checkin.logged"; energy: number };

export type AgentReply = {
  reply: string;
  /** The same reply with voice cues ("[happy] ...") for the speech voice. Absent when it has none. */
  spoken?: string;
  language: ReplyLanguage;
  actions: AgentAction[];
  safety: "ok" | "escalated";
  source: "openrouter" | "fallback";
};
