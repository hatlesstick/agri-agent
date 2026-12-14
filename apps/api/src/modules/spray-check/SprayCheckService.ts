import { Inject, Injectable, Logger } from "@nestjs/common";
import { AGENT_PORTS, buildSprayGraph, runSprayCheck, screenInput, type AgentPorts } from "@/modules/agent";
import { API_ENV } from "@/config/config.tokens";
import type { ApiEnv } from "@/config/api-env";
import { CLOCK, type Clock } from "@/common/clock";
import { withAgentTrace } from "@/observability";
import type { SprayCheckInput, SprayCheckOutcome } from "@/modules/spray-check/spray-check.types";

@Injectable()
export class SprayCheckService {
  private readonly logger = new Logger(SprayCheckService.name);

  constructor(
    @Inject(AGENT_PORTS) private readonly ports: AgentPorts,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async check({ question, abortSignal }: SprayCheckInput): Promise<SprayCheckOutcome> {
    const screen = screenInput(question);
    if (screen.verdict === "block") {
      this.logger.warn({ reason: screen.reason }, "guardrail: spray-check input blocked");
      return { ok: false, error: "blocked_input" };
    }
    return withAgentTrace({ channel: "web" }, () => (this.env.MULTI_AGENT_SPRAY ? this.checkThroughGraph(question, abortSignal) : this.checkDirectly(question, abortSignal)));
  }

  private checkDirectly(question: string, abortSignal: AbortSignal | undefined): Promise<SprayCheckOutcome> {
    return runSprayCheck({ question, abortSignal, ports: this.ports, now: this.clock() });
  }

  private async checkThroughGraph(question: string, abortSignal: AbortSignal | undefined): Promise<SprayCheckOutcome> {
    const graph = buildSprayGraph({ runAgent: ({ question: text, now }) => runSprayCheck({ question: text, abortSignal, ports: this.ports, now }) });
    const state = await graph.invoke({ question, now: this.clock() });
    if (state.outcome === null) throw new Error("spray graph finished without an outcome");
    return state.outcome;
  }
}
