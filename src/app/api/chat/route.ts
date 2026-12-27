import { NextRequest } from "next/server";
import { ProxyAgent, setGlobalDispatcher } from 'undici';

const proxyUrl =
  process.env.HTTPS_PROXY ?? process.env.HTTP_PROXY ?? 'http://127.0.0.1:7890';

if (proxyUrl) {
  console.log(`using proxy`, proxyUrl);
  setGlobalDispatcher(new ProxyAgent(proxyUrl));
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  try {
    console.log('111')
    const res = await fetch("http://localhost:8000/chat/stream", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    console.log('res', res.status, res.body);

    return new Response(res.body, {
      headers: { "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    console.log(error)
  }

}