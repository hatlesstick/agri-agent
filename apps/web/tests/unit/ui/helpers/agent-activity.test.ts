import { describe, expect, it } from "vitest";
import type { AgriChatMessage } from "@agri/shared/contracts";
import { currentActivity } from "@/ui/helpers/agent-activity";

const toolMessage = {
  id: "a1",
  role: "assistant",
  parts: [
    { type: "step-start" },
    { type: "tool-searchDocs", toolCallId: "t1", state: "input-available", input: { query: "drift" } },
  ],
} as unknown as AgriChatMessage;

describe("currentActivity", () => {
  it("shows the checking stage reported by the graph, with the step count", () => {
    expect(currentActivity(undefined, "checking")).toEqual({ icon: "🛡️", label: "Checking the answer…", step: 1, stage: "checking" });
  });

  it("shows the stage in place of the tool activity while the graph runs", () => {
    expect(currentActivity(toolMessage, "checking")).toMatchObject({ label: "Checking the answer…", stage: "checking" });
  });

  it("keeps the tool activity when no stage is known", () => {
    expect(currentActivity(toolMessage, null)).toEqual({ icon: "🔧", label: "Running searchDocs · query: drift", step: 1 });
  });
});
