import { NextRequest } from "next/server";
import { ProxyAgent, setGlobalDispatcher } from 'undici';

const proxyUrl =
  process.env.HTTPS_PROXY ?? process.env.HTTP_PROXY ?? 'http://127.0.0.1:7890';

if (proxyUrl) {
  console.log(`using proxy`, proxyUrl);
  setGlobalDispatcher(new ProxyAgent(proxyUrl));
}

export async function POST(req: NextRequest) {
  const { messages } = await req.json();

  try {
    console.log('111')
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: "qwen/qwen3.8-27b",
        messages: messages.map((m: { role: string; content: string }) => ({
          role: m.role,
          content: m.content,
        })),
        stream: true,
      }),
    });
    console.log('res', res.status, res.body);

    return new Response(res.body, {
      headers: { "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    console.log(error)
  }

}