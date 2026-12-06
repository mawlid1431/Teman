import type { ToolDefinition } from "../ai/chat.types";

// Tool schemas the model may call (AI_AGENT_PERSONA.md 3). Execution and validation are server-side.
export const AGENT_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "create_task",
      description: "Create a task from what the user said, broken into 3-6 steps of 5-15 minutes each.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Short task title, max 120 characters, in the user's language" },
          deadline: {
            type: "string",
            description:
              "When it is due, ISO 8601 with +08:00, if the user gave a day. Use the exact time they said for the task " +
              "(\"esok pukul 10 pagi\" → tomorrow T10:00:00+08:00, \"5 petang\" → T17:00, \"8 malam\" → T20:00, \"10am\" → T10:00). " +
              "Only use T23:59 when no time is given. A reminder time (\"ingatkan pukul 9\") is not the deadline.",
          },
          steps: {
            type: "array",
            minItems: 2,
            maxItems: 8,
            items: {
              type: "object",
              properties: {
                title: { type: "string", description: "Concrete first action, starts with a verb" },
                minutes: { type: "integer", minimum: 5, maximum: 15 },
              },
              required: ["title", "minutes"],
            },
          },
        },
        required: ["title", "steps"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "complete_current_step",
      description: "Mark the user's current step as done when they say they finished it.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "list_tasks",
      description:
        "List the user's open tasks. Use when they ask what they have today/tomorrow/upcoming, what is urgent, or to check the calendar before answering.",
      parameters: {
        type: "object",
        properties: {
          scope: {
            type: "string",
            enum: ["today", "tomorrow", "upcoming", "all"],
            description: "today = due today or undated; tomorrow = due tomorrow; upcoming = after today; all = every open task",
          },
        },
        required: ["scope"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "reschedule_task",
      description:
        "Move a task's deadline when the user asks to change the day or time. Prefer title match from what they said; omit title only if there is clearly one open task.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Task title words to match, in the user's language" },
          taskId: { type: "string", description: "Exact task id when known from a prior tool result" },
          deadline: {
            type: "string",
            description:
              "New due time as ISO 8601 with +08:00. Use the exact time they said; T23:59 only when no time is given.",
          },
        },
        required: ["deadline"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "complete_task",
      description:
        "Mark a whole task finished (all remaining steps done) when the user says the assignment/task is done, completed, or finished — not just one step.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Task title words to match" },
          taskId: { type: "string", description: "Exact task id when known" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "schedule_reminder",
      description:
        "Schedule a reminder when the user asks to be reminded. Quiet hours (11 pm to 7 am) move it to 7 am.",
      parameters: {
        type: "object",
        properties: {
          time: { type: "string", description: "ISO 8601 time with +08:00 offset, between 1 minute and 30 days from now" },
          note: { type: "string", description: "What to remind about, short, in the user's language" },
        },
        required: ["time"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "log_checkin",
      description:
        "Save today's energy check-in (1 = very low, 5 = great) when the user says how their energy is. Once per day; a new value updates it.",
      parameters: {
        type: "object",
        properties: { energy: { type: "integer", minimum: 1, maximum: 5 } },
        required: ["energy"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_camera",
      description: "Turn the optional on-device camera off (or on, if allowed).",
      parameters: { type: "object", properties: { on: { type: "boolean" } }, required: ["on"] },
    },
  },
];

// Tools the Fish Audio call agent gets (no camera in a call). Same names and schemas as above.
export const CALL_TOOL_NAMES = [
  "create_task",
  "complete_current_step",
  "list_tasks",
  "reschedule_task",
  "complete_task",
  "schedule_reminder",
  "log_checkin",
] as const;
export const CALL_TOOLS = AGENT_TOOLS.filter((tool) => (CALL_TOOL_NAMES as readonly string[]).includes(tool.function.name));
