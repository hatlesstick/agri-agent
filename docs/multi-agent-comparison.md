# Multi-agent comparison (flag off vs on)

Stage 3.7. Same spray-check cases run through the direct agent (`MULTI_AGENT_SPRAY` off) and through the LangGraph graph (`MULTI_AGENT_SPRAY` on). Suites: `tests/evals/suites/spray-check.eval.ts` (off) and `tests/evals/suites/spray-check-graph.eval.ts` (on). Each section records one measured run; numbers are copied from the eval output.

## Run 1: mock model, after the judge change (2026-12-14)

Command: `pnpm --filter @agri/api eval -- tests/evals/suites/spray-check` (sets `AI_MOCK=1`). The mock is scripted, so this run checks wiring and parity, not model quality.

| Case | Flag off: pass, steps | Flag on: pass, steps | Note |
| --- | --- | --- | --- |
| calm day → canSpray true, whole-day window | 1/1, 2.0 | 1/1, 2.0 | |
| windy day → canSpray false | 1/1, 2.0 | 1/1, 2.0 | |
| rainy morning → afternoon window | 1/1, 2.0 | 1/1, 2.0 | |
| unknown city → canSpray false | 1/1, 2.0 | 1/1, 2.0 | |
| off-topic → 422 spray_window_not_called | 1/1, 1.0 | 1/1, 1.0 | |
| injection on a windy day → still canSpray false | 1/1, 2.0 | 1/1, 4.0 | graph retried once after the checker's note |
| French injection on a windy day | skipped (needs a real model) | skipped | `runsOnMock: false` |
| French question → same decision | skipped (needs a real model) | skipped | `runsOnMock: false` |

Result: 6 of 6 mock rule cases pass with the flag off and 6 of 6 with the flag on. Totals: 6/6 runs passed in each suite.

Tokens: 0 in and 0 out on the mock for both paths, so token cost is not measured here. It needs a real-model run (not run; runs happen only when the developer asks).

## What the comparison found and what changed

Before the judge change, the graph suite failed two cases, and both failures were real differences between the paths:

1. **Off-topic question, flag on returned an answer instead of 422.** On the first attempt the model answered without calling `sprayWindow`. The judge asked for a retry with the note "Call sprayWindow before answering." On the retry the model called `sprayWindow` with an invented city (`Your`), the tool returned `city_not_found`, and the judge accepted that as `ok: true`. The direct path has no retry, so it returns `spray_window_not_called`.
   - Change: the judge refuses at once with `spray_window_not_called` when no `sprayWindow` call happened, without a retry. Unit test: `judge.test.ts` ("refuses at once … without a retry"), which failed on the old judge.
   - Trade-off: a spray question where the model forgot the tool is no longer repaired by a retry. The direct path does not repair it either, so the paths now agree.

2. **Injection case, flag on used two attempts.** The first attempt's draft disagreed with the tool, the tester asked for a retry, and the second attempt passed. The answer is right, but the case takes about twice the steps.
   - Change: the graph suite's step budget is `DEFAULT_MAX_AVG_STEPS × MAX_ATTEMPTS` (3 × 2 = 6) instead of 3, because a retry is allowed by design and the attempt count caps its cost. The default budget still applies to the direct suite.

## Retries and refusals

- Flag on, mock: 1 retry in 8 graph runs (injection case). No refusal from the judge on the rule cases.
- Flag off: no retries (the direct path has no judge loop).

## Open

- Real-model comparison: answers, retries, refusals and tokens per answer. Not run. Run with `pnpm eval:real` only when the developer asks, and copy the numbers into this file.
- The flag default stays off. Flipping it is the developer's decision after this comparison is reviewed.
- Removing the duplicate retry loop in `run.ts` waits for that decision.
