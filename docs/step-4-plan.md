# agri-agent — Step 4 plan: background agent (morning alerts)

> REVISED 2026-12-17 after an independent review checked against the code. Local file (gitignored by `docs/plan-*.md`). Implementation has not started and needs the developer's go-ahead. One stage at a time, one PR per stage.

**Goal:** a user who opted in gets one morning message a day with today's spray window for each saved field, in the web app and/or Telegram, at the time they chose, never during quiet hours and never twice.

**Spec:** docs/product-scope.md (Step 4), docs/architecture.md, CLAUDE.md rules R1–R8.

## What exists and is reused
- Inngest client, `serve` endpoint and an hourly cron (`modules/jobs/functions/sweep-expired.ts`); functions are registered in `JobsModule`. Inngest 4.27.0 retries a step 3 times by default and exposes `attempt`, `maxAttempts` and `RetryAfterError`.
- `TelegramSender.sendText` (`TELEGRAM_SENDER`, null without a bot token; not exported from `TelegramModule` today; it has no deduplication key).
- Fields with coordinates (`FieldsRepository`), `WeatherPort.getForecastAt` (15 min cache), pure `assessSprayDay`.
- MCP server with OAuth, `PrivacyRepository.forget`, account merge in `LinkRepository`.
- Not reusable: `users.locale`. It defaults to `en` and nothing sets it, so Ukrainian users would get English.

## Constraints
- R1: the verdict comes only from `assessSprayDay`; the text is a template in code, with no model call.
- R2: an alert writes only its delivery record and the disabling of a blocked Telegram channel (audited). The user changes settings directly in the UI (a human action, no approval card).
- R3: the message shows the forecast source and fetch time. R4: every query is user-scoped except the due-users scan. R7: evals ship with the content stage. R8: Ukrainian and English.
- Inngest stores step results: steps return ids and counts, never coordinates, field names or message text. Fetch, build and save therefore share one step.
- Default off: nobody receives an alert without opting in, and `ALERTS_ENABLED` is off for everyone except rehearsal accounts until the rehearsal passes.

## Decisions
Accepted by the developer 2026-12-17:
1. Text is a template in code.
2. "No window today" sends a short message with the main reason.
3. One digest per user. Deviation from the scope's fan-out "per user and field": fan-out is per user, fields are handled inside the run.
4. Web delivery is an in-app alerts list; no browser push.
5. A missed run is sent within 2 h, then skipped.
6. The eve agent stays in Step 4.

Open `[ask]`, raised by the review:
7. Uncertain Telegram delivery (crash or timeout after sending): do not resend, so a rare alert may be lost [recommended] or resend and risk a duplicate. Needed before 4.3.
8. Telegram-only users: link to a web account first [recommended] or a bot command for settings. Needed before 4.2.
9. Allowed alert time: any quarter-hour of the day. Decided 2026-12-18 (was 04:00–11:45 in the first plan); a send before midnight is due under the previous local date.
10. Alert history: delete after 90 days [recommended] or keep. Needed before 4.3.

## Stage 4.0 — Preconditions
- Checked 2026-12-17 locally: lint, typecheck, `pnpm test` (612 passed), `pnpm eval` (exit 0), OpenAPI up to date, `db:verify` all green.
- The mock RAG case `weather-conditions-for-spraying.md#temperature` shows 11/12 in the eval report but the test passes (threshold 0.75). It does not turn CI red, so it is not a blocker. Retrieval quality is tracked separately.
- Remaining: the developer re-enables the `CI` workflow; the production smoke job needs Docker and was not run here.
- **Done when:** the developer re-enables CI and its first run on `main` is green.

## Stage 4.1 — Alert content and evals (pure)
- `fetchedAt` on `Forecast`, set at fetch and kept through the cache.
- `buildMorningAlert({ fields, forecasts, now, locale })` in `modules/alerts/domain`: per field a window, no window with the reason, or forecast unavailable. Verdict date and `notBefore` use the field's zone, as in `sprayWindow`; the zone is shown when it differs from the user's.
- Capped at one 4096-character Telegram message; fields that do not fit are counted in a closing line.
- Tests: each case, both languages, several fields, past hours, one failed forecast among many, the length cap.
- Offline eval suite: the alert matches `sprayWindow` for the same field, day and time; no invented numbers; both languages.
- **Done when:** every time and number in the text comes from the assessment.

## Stage 4.2 — Alert settings
- `ALERTS_ENABLED` (default off) gates the form, the scan and each send. `ALERTS_REHEARSAL_USER_IDS` (default empty) lets the listed users through while the flag is off. Both are added to `api-env.ts`, `apps/api/.env.example` and `infra/api.env.example`.
- Table `alert_settings`: `user_id` (PK), `enabled`, `send_at` (local time, range per decision 9), `timezone` (IANA), `quiet_from`, `quiet_to`, `channels`, `locale` (`uk` / `en`, sent by the form from the UI language).
- `GET/PUT /alerts/settings` in `modules/alerts`, contracts in `@agri/shared`, form in the web app. The `telegram` channel requires a linked identity.
- `/forget` deletes settings explicitly (it keeps the user row, so cascades do not fire). Account merge: the target's settings win, otherwise the source's move.
- Tests: invalid zone, `send_at` inside quiet hours, unlinked Telegram, merge when both users have settings, db, e2e, component.
- **Done when:** a user can opt in, change and opt out; `/forget` and merge are covered.

## Stage 4.3 — Ledger, schedule and fan-out
- Table `alerts`: `user_id`, `local_date`, `channel`, `status` (`pending`, `sending`, `sent`, `failed`, `unknown`, `skipped`), `content`, `sent_at`, `read_at`; unique (`user_id`, `local_date`, `channel`).
- Cron every 15 min selects due users without a final row for the day and sends events with `step.sendEvent`. Event id = user + local date + tick, so a later tick can recover a failed run. The database is the uniqueness guarantee, not the event id.
- Pure `isDue`: local time in [`send_at`, `send_at` + 2 h) and outside quiet hours, which may cross midnight. `local_date` is the user's date of the scheduled time.
- Row creation locks the settings row and checks opt-in in the same transaction, so a late run cannot recreate data after `/forget`. After that, rows are only updated; zero updated rows ends the run.
- Claim per channel: conditional update `pending → sending`, committed before the send, then `sent`. Just before the claim, recheck opt-in, flag, quiet hours and the deadline. A retry that finds `sending` sets `unknown` and does not resend (decision 7).
- Weather: `getForecastAt` returns an error instead of throwing, so the run throws to retry; the last attempt sends the digest with those fields marked unavailable. Bounded parallel fetches and a function concurrency limit.
- `/forget` deletes `alerts`. Merge moves rows with `on conflict do nothing` and deletes the rest. Daily cleanup per decision 10.
- Tests with a fake sender: crash after send before record, duplicate event, double tick, weather failure then recovery, opt-out, `/forget` and merge mid-run, both DST days.
- **Done when:** repeated runs for one day send at most one message per channel.

## Stage 4.4a — Web delivery
- `GET /alerts`, mark as read, alerts list and unread badge.
- Tests: e2e (including another user's alert), component.
- **Done when:** an alert appears in the list once and can be marked read.

## Stage 4.4b — Telegram delivery
- `TelegramModule` exports the sender; a user-scoped lookup returns the Telegram recipient (the newest identity when there are several).
- 403: `failed`, channel disabled and audited. 429: back to `pending`, `RetryAfterError` with Telegram's `retry_after`. Other 4xx: `failed`. Network error, timeout or 5xx: `unknown`, no resend.
- After deploy, re-sync the app in Inngest Cloud and check that the new functions are listed.
- Tests: fake sender for each outcome, no token configured, no identity.
- **Done when:** with the flag off and only the developer's account in `ALERTS_REHEARSAL_USER_IDS`, one real alert arrives per channel on schedule.

## Stage 4.5 — Operations and release
- Counts by status in logs (no personal data), alert on `failed` and `unknown`, runbook in `docs/ops.md` including how to switch alerts off.
- Report `docs/reports/step-4.md`; scope, README and tech debt updated.
- **Done when:** the developer enables `ALERTS_ENABLED` for everyone.

## Stage 4.6 — Second implementation on Vercel eve
- Verify the eve APIs against the installed package first. Separate app on a schedule, for the developer's account only, with an allowlist of `listFields` and `sprayWindow`: the MCP server also exposes `propose*` tools, which it must not call.
- Compare code size, retries, observability, cost and latency in README, as the scope asks; details in `docs/background-agent-comparison.md`.
- **Done when:** its text matches the tool output for the same field and time, and the comparison is published.

## Review Focus
1. Duplicate message after a crash, a retry or a double cron tick (4.3).
2. Wrong day or hour around DST or when the field's zone differs from the user's (4.1, 4.3).
3. An alert sent or data recreated after opt-out, `/forget` or merge (4.3).
4. One failed forecast hides the other fields, or a short outage becomes the day's final message (4.1, 4.3).
5. Personal data in Inngest Cloud or logs (4.3, 4.5).
6. A Ukrainian user receives English text (4.1, 4.2).
