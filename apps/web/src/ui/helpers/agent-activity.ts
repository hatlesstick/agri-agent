import type { AgriChatMessage } from "@agri/shared/contracts";
import type { AgentStage } from "@agri/shared/contracts";
import { isToolPart, toolName, type ToolPart } from "@/ui/helpers/tool-parts";
import type { MessageKey } from "@/ui/i18n/uk";

export type Activity = { icon: string; label: string; step: number; stage?: AgentStage };

const STAGE_ACTIVITY: Record<AgentStage, { icon: string; label: string }> = {
  answering: { icon: "💭", label: "Thinking…" },
  checking: { icon: "🛡️", label: "Checking the answer…" },
};

const STAGE_LABEL_KEY: Record<AgentStage, MessageKey> = {
  answering: "chat.stage.answering",
  checking: "chat.stage.checking",
};

export function stageLabelKey(stage: AgentStage): MessageKey {
  return STAGE_LABEL_KEY[stage];
}

type MessagePart = AgriChatMessage["parts"][number];

export type StepSummary = { step: number; tools: Array<{ name: string; state: ToolPart["state"] }>; wroteText: boolean };

function formatInput(input: unknown): string {
  if (!input || typeof input !== "object") return "";
  return Object.entries(input)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(", ");
}

function countSteps(parts: MessagePart[]): number {
  return parts.filter((part) => part.type === "step-start").length;
}

export function currentActivity(message: AgriChatMessage | undefined, stage: AgentStage | null = null): Activity {
  if (stage) {
    const step = Math.max(1, countSteps(message?.parts ?? []));
    return { ...STAGE_ACTIVITY[stage], step, stage };
  }
  if (!message || message.role !== "assistant") return { icon: "💭", label: "Thinking…", step: 1 };

  const step = Math.max(1, countSteps(message.parts));
  const last = message.parts.findLast((part) => part.type !== "step-start" || part === message.parts.at(-1));
  if (!last || last.type === "step-start") return { icon: "💭", label: "Thinking…", step };

  if (isToolPart(last)) {
    const name = toolName(last);
    switch (last.state) {
      case "input-streaming":
        return { icon: "🔍", label: `Choosing a tool: ${name}…`, step };
      case "input-available":
        return { icon: "🔧", label: `Running ${name} · ${formatInput(last.input)}`, step };
      case "output-error":
        return { icon: "⚠️", label: `${name} failed, recovering…`, step };
      default:
        return { icon: "📊", label: `Analysing the ${name} result…`, step };
    }
  }

  if (last.type === "text") return { icon: "✍️", label: "Writing the answer…", step };
  return { icon: "💭", label: "Thinking…", step };
}

export function summarizeSteps(message: AgriChatMessage): StepSummary[] {
  const steps: StepSummary[] = [];
  for (const part of message.parts) {
    if (part.type === "step-start" || steps.length === 0) {
      steps.push({ step: steps.length + 1, tools: [], wroteText: false });
      if (part.type === "step-start") continue;
    }
    const current = steps[steps.length - 1];
    if (isToolPart(part)) current.tools.push({ name: toolName(part), state: part.state });
    if (part.type === "text" && part.text.trim()) current.wroteText = true;
  }
  return steps.filter((step) => step.tools.length > 0 || step.wroteText);
}
