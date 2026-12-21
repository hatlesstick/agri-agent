# 0006: One VPS with Docker Compose instead of managed services

## Context
One developer, one product, a small budget, and no pilot users yet. The stack needs Postgres with pgvector, a Node API, HTTPS, and backups. The web app is on Vercel.

## Decision
- The API and the database run on one OVH VPS under Docker Compose: `caddy` (HTTPS, the only public entry) → `api` (immutable image `sha-<7>` from GHCR) → `db` (no published port).
- Deploys run after green CI on `main`: a `pg_dump` snapshot, a one-off migration container, a switch, a readiness check, and an automatic rollback to the previous tag.
- Nightly encrypted backups go to object storage; a restore drill is recorded in `docs/ops.md`.

## Alternatives considered
- **Managed Postgres plus a container platform (Render, Fly, Cloud Run).** Less to operate; costs more per month and moves pgvector and backup choices into the provider. Rejected for now.
- **Vercel for the API.** The agent needs long-running requests and a database connection pool; the API is also reached by Telegram and MCP. Rejected.

## Consequences
- Full control and a low monthly cost; the developer runs patches, backups and monitoring.
- One host is a single point of failure. An uptime monitor and an AI spend alert are still open (tech debt).
- Scaling out means a second API instance, a shared rate-limit store and managed Postgres. The ports in the code (`RATE_LIMITERS`, `CacheStore`) are the seams for that.
