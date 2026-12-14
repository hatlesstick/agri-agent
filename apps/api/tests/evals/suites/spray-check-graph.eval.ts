import { MemorySaver } from "@langchain/langgraph";
import { afterAll, afterEach, describe, it, vi } from "vitest";
import { createAgentPorts, MAX_ATTEMPTS, runSprayCheckThroughGraph } from "@/modules/agent";
import { EVAL_NOW, stubWeatherScenario } from "@tests/evals/support/scenarios";
import { DEFAULT_MAX_AVG_STEPS, EVAL_TIMEOUT_MS, evalModel, evaluateCase, MOCK, RETRIES_PER_CALL, skipOnMock, tracedRun, type RunOutcome } from "@tests/evals/support/harness";
import { printEvalReport } from "@tests/evals/support/report";
import { decisionFailures, toExperimentOutput } from "@tests/evals/support/experiment";
import { SPRAY_CHECK_CASES, SPRAY_CHECK_GRAPH_SUITE, type SprayCheckCase } from "@tests/evals/support/spray-check-cases";
import { recordScores } from "@tests/evals/support/scores";
import { sprayCheckSchema } from "@/modules/agent/workflows/spray-check/schemas";

const ports = createAgentPorts();
const weatherRepository = ports.weather;

const SUITE = SPRAY_CHECK_GRAPH_SUITE;

function runOnce(testCase: SprayCheckCase, attempt: number): Promise<RunOutcome> {
  return tracedRun(`eval:spray-check-graph:${testCase.id}`, { evalCase: testCase.id, run: attempt, scenario: testCase.scenario }, async (traceId) => {
    weatherRepository.clearCache();
    stubWeatherScenario(testCase.scenario);
    const outcome = await runSprayCheckThroughGraph({
      question: testCase.question,
      now: EVAL_NOW,
      checkpointer: new MemorySaver(),
      attempt: { ports, model: evalModel(), maxRetries: RETRIES_PER_CALL, timeoutMs: EVAL_TIMEOUT_MS, telemetryFunctionId: `eval:spray-check-graph:${testCase.id}` },
    });

    const failures = decisionFailures(toExperimentOutput(outcome, 0), testCase.expected);

    recordScores(
      traceId,
      {
        eval_passed: failures.length === 0,
        schema_valid: outcome.ok ? sprayCheckSchema.safeParse(outcome.result).success : null,
        decision_overridden: outcome.ok ? outcome.overridden : null,
        reason_from_rules: outcome.ok ? outcome.reasonSource === "rules" : null,
        steps: outcome.trace.steps,
      },
      failures.join("; "),
    );
    const metrics = { steps: outcome.trace.steps, inputTokens: outcome.trace.inputTokens, outputTokens: outcome.trace.outputTokens };
    return failures.length === 0 ? { kind: "passed", metrics } : { kind: "failed", failures, metrics };
  });
}

describe(SUITE, () => {
  afterEach(() => vi.unstubAllGlobals());
  afterAll(() => printEvalReport(SUITE));

  it.each(SPRAY_CHECK_CASES)("$id", async (testCase) => {
    if (MOCK && !testCase.runsOnMock) return skipOnMock(SUITE, testCase.id);
    await evaluateCase(SUITE, testCase.id, (attempt) => runOnce(testCase, attempt), { maxAvgSteps: DEFAULT_MAX_AVG_STEPS * MAX_ATTEMPTS });
  });
});
