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
  userId: string;
  title: string;
  deadline: string | null;
  createdAt: string;
  steps: Step[];
};

export type StepDraft = { title: string; minutes: number };

export type TaskDraft = { title: string; deadline?: string | null; steps: StepDraft[] };

export type TodayStep = Step & { taskTitle: string; deadline: string | null };

export type TodayView = {
  nextSteps: TodayStep[];
  doneToday: number;
  tasks: Task[];
};
