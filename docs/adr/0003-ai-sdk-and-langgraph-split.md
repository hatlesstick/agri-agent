# 0003: Vercel AI SDK for every model call; LangGraph.js for orchestration only

## Context
The agent calls models, streams to the browser, uses tools, and will coordinate subagents with approvals and resumable state. Two kinds of library overlap here: a model SDK and an orchestration framework.

## Decision
- **Vercel AI SDK is the only model layer.** Every model and embedding call goes through it: `ToolLoopAgent`, `generateText` with structured output, `embed` and `embedMany`, AI Gateway, the scripted mock model, and Langfuse telemetry.
- **LangGraph.js is used only for multi-step orchestration** in `modules/agent/workflows` (state, routing, interrupts, a Postgres checkpointer). Its nodes call models through the AI SDK.
- **LangChain.js is used for RAG building blocks only** (`modules/rag`: chunking, pgvector store, a retriever behind our `RagEngine` port). Our threshold, top-k and tool contract stay ours.
- The packages are imported only in those two folders, enforced by lint.

## Alternatives considered
- **LangChain chat models everywhere.** Rejected: two model layers, and the telemetry and mock model would be duplicated.
- **AI SDK only, no graph library.** Sufficient for the single agent today; LangGraph is kept for the multi-agent step, where checkpoints and interrupts are needed.
- **LlamaIndex for RAG.** Smaller community in JavaScript at the time of the decision; LangChain has an official AI SDK bridge.

## Consequences
- One place for model ids, limits, telemetry and guardrails.
- `@ai-sdk/langchain` pins an exact `ai` version; upgrades move both together.
- More packages to keep in step, and the containment rule must be enforced by review and lint.
