import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { fieldIdSchema } from "@agri/shared/contracts";

export function registerMcpPrompts(server: McpServer): void {
  server.registerPrompt(
    "check-spray-window",
    {
      title: "Check the spray window for a field",
      description: "Asks the agent to check whether one saved field can be sprayed on a day, using the sprayWindow tool.",
      argsSchema: {
        fieldId: fieldIdSchema,
        date: z.string().optional().describe("today, tomorrow, day_after_tomorrow or YYYY-MM-DD; defaults to today"),
      },
    },
    ({ fieldId, date }) => {
      const day = date ?? "today";
      return {
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `Can the field with id ${fieldId} be sprayed ${day}? Call sprayWindow with fieldId "${fieldId}" and date "${day}". Report canSpray, the best window and the reasons exactly as the tool returns them; do not change the decision.`,
            },
          },
        ],
      };
    },
  );
}
