# Step 3 report — multi-agent with LangGraph.js

Status: **Stage 3.7 closes the step's code and evals. The multi-agent path runs behind flags that stay off by default.** The default flip, the real-model comparison and the open items below need the developer.

## What works (flag on, production code is in place, default off)
- **Spray check through a graph** (`MULTI_AGENT_SPRAY`): planner, tester and judge roles in a LangGraph.js graph. The model drafts, a deterministic tester checks numbers, times, doses and the `sprayWindow` call, and a judge accepts, retries with notes, asks for approval or refuses. Code still decides `canSpray` and `bestWindow`.
- **Approval interrupt:** a write proposal pauses the graph; the human decision resumes it. A decision from the approvals lifecycle resumes the paused thread through an Inngest function (`action-resume`), once.
- **Postgres checkpoints:** the graph's state survives a restart; `/forget` removes a user's checkpoints.
- **Chat through the graph** (`MULTI_AGENT_CHAT`): text answers are checked (numbers, times, doses against tool results). The web chat shows stage events as a data part and an activity line (`checking`, `answering`).

## Stages
| Stage | PR | What it adds |
| --- | --- | --- |
| 3.0 | #125 | Hello graph (planner → tester → judge), human interrupt, decisions confirmed |
| 3.1 | #126 | Spray graph behind `MULTI_AGENT_SPRAY`, default off |
| 3.2 | #127 | Deterministic tester: numbers, times, doses and tool calls checked |
| 3.3 | #128 | Judge and retry loop with notes |
| 3.4 | #129 | Approval interrupt for write proposals |
| 3.5 | #130 | Postgres checkpointer and `/forget` scrub of checkpoints |
| 3.6a | #131 | Chat answers through the graph behind `MULTI_AGENT_CHAT` |
| 3.6b | #132 | Stage events as UI data parts |
| 3.6c | #133 | Activity line shows the graph stage |
| 3.6d | #134 | Resume from action decisions (`action-resume`) |
| 3.7 | this PR | Graph eval suite, judge refuses without retry on a skipped tool call, shared `runSprayCheckThroughGraph`, comparison, this report |

## Verification
- **Evals (mock, offline):** spray-check suite (flag off) 6/6 runs pass; graph suite (flag on) 6/6 runs pass. The two French cases per suite are skipped on mock (they need a real model). Details and the two divergences found in this stage: `docs/multi-agent-comparison.md`.
- **Unit and e2e:** 612 passed, 14 skipped (pre-existing skips). Typecheck and lint pass.
- **All mock evals:** every suite passes except one `rag` case, `mock recall@3` for `weather-conditions-for-spraying.md#temperature` (11/12). This stage does not touch the corpus, retrieval or the mock embeddings; I did not run that suite on `main` separately, so the cause is not confirmed.
- **Database tests on `agri_test`:** checkpointer restart, resume after restart, approvals run id. Pass.
- **Not verified:** real-model evals (`eval:real`) for either path; token cost per answer on a real model; the Langfuse trace of the graph path.
- **CI:** the repo's `CI` workflow is `disabled_manually`; the checks above ran locally.

## Open items (developer decisions)
1. **Flip the default** for `MULTI_AGENT_SPRAY` and `MULTI_AGENT_CHAT`. Recommended only after a real-model run of both suites (`eval:real` with suite `spray-check-graph`).
2. **Real-model comparison:** answers, retries, refusals and tokens per answer, copied into `docs/multi-agent-comparison.md`.
3. **Production write proposals:** no production path proposes a write through the graph yet, so the approval interrupt and resume are built but not used in production (open since 3.4).
4. **Checkpoint pruning:** checkpoints of spray requests grow without a prune job until the flag default flips (tech-debt row).
5. **Duplicate retry loop in `run.ts`:** remove after the flag default flips.
6. **Ukrainian city-name eval for the planner** and **eval-real case list** from 2.10: still open, as recorded in tech-debt.
7. **Time after resume:** the graph stores `now` as an ISO string; the tech-debt row was closed in 3.6d.

## Deviations from the plan
- The resume and approvals work targets the spray graph; the chat graph answers text only and has no approval node.
- The judge change in 3.7 removes the retry on a skipped `sprayWindow` call. The direct path never retried, so the two paths now agree; a retry could still repair that case, but it made the graph path answer an off-topic question differently.
