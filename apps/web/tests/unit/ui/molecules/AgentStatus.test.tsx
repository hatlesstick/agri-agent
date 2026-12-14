import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AgentStatus } from "@/ui/molecules/AgentStatus";
import { currentActivity } from "@/ui/helpers/agent-activity";

describe("AgentStatus", () => {
  it("shows the translated label of a graph stage", () => {
    render(<AgentStatus activity={currentActivity(undefined, "checking")} startedAt={Date.now()} />);

    expect(screen.getByRole("status").textContent).toContain("Перевіряю відповідь…");
  });

  it("shows the activity label when no stage is set", () => {
    render(<AgentStatus activity={currentActivity(undefined)} startedAt={Date.now()} />);

    expect(screen.getByRole("status").textContent).toContain("Thinking…");
  });
});
