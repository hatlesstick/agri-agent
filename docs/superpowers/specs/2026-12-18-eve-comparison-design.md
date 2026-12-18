# Design: eve second implementation (Step 4.6)

Status: approach approved in chat on 2026-12-18. Scope: stage 4.6 of `docs/step-4-plan.md`.

## Intent
Build the same morning spray check on Vercel eve, connected to the API through the MCP server, and compare it with the Step 4 background agent: code size, retries, observability, cost, latency. The comparison is published in the README and `docs/background-agent-comparison.md`.

## Goals
- The eve agent answers "can this saved field be sprayed today, and when" using `sprayWindow`.
- Its text matches the tool output for the same field and time (the stage's done-when).
- Comparison numbers are reproducible; missing numbers are marked as missing.

## Non-goals
- Delivery to Telegram or any other channel from eve (a later stage).
- Changing the MCP server or the API.
- Upgrading `ai` in `apps/api` (separate decision).

## Anti-goals
- The agent must not call `propose*` tools, and no code path may let it write.
- No real keys in the repo, no real model runs without the developer's explicit OK.

## Constraints
- eve 1.20.0 requires Node 24; the repo runs Node 22. eve commands run under Node 24 only.
- `eve init` is broken by an unpublished `ai@7.1.15` tarball; the app is scaffolded by hand.
- `eve` needs `ai` in `^7.1.4`; the app pins `ai@7.1.14`. `apps/api` stays on `7.0.170`.

## Approaches considered
1. **Schedule-only, output discarded (rejected).** Proves the schedule runs, not that the text is right.
2. **Schedule with a channel delivery (rejected for 4.6).** Needs a channel and delivery is a later stage.
3. **Schedule for shape, eval for the comparison (chosen).** The schedule stays as authored behaviour. The text check runs as eve evals against `sprayWindow` output for the same field and time.

## Decisions
- **Schedule:** `agent/schedules/morning-spray-check.ts`, daily 07:00 Europe/Kyiv, prompt-only. Its reply is not checked in 4.6.
- **MCP access:** a CLI key (`agri_mcp_…`) issued for the developer's account, stored as `AGRI_MCP_TOKEN` in Vercel secrets. Rotated by revoking the key. The key has no expiry; this is accepted for one developer and noted in the report.
- **Tool allowlist:** `listFields`, `sprayWindow` only, enforced in `agent/connections/agri.ts`.
- **Text check:** eve evals with cases for a fixed field and time. Expected text is built from the same `sprayWindow` output. Exact method to be verified against `node_modules/eve/docs/evals` before building.
- **Cost and latency:** no real runs in 4.6. One bounded real run (5 fields, 2 times, a set cost cap) only after the developer's OK, with a deploy target chosen by the developer.
- **Versions:** keep eve's `ai@7.1.14`; record in the report that the monorepo has two `ai` versions and that aligning them is a separate decision.
- **Node 24:** eve commands are documented as Node 24 only. Re-run `eve init` later, when the registry is fixed.

## Left to the builder
- Layout of the eval cases and their fixtures.
- Which fields and times to fix in the cases.
- Wording of the comparison table.
