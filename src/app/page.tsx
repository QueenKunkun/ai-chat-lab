"use client";

import { useState, useRef, useEffect } from "react";
import type { Message } from "./types";

const initialMessages: Message[] = [
  { id: "1", role: "user", content: "你好，帮我规划一下成都三日游" },
  { id: "2", role: "assistant", content: "好的！第一天建议去宽窄巷子和锦里……" },
];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const [useRag, setUseRag] = useState(false);
  const [useWeatherAgent, setUseWeatherAgent] = useState(false);
  const [useGraphAgent, setUseGraphAgent] = useState(false);


  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleStop() {
    readerRef.current?.cancel();
    readerRef.current = null;
    setIsStreaming(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");

    let initContent = '';
    if (useRag) {
      initContent = "思考中...";
    } else if (useWeatherAgent) {
      initContent = "正在调用工具...";
    } else if (useGraphAgent) {
      initContent = "Agent 启动中..."
    }

    const aiId = crypto.randomUUID();
    setMessages((prev) => [...prev, { id: aiId, role: "assistant", content: initContent }]);

    setIsStreaming(true);

    let endpoint = "/api/chat";
    if (useRag) {
      endpoint = "/api/rag";
    } else if (useWeatherAgent) {
      endpoint = "/api/agent/weather";
    } else if (useGraphAgent) {
      endpoint = "/api/agent/graph/stream";
    }
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        (useRag || useWeatherAgent || useGraphAgent) ? { question: text } : { messages: newMessages }
      ),
    });

    if (!res.ok) {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === aiId
            ? { ...msg, content: `⚠️ 请求失败（${res.status}），请稍后重试。` }
            : msg
        )
      );
      setIsStreaming(false);
      return;
    }

    if (useRag) {
      const data = await res.json();
      setIsStreaming(false);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === aiId
            ? { ...msg, content: data.answer, sources: data.sources }
            : msg
        )
      );
      return;
    }

    if (useWeatherAgent) {
      const data = await res.json();
      setIsStreaming(false);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === aiId
            ? {
              ...msg,
              content: data.answer,
              toolCall: data.tool_called
                ? {
                  name: data.tool_called,
                  args: data.tool_args,
                  result: data.tool_result,
                }
                : undefined,
            }
            : msg
        )
      );
      return;
    }


    if (!res.body) return;
    const reader = res.body.getReader();
    readerRef.current = reader;
    const decoder = new TextDecoder();
    let buffer = "";
    let trace: string[] = [];

    while (true) {
      const { done, value } = await reader.read();
      console.log('value', value);
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (data === "[DONE]") continue;

        try {
          const json = JSON.parse(data);
          const delta = json.choices?.[0]?.delta?.content;
          const node = json.node;
          const msgs = json.update?.messages ?? [];

          if (node === "call_model") {
            const hasTool = msgs.some((m: any) => m.tool_calls?.length);
            trace.push(hasTool ? "🤔 模型决定调用工具…" : "✍️ 模型生成回答…");
          } else if (node === "tools") {
            trace.push(`🔧 工具返回：${msgs.map((m: any) => m.content).join("；")}`);
          }

          if (delta) {
            trace.push(delta);
          }
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === aiId ? { ...msg, content: trace.join("\n") } : msg
            )
          );
        } catch (err) {
          // 忽略解析失败的行
          console.log('err:', err)
        }
      }
    }
    setIsStreaming(false);
  }

  return (
    <main className="max-w-2xl mx-auto p-4 flex flex-col h-screen">
      <h1 className="text-2xl font-bold mb-4">AI 聊天实验室</h1>

      <div className="flex-1 overflow-y-auto flex flex-col gap-3 mb-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`max-w-[80%] px-4 py-2 rounded-xl shadow-sm ${msg.role === "user"
              ? "self-end bg-blue-600 text-white"
              : "self-start bg-white text-gray-900"
              }`}
          >
            {msg.content}
            {msg.role === "assistant" && msg.toolCall && (
              <div className="mt-2 text-xs bg-gray-50 border rounded p-2">
                <div className="font-mono text-gray-600">
                  🔧 调用工具：{msg.toolCall.name}({JSON.stringify(msg.toolCall.args)})
                </div>
                <div className="text-gray-500 mt-1">
                  返回：{msg.toolCall.result}
                </div>
              </div>
            )}
            {msg.role === "assistant" && msg.sources && (
              <div className="mt-2 text-xs text-gray-500">
                {msg.sources.map((s) => (
                  <div key={s.id} className="border-l-2 border-gray-300 pl-2 mb-1">
                    <span className="font-mono">{s.id}</span>：{s.content.slice(0, 60)}…
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入消息…"
          className="flex-1 border rounded-lg px-4 py-2 outline-none focus:ring-2 focus:ring-blue-500"
        />
        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            checked={useRag}
            onChange={(e) => setUseRag(e.target.checked)}
          />
          RAG 模式
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            checked={useWeatherAgent}
            onChange={(e) => setUseWeatherAgent(e.target.checked)}
          />
          天气 Agent
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            checked={useGraphAgent}
            onChange={(e) => setUseGraphAgent(e.target.checked)}
          />
          Agent 流式
        </label>
        {isStreaming ? (
          <button
            type="button"
            onClick={handleStop}
            className="bg-red-500 text-white px-5 py-2 rounded-lg hover:bg-red-600"
          >
            停止
          </button>
        ) : (
          <button
            type="submit"
            className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700"
          >
            发送
          </button>
        )}
      </form>
    </main>
  );
}