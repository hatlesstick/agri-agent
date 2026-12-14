import { Inject, Injectable, Logger } from "@nestjs/common";
import type { ServerResponse } from "node:http";
import { convertToModelMessages, createAgentUIStream, createUIMessageStream, pipeUIMessageStreamToResponse, type ModelMessage, type UIMessage } from "ai";
import { CHAT_LIMITS } from "@agri/shared";
import { AGENT_PORTS, AGENT_TIMEOUT_MS, buildChatGraph, chatErrorMessage, createAgriAgent, createChatAttemptRunner, SCREEN_REFUSAL, screenInput, type AgentPorts } from "@/modules/agent";
import { API_ENV } from "@/config/config.tokens";
import type { ApiEnv } from "@/config/api-env";
import { CLOCK, type Clock } from "@/common/clock";
import { dropBlockedHistory, latestUserText } from "@/modules/chat/validation/chat-request";
import type { ChatReplyInput } from "@/modules/chat/chat.types";
import { refusalStream } from "@/modules/chat/streams/refusal-stream";
import { EMPTY_ANSWER_FALLBACK, withEmptyAnswerFallback } from "@/modules/chat/streams/empty-answer-fallback";
import { withToolOutputGuard } from "@/modules/chat/streams/tool-output-guard";
import { UsageService, type TokenUsage } from "@/modules/usage";
import { ConversationsService } from "@/modules/conversations";
import { withAgentTrace } from "@/observability";

const isBlocked = (text: string) => screenInput(text).verdict === "block";

function latestUserParts(messages: ChatReplyInput["messages"]): unknown[] {
  return messages.findLast((message) => message.role === "user")?.parts ?? [];
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    @Inject(AGENT_PORTS) private readonly ports: AgentPorts,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(UsageService) private readonly usage: UsageService,
    @Inject(ConversationsService) private readonly conversations: ConversationsService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async streamReply({ userId, messages, conversationId, abortSignal }: ChatReplyInput, response: ServerResponse): Promise<void> {
    const screen = screenInput(latestUserText(messages));
    if (screen.verdict === "block") {
      this.logger.warn({ reason: screen.reason, userId }, "guardrail: chat input blocked");
      await pipeUIMessageStreamToResponse({ response, stream: refusalStream(SCREEN_REFUSAL) });
      return;
    }

    const now = this.clock();
    await this.usage.assertWithinDailyLimit(userId, now);
    if (conversationId) {
      await this.conversations.assertOwned(userId, conversationId);
      await this.conversations.recordUserMessage(userId, conversationId, latestUserParts(messages), now);
    }
    if (this.env.MULTI_AGENT_CHAT) {
      await this.replyThroughGraph({ userId, messages, conversationId, abortSignal, now }, response);
      return;
    }

    const stream = await createAgentUIStream({
      agent: createAgriAgent({ ports: this.ports }),
      uiMessages: dropBlockedHistory(messages, isBlocked),
      options: { now, userId },
      abortSignal,
      timeout: AGENT_TIMEOUT_MS,
      onError: chatErrorMessage,
      onEnd: ({ messages: finished }) => {
        const reply = finished.at(-1);
        if (conversationId && reply?.role === "assistant") {
          this.conversations
            .recordAssistantMessage(userId, conversationId, reply.parts, this.clock())
            .catch((error: unknown) => this.logger.warn({ userId, error: String(error) }, "chat: reply not saved to conversation"));
        }
      },
      onStepEnd: ({ usage }) => {
        const step: TokenUsage = { inputTokens: usage.inputTokens ?? 0, outputTokens: usage.outputTokens ?? 0 };
        this.usage.record(userId, now, step).catch((error: unknown) => this.logger.warn({ userId, error: String(error) }, "usage: step not recorded"));
      },
    });
    await withAgentTrace({ channel: "web", userId, sessionId: conversationId ?? undefined }, () =>
      pipeUIMessageStreamToResponse({ response, stream: withEmptyAnswerFallback(withToolOutputGuard(stream), EMPTY_ANSWER_FALLBACK) }),
    );
  }

  private async replyThroughGraph({ userId, messages, conversationId, abortSignal, now }: ChatGraphReply, response: ServerResponse): Promise<void> {
    await withAgentTrace({ channel: "web", userId, sessionId: conversationId ?? undefined }, () => {
      const stream = createUIMessageStream({
        onError: chatErrorMessage,
        execute: async ({ writer }) => {
          writer.write({ type: "start" });
          writer.write({ type: "start-step" });
          const answer = await this.runGraph({ userId, messages, conversationId, abortSignal, now }, (status) =>
            writer.write({ type: "data-agentStatus", data: status, transient: true }),
          );
          const id = "graph-answer";
          writer.write({ type: "text-start", id });
          writer.write({ type: "text-delta", id, delta: answer });
          writer.write({ type: "text-end", id });
          writer.write({ type: "finish-step" });
          writer.write({ type: "finish" });
        },
      });
      return pipeUIMessageStreamToResponse({ response, stream });
    });
  }

  private async runGraph(
    { userId, messages, conversationId, abortSignal, now }: ChatGraphReply,
    emitStatus: (status: { stage: string }) => void,
  ): Promise<string> {
    const history = await this.graphHistory(userId, messages, conversationId);
    const graph = buildChatGraph({ runAttempt: createChatAttemptRunner({ ports: this.ports, userId, abortSignal }) });
    let final = null as ChatGraphFinal | null;
    for await (const [mode, chunk] of await graph.stream({ history, now }, { streamMode: ["custom", "values"] })) {
      if (mode === "custom") emitStatus(chunk as { stage: string });
      else final = chunk as unknown as ChatGraphFinal;
    }
    if (final === null) throw new Error("chat graph finished without state");

    const answer = final.answer ?? EMPTY_ANSWER_FALLBACK;
    if (conversationId && final.answer !== null) {
      await this.conversations
        .recordAssistantMessage(userId, conversationId, [{ type: "text", text: answer }], this.clock())
        .catch((error: unknown) => this.logger.warn({ userId, error: String(error) }, "chat: graph reply not saved to conversation"));
    }
    await this.usage
      .record(userId, now, { inputTokens: final.trace.inputTokens, outputTokens: final.trace.outputTokens })
      .catch((error: unknown) => this.logger.warn({ userId, error: String(error) }, "usage: graph reply not recorded"));
    return answer;
  }

  private async graphHistory(userId: string, messages: UIMessage[], conversationId: string | null): Promise<ModelMessage[]> {
    if (conversationId) {
      const page = await this.conversations.listMessages(userId, conversationId, null);
      const stored = page.messages.slice(-CHAT_LIMITS.keepLastMessages).map(({ role, parts }) => ({ id: "", role, parts }) as unknown as UIMessage);
      return convertToModelMessages(dropBlockedHistory(stored, isBlocked));
    }
    return convertToModelMessages(dropBlockedHistory(messages, isBlocked));
  }
}

type ChatGraphFinal = { answer: string | null; trace: { inputTokens: number; outputTokens: number } };

type ChatGraphReply = { userId: string; messages: UIMessage[]; conversationId: string | null; abortSignal?: AbortSignal; now: Date };
