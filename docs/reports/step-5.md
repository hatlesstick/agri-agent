# Step 5 report: documentation and portfolio

Date: 2026-12-21. Stages 5.2 and 5.3 of `docs/plan-step-5.md`. Stages 5.0 and 5.1 were dropped at the developer's request; their open items are in `docs/tech-debt.md`.

## What changed
- **`docs/architecture.md`:** three Mermaid diagrams (system; propose → approve → execute → audit; answer with sources) and a "Data consistency" section: conditional claim of pending actions, idempotent proposals, the index list with reasons, a measured plan of the hot query, isolation, and the known crash gap.
- **`docs/adr/`:** an index and seven decision records: code decides; human approval through `pending_actions`; AI SDK and LangGraph.js split; Inngest for background jobs; pgvector instead of a vector database; VPS with Docker Compose; MCP as the boundary for external agents.
- **`README.md`:** CI badge; a Quality section with dated real-model numbers (2026-11-12); a Decisions section linking the ADRs; a Safety section that matches the code; a Status section that says the project is personal and has no pilot users, and that no licence is chosen.
- **`docs/product-scope.md`:** Step 5 rewritten to the narrowed direction; photo diagnostics, knowledge graph and the review queue are marked as not scheduled.
- **`CLAUDE.md`:** "Current plan" points to `docs/plan-step-5.md`.
- **`docs/tech-debt.md`:** closed items removed (chat history, fields UI and tools, sign-in, `/forget`, token budget, JSON RAG index); open items kept with a planned fate; two new rows: the `confirmed` action gap and the identity question for `/forget`.
- **`docs/plan-step-5.md`:** now contains only stages 5.2 and 5.3 and the decisions they depend on (A, E, F; B, C, D parked).

No application code changed in this stage.

## How to verify
- `/forget` still scrubs audit payloads: `pnpm --filter @agri/api exec vitest run tests/e2e/forget.e2e.test.ts tests/db/modules/privacy` (3 of 3 passed on 2026-12-21).
- The plan in `docs/architecture.md` was produced by a temporary PGlite test (2,000 users, 10,000 actions, `ANALYZE`), which was deleted afterwards. Production row counts were not measured.
- Every relative link in the changed documents resolves to an existing file (checked 2026-12-21).
- The ADRs cite code paths and numbers; each claim was checked against the code or the document it refers to (for example: corpus of seven documents; `REAL_MIN_SCORE` 0.64; `alerts-deliver` concurrency 5).

## Open items
- **Not verified in this stage:** alert delivery in the web app and in Telegram (step 4 rehearsal); the settings page in a browser; the production MCP key end to end; the eve scheduled run.
- **Developer decisions:** identity links on `/forget` (recommended: delete them); licence; the operator channel for failed alerts; the wording of the alert flag for everyone.
- **Developer actions:** set the repository description and topics (proposed text in `docs/plan-step-5.md`); copy the backup passphrase off the VPS.
- **Still open in code:** the deploy user's `docker` group (the root-owned deploy design is on branch `feat/root-owned-deploy`, not merged, not applied on the VPS); a `confirmed` pending action whose executor crashes is never retried.
- **Stale text outside this stage:** `docs/product-scope.md` still lists Step 2 as "in progress, Stage 2.3 next", although sign-in and `/forget` are built. Not changed here; it belongs with the next scope review.

## Self-check questions
1. Why is a claim of a pending action a single conditional `UPDATE` rather than a read followed by a write?
2. What happens if the process stops after an approval is claimed but before the executor finishes? Which document says so?
3. Which decision lets the model phrase a spray verdict but never change it?
