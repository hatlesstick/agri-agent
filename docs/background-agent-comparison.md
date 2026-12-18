# Background agent: Step 4 Inngest vs Vercel eve

Stage 4.6 of Step 4 builds the same morning spray check twice: the Inngest background agent in `apps/api` (stages 4.1–4.5) and an eve agent in `apps/eve-agent`. Both read `listFields` and `sprayWindow` from the MCP server. This page compares them.

## What is the same and what is not

| | Inngest (`apps/api`) | eve (`apps/eve-agent`) |
|---|---|---|
| Trigger | Cron every 15 min, per-user fan-out | Cron `0 7 * * *` Europe/Kyiv, one run per day |
| Decision | `sprayWindow` rules in code (`assessSprayDay`) | `sprayWindow` tool through MCP; the model phrases the reply |
| Text | Template in code, no model call | Model reply from the agent instructions |
| Delivery | Web list and Telegram | None yet; the reply is not stored or sent |
| Access | Internal, DI, same database | MCP with a personal key, tools allowlisted to `listFields` and `sprayWindow` |
| Writes | Only its own delivery ledger | None; `propose*` tools are not in the allowlist |

The eve agent does not deliver anything. Its schedule runs and its evals check the reply, but a real user does not receive it. That is the non-goal in `docs/superpowers/specs/2026-12-18-eve-comparison-design.md`.

## Numbers

| Measure | Inngest | eve | How measured |
|---|---|---|---|
| Source lines | 917 (module `alerts`, non-test TypeScript), of which 118 in `functions/` | 243 (`agent/` and `evals/`, TypeScript) | `wc -l` on the paths above, 2026-12-18 |
| Retries | Automatic: `alerts-deliver` retries 3 times; a rate limit waits `retry_after`; a forecast gap is retried before the last attempt | Schedules are not retried: "Failed invocations aren't retried" (eve `schedules.mdx`) | eve docs and `alerts-deliver` config |
| Observability | Inngest run history per step; structured logs with counts only; an hourly `alerts-health` run fails on `failed` or `unknown` deliveries | OpenTelemetry traces and Agent Runs record each session, model call and tool call (eve `use-cases.mdx`) | Docs; not yet exercised on a deployment |
| Eval coverage | Offline eval suite and unit tests for the digest text | Two evals per morning check (sprayable, not sprayable), 10 gates in total, run against a stub MCP server and a mock model | `eve eval` under Node 24, mock model |
| Cost per run | **missing**: no real model or Inngest billing run in 4.6 | **missing**: no real run | Needs a bounded real run with the developer's approval |
| Latency per run | **missing** | **missing** | Same |

## What the evals prove and what they do not

- The eve evals check that the agent calls `sprayWindow` once for the right field and date, and that its reply contains the window times from the same fixture the stub returns. They pass under the mock model, so they test the wiring, not the model's wording.
- The mock model builds its reply from the tool output in code. A real model may word the answer differently, so the eval checks the times and the field name rather than the full sentence.
- The Inngest digest is checked against `sprayWindow` rules in unit and eval tests, with no model call.

## Open for the developer

1. Approve one bounded real run of the eve agent (five fields, two times, a cost cap) and choose the deployment target. Until then cost and latency stay missing.
2. Decide whether the eve schedule should report failures somewhere, since Vercel does not retry it.
3. Rotate the MCP key if it leaves the developer's Vercel secrets; the key has no expiry by design.
