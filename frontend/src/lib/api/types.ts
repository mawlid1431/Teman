// API contract. Mirrors backend/src/modules/tasks/task.types.ts and agent/agent.types.ts.
// TODO(decision): generate from an OpenAPI document once the backend exposes Swagger.

export type StepStatus = "todo" | "done";

export type Step = {
  id: string;
  taskId: string;
  order: number;
  title: string;
  minutes: number;
  status: StepStatus;
  doneAt: string | null;
};

export type Task = {
  id: string;
  title: string;
  deadline: string | null;
  createdAt: string;
  steps: Step[];
};

export type TodayStep = Step & { taskTitle: string; deadline: string | null };

export type TodayView = {
  nextSteps: TodayStep[];
  doneToday: number;
  tasks: Task[];
};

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
  /** The reply with voice cues ("[happy] ...") for the natural voice. Absent when it has none. */
  spoken?: string;
  language: ReplyLanguage;
  actions: AgentAction[];
  safety: "ok" | "escalated";
  source: "openrouter" | "fallback";
};

// Mirrors backend/src/modules/reminders/reminder.types.ts and reminders.controller.ts.
export type ReminderKind = "plan" | "checkin" | "custom";
export type ReminderChannel = "in_app" | "push" | "telegram";

export type Reminder = {
  id: string;
  taskId: string | null;
  kind: ReminderKind;
  locale: "en" | "ms";
  note: string | null;
  scheduledAt: string;
  status: "pending" | "sent";
  sentAt: string | null;
  channels: ReminderChannel[];
  message: string;
  taskTitle: string | null;
};

export type RemindersView = { upcoming: Reminder[]; recent: Reminder[] };

// GET /calendar: all of this user's tasks and their pending reminders.
export type CalendarView = { tasks: Task[]; reminders: Reminder[] };

export type NotificationSettings = {
  push: { available: boolean; publicKey: string | null; subscribed: number };
  telegram: { available: boolean; linked: boolean; botUsername: string | null };
  quietHours: { start: number; end: number };
};

export type PushSubscriptionJson = { endpoint: string; keys: { p256dh: string; auth: string } };

export type ApiError = { code: string; message: string; retryable: boolean };

// Profile (PRD F2 onboarding, F11 energy, F14 comeback). Mirrors backend profile.types.ts.
export const STRUGGLES = ["starting", "time", "focus", "remembering", "overwhelm", "phone"] as const;
export const ENERGY_TIMES = ["morning", "afternoon", "evening", "night"] as const;
export const LIFE_AREAS = ["study", "work", "home", "mixed"] as const;
export const TONES = ["gentle", "direct", "cheerful"] as const;
export const PROFILE_LANGUAGES = ["ms", "en", "mixed"] as const;

export type Struggle = (typeof STRUGGLES)[number];
export type EnergyTime = (typeof ENERGY_TIMES)[number];
export type LifeArea = (typeof LIFE_AREAS)[number];
export type Tone = (typeof TONES)[number];
export type ProfileLanguage = (typeof PROFILE_LANGUAGES)[number];

export type OnboardingAnswers = {
  name?: string;
  language: ProfileLanguage;
  struggles: Struggle[];
  bestEnergyTime?: EnergyTime;
  lifeArea?: LifeArea;
  tone: Tone;
};

export type Profile = {
  userId: string;
  name: string | null;
  language: ProfileLanguage;
  struggles: Struggle[];
  bestEnergyTime: EnergyTime | null;
  lifeArea: LifeArea | null;
  tone: Tone;
  onboardedAt: string | null;
  lastActiveAt: string | null;
};

export type ProfileView = {
  profile: Profile | null;
  energyToday: number | null;
  welcomeBack: { daysAway: number } | null;
};

