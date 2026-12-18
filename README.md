# agri-agent

An AI assistant for farmers and agronomists. It plans field work around the weather, keeps track of fields and what was done on them, answers crop-protection questions with sources, and reaches people where they work: on the web, in Telegram and through morning alerts.


**[Open the app](https://agri-agent-m.vercel.app)** · **[API reference](https://vps-32155ccb.vps.ovh.ca/docs)** · [Product scope](docs/product-scope.md) · [Architecture](docs/architecture.md)

## What it does

- **Spray windows.** Hour-by-hour verdicts for a field from the forecast: when it is safe to spray, when to wait, and why.
- **Field memory.** Fields with crop, location and area; questions like "can I spray my wheat field tomorrow?" use them directly.
- **Crop-protection knowledge.** Answers built from curated documents and product labels, always with the source.
- **Approvals.** The assistant prepares changes, such as a new field or a log entry; nothing is saved until a person confirms it.
- **Channels.** Web app, Telegram bot with inline approvals, and an MCP server for other AI clients.
- **Morning alerts.** Opt-in: each morning the spray window for every field, in the web app and in Telegram, at a time the user sets, with quiet hours. Off by default while the rollout is staged.

## Principles

- **Code decides, the model explains.** Decisions and numbers come from deterministic rules; the model chooses tools and explains the result. When they disagree, the code wins.
- **Human in the loop.** Every write is proposed, approved by a person, then executed and audited.
- **Sources and confidence.** Every answer shows where its data comes from and how fresh it is.
- **Evals first.** Every capability ships with evals that run in CI; real-model runs are compared on quality, cost and latency.

## How it works

```mermaid
flowchart LR
  U[Web / Telegram / MCP] --> W["Next.js on Vercel<br/>UI + same-origin proxy"]
  W -->|HTTPS| A["NestJS API<br/>guards, limits, sessions"]
  A --> G["Agent<br/>Vercel AI SDK + guardrails"]
  G --> T["Tools<br/>weather, spray rules,<br/>document search, fields"]
  G -.->|AI Gateway| M[(LLM)]
  A --> P[("Postgres + pgvector")]
  A --> J["Inngest<br/>alerts, approvals, retries"]
  G -.-> L[Langfuse traces and evals]
```

One NestJS API owns all backend logic and serves every channel; the web app is UI only. Contracts are shared zod schemas, and the API runs in Docker behind Caddy with automated deploys, database snapshots and rollback. Details: [architecture](docs/architecture.md), [engineering notes](docs/engineering.md), [deploy runbook](docs/deploy.md).

## Tech stack

TypeScript, pnpm and Turborepo · Next.js and Tailwind · NestJS · Vercel AI SDK · Postgres with pgvector and Drizzle · Inngest · Langfuse · Docker, Caddy · Vitest

## Getting started

Requirements: Node.js 22+, pnpm (corepack), Docker. The scripted mock model needs no API keys.

```bash
corepack enable && pnpm install
cp .env.example .env
cp apps/api/.env.example apps/api/.env          # AI_MOCK=1, Open-Meteo URLs, DATABASE_URL
cp apps/web/.env.example apps/web/.env.local    # API_ORIGIN=http://localhost:4000
pnpm db:up && pnpm --filter @agri/api db:migrate
pnpm dev                                        # web on :3000, API on :4000 (Swagger at /docs)
```

`pnpm test`, `pnpm lint`, `pnpm typecheck` and `pnpm eval` cover the whole repo. All scripts and settings: [engineering notes](docs/engineering.md).

## Repository

```
apps/web          Next.js UI (Vercel)
apps/api          NestJS API: agent, tools, rules, RAG, identity, database (Docker)
packages/shared   zod contracts shared by web and API
infra/            production Compose, Caddy, deploy and server scripts, smoke tests
docs/             scope, architecture, deploy, evals, tech debt
```

## Documentation

| Document | Contents |
|---|---|
| [Product scope](docs/product-scope.md) | Core (Steps 1–5) and backlog |
| [Backlog requirements](docs/backlog-extensions.md) | Extensions E1–E7: user stories, rules, acceptance criteria |
| [Architecture](docs/architecture.md) | System split, AI stack, code rules |
| [Engineering notes](docs/engineering.md) | Decision rules, guardrails, quality gates, configuration, HTTP API |
| [Deploy runbook](docs/deploy.md) | Server setup, deploys, rollback, production checks |
| [Evals](docs/evals.md) · [Model comparison](docs/model-comparison.md) | How the agent is measured and the results per model |
| [MCP server](docs/mcp.md) | Connecting AI clients to the agent: tools, sign-in, consent |
| [Operations](docs/ops.md) | Server access, firewall, backups and restore drill, monitoring |
| [Background agent comparison](docs/background-agent-comparison.md) | Morning spray check on Inngest and on Vercel eve: code size, retries, observability, cost and latency |
| [Step 2 report](docs/reports/step-2.md) | What Step 2 delivered, verification, decisions and open items |
| [Tech debt](docs/tech-debt.md) | Known gaps and when they are paid off |
