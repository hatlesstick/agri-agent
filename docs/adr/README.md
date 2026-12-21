# Architecture decision records

Short records of the decisions that shape agri-agent. Each has context, decision, alternatives considered, and consequences. Status is `accepted` unless noted. The system itself is described in [architecture.md](../architecture.md).

| # | Decision | Status |
|---|---|---|
| [0001](0001-code-decides-model-explains.md) | Code decides, the model explains | accepted |
| [0002](0002-human-approval-through-pending-actions.md) | Writes go through `pending_actions` and a person's approval | accepted |
| [0003](0003-ai-sdk-and-langgraph-split.md) | Vercel AI SDK for every model call; LangGraph.js for orchestration only | accepted |
| [0004](0004-inngest-for-background-jobs.md) | Inngest for background jobs | accepted |
| [0005](0005-pgvector-instead-of-a-vector-database.md) | Postgres with pgvector instead of a separate vector database | accepted |
| [0006](0006-vps-with-docker-compose.md) | One VPS with Docker Compose instead of managed services | accepted |
| [0007](0007-mcp-as-the-boundary-for-external-agents.md) | MCP as the only boundary for external agents | accepted |
