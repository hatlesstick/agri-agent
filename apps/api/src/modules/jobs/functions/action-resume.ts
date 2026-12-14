import { z } from "zod";
import { ACTION_DECIDED, type InngestClient } from "@/common/inngest";
import type { ApprovalAnswer } from "@/modules/agent";
import type { PendingActionsService } from "@/modules/approvals";

const decidedEventSchema = z.object({ userId: z.string().uuid(), actionId: z.string().uuid() });

export type ActionResumeDeps = {
  actions: Pick<PendingActionsService, "get">;
  resume: (input: { threadId: string; answer: ApprovalAnswer }) => Promise<{ resumed: boolean }>;
};

export function createActionResume(client: InngestClient, { actions, resume }: ActionResumeDeps) {
  return client.createFunction({ id: "action-resume", triggers: [{ event: ACTION_DECIDED }] }, async ({ event, step }) => {
    const { userId, actionId } = decidedEventSchema.parse(event.data);
    const thread = await step.run("load-action", async () => {
      const action = await actions.get(userId, actionId);
      if (!action?.runId) return null;
      return { threadId: action.runId, answer: action.status === "rejected" ? ("rejected" as const) : ("confirmed" as const) };
    });
    if (!thread) return { outcome: "no-thread" as const };
    const result = await step.run("resume-thread", () => resume(thread));
    return { outcome: result.resumed ? ("resumed" as const) : ("already-resumed" as const) };
  });
}
