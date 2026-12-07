import { describe, expect, it } from "vitest";
import { agentTraceParams, withAgentTrace } from "@/observability/telemetry/agent-trace";

describe("agent trace attributes", () => {
  it("maps the channel, user and conversation onto Langfuse trace fields", () => {
    expect(agentTraceParams({ channel: "telegram", userId: "u1", sessionId: "c1" }, "run-1")).toEqual({
      userId: "u1",
      sessionId: "c1",
      tags: ["telegram"],
      metadata: { run_id: "run-1", channel: "telegram" },
    });
  });

  it("leaves the user and session out when the caller has none", () => {
    expect(agentTraceParams({ channel: "web" }, "run-2")).toEqual({ userId: undefined, sessionId: undefined, tags: ["web"], metadata: { run_id: "run-2", channel: "web" } });
  });
});

describe("withAgentTrace", () => {
  it("returns the result of the wrapped call", async () => {
    await expect(withAgentTrace({ channel: "web", userId: "u1" }, async () => 42)).resolves.toBe(42);
  });

  it("propagates a rejection from the wrapped call", async () => {
    await expect(withAgentTrace({ channel: "web" }, async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
  });
});
