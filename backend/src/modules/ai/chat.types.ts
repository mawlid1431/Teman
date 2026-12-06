// Provider-neutral chat format (OpenAI-compatible). Every provider speaks it, so a turn can move to
// another model after any tool round without converting messages.
export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };

export type ToolDefinition = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export type Completion = { content: string | null; toolCalls: ToolCall[]; modelId: string };
