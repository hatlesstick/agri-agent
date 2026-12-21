# Tech debt

Known gaps that are deliberately open. Each item says what the user or the system risks and what happens to it. "After step 5" means it is not in step 5 (see `docs/plan-step-5.md`) and needs its own plan when it is picked up. Remove an item in the PR that fixes it.

Closed items are removed, not struck through: chat history, fields UI and agent tools, sign-in, `/forget` (including audit payloads and `usage_daily`), the per-user token budget, and the JSON RAG index.

## Product and functionality
| Item | What the user notices | Planned |
|---|---|---|
| Every cookie-less `GET /session` or `POST /chat` creates a user and a session; expired sessions and users that never came back are never deleted | Storage grows with anonymous visitors (bounded by rate limits: 10 per IP and 60 globally per minute) | After step 5 (scheduled cleanup job) |
| Spray rules are generic: one threshold set, no crop, growth stage, product type or product-specific rainfast time | The same verdict for every crop and product | After step 5 (crop and product profiles, with E1 / E4) |
| Rules use mean wind speed only: no gusts, no Delta T rule, no inversion detection (only explained from RAG documents) | Calm-morning inversions and gusty hours can be shown as "can spray" | After step 5 |
| RAG corpus is seven English documents; no Ukrainian guidance, no product labels or state register | Ukrainian answers are translated from English sources; no dose checks against labels | After step 5 (corpus); labels with E3 |
| Hybrid search (full text with vector), `docs/reindex` job and reminders are not built | Lower recall on keyword questions; manual re-indexing | After step 5 |
| Ukrainian inflected place names ("у Луцьку") are normalised only in the Telegram plan; the web chat check is not done | Geocoding can miss a city typed in the web chat | After step 5 (needs a local run with `AI_MOCK=1`) |
| Some labels still come from English helpers: rejected-hour reasons, sign-in error messages, tool state names (rule R8) | Parts of the Ukrainian interface show English | After step 5 |
| Signing in with an identity owned by another user switches users instead of merging | Anonymous work stays with the old user | After step 5, if users ask |
| Sign-in does not work on Vercel preview deployments | Previews are anonymous-only | Accepted |
| Conversation summary for long chats is not built (only the last N turns are kept) | Very long chats forget early context | Postponed by the developer (2026-11-28) |
| `POST /spray-check` has no session or user context | Structured checks cannot use saved fields | After step 5 |
| Morning alert scan loads every enabled setting on each 15-minute tick and filters in code | Scan cost grows with the number of users who opted in | After step 5 (indexed due query) |
| Alert scan selects users whose day is already final; the delivery function exits early | A few extra short function runs per user per day | After step 5, with the indexed due query |
| Alert failures reach operators only as failed `alerts-health` runs in Inngest Cloud; no e-mail or pager | A failed delivery can go unnoticed until someone opens Inngest | After step 5; channel not chosen |
| A pending action that is `confirmed` but whose executor crashed before `executed` or `failed` is written stays `confirmed` forever; nothing retries it | A user approved a change that never happened, with no visible state | After step 5: recovery job for `confirmed` rows, and executors idempotent by action id (see `docs/architecture.md`, Data consistency) |
| LangGraph checkpoints of spray requests (flag on) are never pruned; only checkpoints of deleted conversations are removed by `/forget` | Table growth in `checkpoints`, `checkpoint_writes` and `checkpoint_blobs` | After step 5 (prune job) |
| Budget does not count the eve / scheduled path (only chat and Telegram are checked) | A scheduled run is not limited by the daily budget | After step 5 (verify first) |
| Scope of `/forget` for identities: it deletes data, the user row, identities (Telegram, GitHub, Google ids) and sessions are kept | A Telegram id stays linked after "forget" | Developer decision; recommended: delete identity links too, keep audit rows |

## Production and infrastructure
| Item | Risk if left | Planned |
|---|---|---|
| `deploy` user is in the `docker` group (root-equivalent); the stack files are owned by `deploy` | A stolen deploy key is a host compromise | After step 5. A design exists on branch `feat/root-owned-deploy` (root wrapper, tag-only CI); it needs a root session on the VPS to apply |
| Backup passphrase is stored only on the VPS | A lost passphrase makes the backups unreadable | Developer action: copy it off the VPS |
| `db` has a memory limit but no `cap_drop` (the official Postgres entrypoint needs root to fix volume ownership) | A compromised database container keeps more privileges than needed | Accepted; revisit with a non-root Postgres image |
| `pgvector/pgvector:pg17` tag is not pinned to a digest | A silent image change on the next pull | After step 5 |
| Stack files are uploaded by `scp` outside the deploy lock | A manual deploy racing a workflow upload can mix file versions | After step 5 (goes with the root-owned deploy) |
| No external uptime monitor; AI Gateway spend alert threshold not set | Outages noticed by users first; spend overrun noticed late | After step 5 (needs a choice of service) |
| API runs on the OVH host name, no own domain | Moving to a domain changes cookie host and OAuth callbacks | When a domain is bought (decision E: not now) |
| `check-production.sh --stream` checks incremental delivery only; the smoke test cannot prove `flush_interval` | A future buffering proxy could slip through | Any |

## API
| Item | Risk if left | Planned |
|---|---|---|
| Open-Meteo fetch ignores the request abort signal (only the 8 s timeout) | Wasted upstream calls after a client disconnects | Any (weather) |
| A client disconnect is logged as a timeout in spray-check | Misleading logs | Any (spray-check) |
| Module-level `Logger` in `database/connection.ts` | Bypasses DI-configured logging | Any (database) |
| Dead or duplicate exports: `FALLBACK_CHAT_MODEL`, `withoutClientToolData` re-export | Noise in the public module surface | Any |
| `area_ha` rounded to 2 decimals | Precision loss for small plots | E2 (PostGIS area) |
| CLI keys can only be revoked all together (no per-key revoke) | A key that leaks cannot be withdrawn alone | Before any second user |

## Web, CI and tooling
| Item | Risk if left | Planned |
|---|---|---|
| CI uploads `apps/web/.evals/results`, which web evals no longer write | Empty artifact | Any (CI) |
| Unused `vite` dev dependency in `packages/shared` | Extra install time | Any |
| TanStack Query migration is partial: `useAccount.ts` still calls `fetch` directly | Two data-fetching styles in hooks | Any (web) |
| No LICENSE file | Unclear terms for a public repo | Developer decision |
