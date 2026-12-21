# 0004: Inngest for background jobs

## Context
The product needs scheduled work (morning alerts every 15 minutes, expiry sweeps), retries, and reliable handling of Telegram events. The API runs on one VPS.

## Decision
- Background functions run on Inngest: `alerts-scan-due`, `alerts-deliver`, `alerts-cleanup`, `alerts-health`, `actions-sweep-expired`, `docs-reindex`, and the Telegram functions.
- Each function is a Nest module function that calls the same services as the HTTP API.
- Concurrency is set per function to match the plan limit (`alerts-deliver` limit 5).

## Alternatives considered
- **System cron on the VPS.** No retries, no run history, and a missed run is silent. Rejected.
- **BullMQ with Redis.** Needs another stateful service on the VPS; retries and run history are ours to build. Rejected for now.
- **Vercel Workflow or Vercel Cron.** Would split the backend between two hosts; the jobs need the database and the API on the VPS. Rejected.

## Consequences
- Run history and step retries in the Inngest dashboard, at the cost of an external service.
- Jobs must be idempotent (the alert ledger uses a unique key per user, day and channel).
- Plan limits constrain concurrency; a resync failure is a deploy blocker, as seen on 2026-12-18.
