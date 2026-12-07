import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

export function asToolResult<T extends object>(output: T): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(output) }],
    structuredContent: output as Record<string, unknown>,
  };
}
