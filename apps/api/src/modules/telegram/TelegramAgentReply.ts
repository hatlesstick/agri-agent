import { Inject, Injectable } from "@nestjs/common";
import { AGENT_PORTS, AGENT_TIMEOUT_MS, createAgriAgent, SCREEN_REFUSAL, screenInput, type AgentPorts } from "@/modules/agent";
import { ProblemException } from "@/common/errors";
import { ConversationsService } from "@/modules/conversations";
import { UsageService, type TokenUsage } from "@/modules/usage";
import { withAgentTrace } from "@/observability";

const LIMIT_REACHED = "Ліміт запитів на сьогодні вичерпано. Спробуйте завтра.";
const EMPTY_REPLY = "Не вдалося сформулювати відповідь. Спробуйте ще раз.";

@Injectable()
export class TelegramAgentReply {
  constructor(
    @Inject(AGENT_PORTS) private readonly ports: AgentPorts,
    @Inject(UsageService) private readonly usage: UsageService,
    @Inject(ConversationsService) private readonly conversations: ConversationsService,
  ) {}

  async answer({ userId, conversationId, text, now }: { userId: string; conversationId: string; text: string; now: Date }): Promise<string> {
    if (screenInput(text).verdict === "block") return SCREEN_REFUSAL;
    try {
      await this.usage.assertWithinDailyLimit(userId, now);
    } catch (error) {
      if (error instanceof ProblemException) return LIMIT_REACHED;
      throw error;
    }
    const spent: TokenUsage = { inputTokens: 0, outputTokens: 0 };
    const agent = createAgriAgent({ ports: this.ports, telemetryFunctionId: "telegram" });
    let replyText: string;
    try {
      const result = await withAgentTrace({ channel: "telegram", userId, sessionId: conversationId }, () =>
        agent.generate({
          messages: [{ role: "user", content: text }],
          options: { now, userId },
          timeout: AGENT_TIMEOUT_MS,
          onStepEnd: ({ usage }) => {
            spent.inputTokens += usage.inputTokens ?? 0;
            spent.outputTokens += usage.outputTokens ?? 0;
          },
        }),
      );
      replyText = result.text;
    } finally {
      await this.usage.record(userId, now, spent);
    }
    const reply = replyText.trim() || EMPTY_REPLY;
    await this.conversations.recordUserMessage(userId, conversationId, [{ type: "text", text }], now);
    await this.conversations.recordAssistantMessage(userId, conversationId, [{ type: "text", text: reply }], now);
    return reply;
  }
}
