# Step 4 report — morning alerts (background agent)

Status: **stages 4.0–4.5 are in `main`, and 4.6 (eve second implementation and comparison) is built and documented. Morning alerts work end to end behind `ALERTS_ENABLED`, which is off by default.** Closing the step needs the developer: the real Telegram check, the Inngest re-sync, the flag rollout, and the decision on one bounded real eve run (cost and latency are missing until then).

## What works (flag off by default)
- **Opt-in settings:** web form in the account panel and `GET/PUT /alerts/settings`. Send time any quarter-hour of the day (a send before midnight is due under the previous local date), time zone, quiet hours, channels (in app, Telegram), locale from the UI.
- **Morning digest:** one message per user with each field's spray window, or "no window" with the main reason, or "forecast unavailable". Every time and number comes from `sprayWindow`'s rules; evals check the match.
- **Schedule:** a 15-minute cron finds users in their 2-hour window and fans out one event per user; the database allows one row per user, day and channel, so repeated ticks send at most one message.
- **Delivery:** claim before send, a row left in `sending` after a crash becomes `unknown` and is never resent. Telegram: 403 blocks the channel and is audited, 429 retries after `retry_after`, other 4xx fail, network and 5xx errors become `unknown`.
- **Web list:** sent alerts, newest first, mark as read, unread badge on the account button.
- **Privacy:** `/forget` deletes settings and history; an account merge moves them; history older than 90 days is deleted daily.
- **Operations:** structured logs with counts only, an hourly `alerts-health` function that fails its Inngest run when a delivery failed or is unknown, a switch-off procedure in `docs/ops.md`.

## Stages
| Stage | PR | What it adds |
| --- | --- | --- |
| 4.0 | #136 | Plan, judge review, preconditions (CI re-enable is a developer action) |
| 4.1 | #137 | Morning digest builder, `fetchedAt` on forecasts, eval suite |
| 4.2a | #138 | `alert_settings` table, API, `ALERTS_ENABLED` and rehearsal list, `/forget` and merge |
| 4.2b | #139 | Settings form in the account panel |
| 4.3 | #140 | Ledger `alerts`, 15-minute schedule, per-user delivery, claim and retry rules, cleanup |
| 4.4a | #141 | `GET /alerts`, mark as read, list and unread badge |
| 4.4b | #142 | Telegram sender, error mapping, channel block with audit, rate-limit retry |
| 4.5 | this PR | Kill-switch check before every claim, status counts and health function, runbook, report |
| 4.6 | this PR | eve agent with allowlisted MCP tools, morning schedule, two evals on `sprayWindow` output; comparison in `docs/background-agent-comparison.md` |

## Verification (local; CI workflow is still disabled)
- `pnpm lint`, `pnpm typecheck`: pass.
- API unit and e2e: 729 passed, 14 skipped (pre-existing skips). Shared 31, web 186 (no web changes in 4.5).
- Database tests on PGlite: 77 passed, 14 skipped (Postgres-only). Not run on a real Postgres (`TEST_DATABASE_URL`).
- Evals (mock): `pnpm eval` exit 0; OpenAPI and migrations unchanged in 4.5 (`db:verify` passes).
- 4.6 (eve, local): `eve eval` under Node 24 with the mock model: 2 evals, 10 gates pass; `pnpm typecheck` in `apps/eve-agent` passes. No real model run, no deployment.
- Not run: a real Telegram message; an Inngest dev-server run; the production smoke job (needs Docker).

## Open items (developer decisions and actions)
1. Re-enable the `CI` workflow (enabled on GitHub 2026-12-18); its first run on `main` must be green.
2. Deploy `main`; then sync the app in Inngest Cloud and check that `alerts-scan-due`, `alerts-deliver`, `alerts-cleanup` and `alerts-health` are listed.
3. Rehearsal: add the developer's user id to `ALERTS_REHEARSAL_USER_IDS`, keep `ALERTS_ENABLED` off, and check one real alert in the web list and in Telegram on schedule.
4. Decide how operators are paged; today a failed `alerts-health` run in Inngest Cloud is the only signal.
5. Enable `ALERTS_ENABLED` for everyone only after the rehearsal passes (Step 4 done-when).
6. Stage 4.6: approve one bounded real eve run (five fields, two times, cost cap) and choose its deployment target, so cost and latency can be filled in. Until then they are marked missing in `docs/background-agent-comparison.md`.

## Deviations from the plan
- The scan does not filter out users whose day is already final; the delivery function exits early. Recorded in tech debt with the indexed query for Step 5.
- Telegram-only users receive alerts only after a Telegram identity is linked; the settings form refuses the Telegram channel without it.
- When a block leaves no channel, the channel falls back to web instead of leaving the list empty.
- The alerts are delivered as the Telegram text and the web list shows the same text; no separate web template.
- Operator alerting is an Inngest failed run, not e-mail or a pager (tech debt).
