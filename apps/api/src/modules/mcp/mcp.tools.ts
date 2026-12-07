import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import {
  getWeatherInputSchema,
  searchDocsInputSchema,
  sprayOutlookInputSchema,
  sprayWindowInputSchema,
} from "@agri/shared/contracts";
import { getWeather, runSearchDocs, sprayOutlook, sprayWindow, type AgentPorts } from "@/modules/agent";

export type McpToolDeps = { ports: AgentPorts; now: () => Date };

function asToolResult<T extends object>(output: T): CallToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(output) }],
    structuredContent: output as Record<string, unknown>,
  };
}

export function registerMcpTools(server: McpServer, { ports, now }: McpToolDeps): void {
  server.registerTool(
    "getWeather",
    {
      description: "Hourly weather forecast for a city for the next 48 hours, in city-local time: temperature, wind, gusts, precipitation, humidity.",
      inputSchema: getWeatherInputSchema,
    },
    async (input) => asToolResult(await getWeather(input, { weather: ports.weather, now: now() })),
  );

  server.registerTool(
    "sprayWindow",
    {
      description:
        "Spray decision for one day in a city, computed by fixed rules on the hourly forecast. The result is final: report canSpray and the windows as given, never override them.",
      inputSchema: sprayWindowInputSchema,
    },
    async (input) => asToolResult(await sprayWindow(input, { weather: ports.weather, now: now() })),
  );

  server.registerTool(
    "sprayOutlook",
    {
      description: "Spray outlook for a city across the forecast days, computed by fixed rules. The result is final: report it, never override it.",
      inputSchema: sprayOutlookInputSchema,
    },
    async (input) => asToolResult(await sprayOutlook(input, { weather: ports.weather, now: now() })),
  );

  server.registerTool(
    "searchDocs",
    {
      description: "Search the spraying-practice knowledge base (drift, inversions, rainfastness, labels, buffer zones). Returns passages with their sources. Not for weather data.",
      inputSchema: searchDocsInputSchema,
    },
    async (input) => asToolResult(await runSearchDocs(input, { rag: ports.rag })),
  );
}
