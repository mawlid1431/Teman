export type ReminderLocale = "en" | "ms";

// Escalation ladder (SYSTEM_DESIGN.md 8), hackathon cut: the day's step, a check-in before the
// deadline, and reminders the user asks for. Calls and SMS are out of scope.
export type ReminderKind = "plan" | "checkin" | "custom";
export type ReminderStatus = "pending" | "sent";
export type ReminderChannel = "in_app" | "push" | "telegram";

export type Reminder = {
  id: string;
  userId: string;
  taskId: string | null;
  kind: ReminderKind;
  locale: ReminderLocale;
  note: string | null;
  scheduledAt: string;
  status: ReminderStatus;
  sentAt: string | null;
  channels: ReminderChannel[];
};

export type ReminderDraft = {
  taskId: string | null;
  kind: ReminderKind;
  locale: ReminderLocale;
  note: string | null;
  scheduledAt: string;
};

export type ReminderPatch = Partial<Pick<Reminder, "status" | "scheduledAt" | "sentAt" | "channels">>;

export type PushSubscriptionRecord = { endpoint: string; p256dh: string; auth: string };

export type ChannelSettings = { telegramChatId: string | null; push: PushSubscriptionRecord[] };

/** A reminder as the app shows it: the stored row plus the message in the user's language. */
export type ReminderView = Reminder & { message: string; taskTitle: string | null };

export type RemindersView = { upcoming: ReminderView[]; recent: ReminderView[] };
