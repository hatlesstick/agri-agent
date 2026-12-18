# Tech debt

Known gaps that are deliberately deferred. Each item says where it is planned to be paid off; "any" means it fits into whichever stage touches that code next. Remove an item in the PR that fixes it.

## Product and functionality
| Item | What the user notices | Planned |
|---|---|---|
| Chat history is not saved | A page reload loses the conversation | 2.5 (conversation memory) |
| Fields exist only in the database layer, no UI and no agent tools | "My wheat field" cannot be saved or referenced | 2.5 |
| Spray rules are generic: one threshold set, no crop, growth stage, product type (herbicide / fungicide / insecticide) or product-specific rainfast time | The same verdict for every crop and product | E1 / E4 (crop and product profiles) |
| Rules use mean wind speed only: no gusts, no Delta T rule, no inversion detection (both only explained from RAG documents) | Calm-morning inversions and gusty hours can be shown as "can spray" | 2.4b |
| RAG corpus is six English documents; no Ukrainian guidance, no product labels or state register | Ukrainian answers are translated from English sources; no dose checks (R5) | 2.4 (corpus) + E3 (labels) |
| Ukrainian inflected place names ("у Луцьку") are normalised only in the Telegram plan; the web chat check is not done yet | Geocoding can miss a city typed in the web chat | 2.7; web check needs a local run with AI_MOCK=1 |
| Some labels still come from helpers in English: rejected-hour reasons, sign-in error messages, tool state names | Parts of the Ukrainian interface still show English | 2.5 (move to dictionaries) |
| Identity: anonymous only; no sign-in, no account linking, no `/forget` | No access from a second device; no way to delete one's data | 2.3b, 2.7, 2.5 |
| Every cookie-less `GET /session` or `POST /chat` creates a user and a session; expired sessions and users that never came back are never deleted | Storage grows with anonymous visitors (bounded by the rate limits: 10 per IP and 60 globally per minute); the database has no cleanup | 2.6 (scheduled cleanup job), 2.8 (hardening) |
| Signing in with an identity owned by another user switches users instead of merging | Anonymous work stays with the old user | After 2.3b, if users ask |
| Sign-in does not work on Vercel preview deployments | Previews are anonymous-only | Accepted |
| No per-user token budget; only IP rate limits and the global AI Gateway cap | One user can use up the daily budget for everyone | 2.5 (`usage_daily`) |
| Conversation summary for long chats deferred (only the last N turns are kept) | Very long chats forget early context | Postponed by the developer (2026-11-28), no stage yet |
| Hybrid search (full text + vector), `docs/reindex` job and reminders deferred | Lower recall on keyword questions; manual re-indexing | 2.4, 2.6, 2.7 |
| LangGraph checkpoints of spray requests (flag on) are never pruned; only checkpoints of deleted conversations are removed by `/forget` | Table growth in `checkpoints` / `checkpoint_writes` / `checkpoint_blobs` | After the developer flips the flag default (prune job) |
| `POST /spray-check` has no session or user context | Structured checks cannot use saved fields | 2.5 |
| Morning alert scan loads every enabled setting on each 15-minute tick and filters in code | Scan cost grows with the number of users who opted in | Step 5 (indexed due query when users grow) |
| Alert scan selects users with due windows even when their day is already final; the delivery function exits early | A few extra short function runs per user per day | Step 5 (with the indexed due query) |
| Alert failures reach operators only as failed `alerts-health` runs in Inngest Cloud; no e-mail or pager | A failed delivery can go unnoticed until someone opens Inngest | Step 5 (monitoring and alerts) |

## Production and infrastructure
| Item | Risk if left | Planned |
|---|---|---|
| `db` has a memory limit but no `cap_drop` (the official Postgres entrypoint needs root to fix volume ownership) | A compromised database container keeps more privileges than needed | accepted; revisit with a non-root Postgres image |
| `pgvector/pgvector:pg17` tag is not pinned to a digest | A silent image change on the next pull | 2.4 (DB image moves to pgvector + PostGIS anyway) |
| Stack files are uploaded by `scp` outside the deploy lock | A manual deploy racing a workflow upload can mix file versions | 2.8 |
| Backups: nightly to R2 (`agri`) and a first restore drill passed on 2026-12-07; the passphrase must also be stored off the VPS | Losing the passphrase makes the backups unreadable | 2.8 (`docs/ops.md` §4); passphrase copy is a developer task |
| No external uptime monitor; AI Gateway spend alert threshold not set | Outages noticed by users first; spend overrun noticed late | 2.8 (`docs/ops.md` §5, needs a choice of service and dashboard access) |
| API runs on the OVH host name, no own domain | Moving to a domain changes cookie host and OAuth callbacks | When a domain is bought |
| `check-production.sh --stream` checks incremental delivery only, not Vercel vs direct time to first byte; the smoke test cannot prove `flush_interval` (Caddy flushes SSE on its own) | A future buffering proxy could slip through | any |
| `deploy` user is in the `docker` group (root-equivalent); key files are owned by `deploy` | A stolen deploy key is a host compromise | Step 5 (restricted deploy command via sudo) |

## API
| Item | Risk if left | Planned |
|---|---|---|
| Anonymous users and sessions are never cleaned up | Table growth from bots and one-off visitors | 2.6 (Inngest cron) |
| Open-Meteo fetch ignores the request abort signal (only the 8 s timeout) | Wasted upstream calls after a client disconnects | any (weather) |
| A client disconnect is logged as a timeout in spray-check | Misleading logs | any (spray-check) |
| Module-level `Logger` in `database/connection.ts` | Bypasses DI-configured logging | any (database) |
| Dead or duplicate exports: `FALLBACK_CHAT_MODEL`, `withoutClientToolData` re-export | Noise in the public module surface | any |
| `/forget` must scrub audit payloads and decide `usage_daily` retention | Personal data kept after deletion | 2.5 |
| JSON RAG index and home-made chunker | Two RAG paths to maintain | 2.4 |
| `area_ha` rounded to 2 decimals | Precision loss for small plots | E2 (PostGIS area) |
| CLI keys can only be revoked all together (no per-key revoke, since keys are stored hashed and cannot be listed); no revoke of a single key from the UI | A key that leaks cannot be withdrawn alone; all scripts must be re-keyed at once | before any second user |

## Web, CI and tooling
| Item | Risk if left | Planned |
|---|---|---|
| CI uploads `apps/web/.evals/results`, which web evals no longer write | Empty artifact | any (CI) |
| Unused `vite` dev dependency in `packages/shared` | Extra install time | any |
| No LICENSE file | Unclear terms for a public repo | Developer decision |
