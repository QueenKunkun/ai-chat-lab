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

    const aiId = crypto.randomUUID();
    setMessages((prev) => [...prev, { id: aiId, role: "assistant", content: "" }]);

    setIsStreaming(true);

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: newMessages }),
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

    if (!res.body) return;
    const reader = res.body.getReader();
    readerRef.current = reader;
    const decoder = new TextDecoder();
    let buffer = "";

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
          if (delta) {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === aiId ? { ...msg, content: msg.content + delta } : msg
              )
            );
          }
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