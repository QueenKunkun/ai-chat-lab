export type Source = {
  id: string;
  content: string;
};

export type ToolCall = {
  name: string;
  args: Record<string, unknown>;
  result: string;
};

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  toolCall?: ToolCall;
};