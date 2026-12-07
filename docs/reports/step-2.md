# Step 2 report — agent, approvals, channels, MCP, observability

Status: **Part A is done and live on production.** Stages 2.9 (MCP server) and 2.10 (observability and evals) are merged to `main`. Items still open need the developer and are listed at the end.

## What works (live on production)
- **Agent and tools:** weather, spray window and spray outlook from deterministic rules; document search over the curated corpus with pgvector (2.3–2.4); the model chooses tools and explains the result, the code decides.
- **Field memory with human approval:** fields are proposed in chat, Telegram or MCP, saved only after a person confirms, and every action is audited (2.5). Actions run through an Inngest lifecycle with expiry and retries (2.6).
- **Telegram channel:** webhook with secret check, text replies through the agent, inline approve and reject buttons, shared location as a field proposal, account linking with `/link CODE` (2.7).
- **MCP server** at `/mcp` with OAuth 2.1 (authorization code with PKCE S256, dynamic client registration, refresh rotation, revoke). Sign-in in the browser with GitHub or Google; consent page before a client gets access (2.9, 2.9c).
- **Observability:** every agent run is tagged with channel (`web`, `telegram`, `spray-check`), user, conversation and run id in Langfuse (2.10a).
- **Production hardening** from 2.8: container limits, non-root containers, firewall, nightly encrypted off-site backups and a restore drill (see `docs/ops.md`).

## What Step 2 adds since the 2.8 report

| Stage | PR | What it adds |
|---|---|---|
| 2.8 | #108 | Hardening, nightly encrypted backups to R2, restore drill, `docs/ops.md` |
| 2.9 | #109, #110, #111, #113, #114, #116, #118, #119 | MCP endpoint with read-only tools (2.9a), per-user keys and field tools with approval (2.9b), MCP guide pages, field table and approval status polish, stage closure docs |
| 2.9c | #112, #115, #117 | MCP sign-in with GitHub or Google; consent page with same-origin POST and loopback-only redirect hiding |
| 2.10a | #120 | Trace metadata: channel, user, conversation and run id on every agent run |
| 2.10b | #121 | Deterministic evals for approvals and Telegram formatting (13 cases) |
| 2.10c | #122 | Deterministic memory evals (3 cases) and a real-Postgres pgvector parity test |
| 2.10d | this PR | This report and the README update |

## Verification done
- **Evals (mock model, offline):** full suite 105 tests, 1 skipped, passes. The new memory suite covers follow-up context, removal of blocked history and the `keepLastMessages` limit. Approval and Telegram suites cover the propose → confirm path, invalid payloads and message splitting.
- **Database tests on Postgres with pgvector:** 13 files, 59 tests pass on an isolated `agri_test` database. The parity test checks that the pgvector store and the in-memory store return the same top 3 for all retrieval cases.
- **Unit and e2e:** 553 tests pass. Typecheck and lint pass.
- **Production:** the API deploy for 2.10c ran from `main` and `/api/health/live` returns 200.
- **Not verified live:** Langfuse traces with the new tags have not been checked in the Langfuse UI after 2.10a. The real-model evals (`eval:real`) were not run; they run only when the developer asks.

## Decisions
1. **Code decides, the model explains** is kept for MCP too: the MCP tools return the same deterministic results as the web chat.
2. **No write without approval:** MCP clients can propose changes, but a change is saved only when a person confirms it in the app. Consent does not grant write.
3. **Loopback-only redirect hiding:** the consent page hides the redirect host only for `localhost`, `127.0.0.1` and `[::1]`. For any other host the page shows where the client will return, so a phishing redirect stays visible.
4. **Same-origin on the consent form only:** the global `Referrer-Policy: no-referrer` makes browsers send `Origin: null` on POST, which the consent check rejects. The consent route alone sets `same-origin`.
5. **PGlite cannot test pgvector:** the parity test runs only with `TEST_DATABASE_URL` against Postgres with pgvector. The PGlite test database has no vector extension, so the test is skipped there.
6. **Test-only changes in 2.10c:** the corpus loader moved to a shared eval support file; no production code changed.

## Findings
- The consent flow had a real 403 for browsers caused by `Referrer-Policy: no-referrer` (fixed in 2.9c).
- A test database pointed at the developer's working database (`POSTGRES_DB=agri`) gave wrong parity results: old rows with real embeddings were kept by `on conflict`. The test now runs on `agri_test` and truncates `doc_chunks` first. Keep `TEST_DATABASE_URL` pointed at `agri_test`.
- The Inngest "OTel provider missing" warning is still open (see tech debt).
- CI on `main` is disabled in the repository settings, so the Deploy workflow does not start after a green CI run. The API deploy was dispatched manually.

## Deferred or open
- **Stage 2.9d (MCP):** done in the follow-up PRs after this report: connected clients and keys can be revoked from account settings; `agri://fields`, `agri://docs/{file}`, the `check-spray-window` prompt and the stdio entry (`pnpm --silent --filter @agri/api mcp:stdio`) are built. Remaining debt: no per-key revoke (`docs/tech-debt.md`).
- **Open design question:** where a success checkmark should appear in the consent and login flow. No success state exists yet.
- **Pending, developer:** verify a Langfuse trace for a web chat, a Telegram message and a spray check, and confirm the `channel`, `userId` and `sessionId` tags.
- **Pending, developer:** decide whether to re-enable CI on `main`.
- **Stage 2.8 (hardening):** the code and runbook are done; four items need the developer, see the next line.
- **Pending, developer:** the items from the 2.8 report still apply: the backup passphrase copy, the external uptime monitor, the AI Gateway spend alert and `ACME_EMAIL` on the server.
- **Not started:** the Ukrainian city-name eval (listed in 2.10 scope, deferred to a real-model run).
