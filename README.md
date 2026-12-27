# AI Chat Lab

一个支持流式输出的 AI 聊天界面，基于 Next.js App Router + Groq API 构建。

## 功能
- 流式逐字输出 AI 回复
- 停止生成（中断流式请求）
- 自动滚动到底部
- 错误状态在界面中可见

## 技术栈
- Next.js (App Router) + TypeScript + Tailwind CSS
- Groq API（OpenAI 兼容接口）
- SSE 流式解析

## 本地运行
1. `npm install`
2. 在根目录创建 `.env.local`，写入 `GROQ_API_KEY=你的key`
3. `npm run dev`

## 在线演示
https://你的项目.vercel.app

## 架构说明

本项目是 AI 应用的前端层，后端对接 `ai-agent-lab`（FastAPI + LangGraph）：

- `/api/chat` → 流式对话
- `/api/rag` → RAG 文档问答，展示引用来源
- `/api/agent/weather` → 单次工具调用，展示工具卡片
- `/api/agent/graph/stream` → LangGraph 节点级流式，展示执行轨迹

