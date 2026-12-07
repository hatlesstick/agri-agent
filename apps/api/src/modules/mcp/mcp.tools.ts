import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getWeatherInputSchema, searchDocsInputSchema, sprayOutlookInputSchema, sprayWindowInputSchema } from "@agri/shared/contracts";
import { getWeather, runSearchDocs, sprayOutlook, sprayWindow, type AgentPorts } from "@/modules/agent";
import { registerFieldTools } from "@/modules/mcp/mcp.field-tools";
import { asToolResult } from "@/modules/mcp/mcp.result";

export type McpToolDeps = { ports: AgentPorts; now: () => Date; userId: string };

export function registerMcpTools(server: McpServer, { ports, now, userId }: McpToolDeps): void {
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
        "Spray decision for one day, for a city or for a saved field (fieldId from listFields), computed by fixed rules on the hourly forecast. The result is final: report canSpray and the windows as given, never override them.",
      inputSchema: sprayWindowInputSchema,
    },
    async (input) => asToolResult(await sprayWindow(input, { weather: ports.weather, fields: ports.fields, userId, now: now() })),
  );

  server.registerTool(
    "sprayOutlook",
    {
      description:
        "Spray outlook across the forecast days, for a city or for a saved field (fieldId from listFields), computed by fixed rules. The result is final: report it, never override it.",
      inputSchema: sprayOutlookInputSchema,
    },
    async (input) => asToolResult(await sprayOutlook(input, { weather: ports.weather, fields: ports.fields, userId, now: now() })),
  );

  server.registerTool(
    "searchDocs",
    {
      description: "Search the spraying-practice knowledge base (drift, inversions, rainfastness, labels, buffer zones). Returns passages with their sources. Not for weather data.",
      inputSchema: searchDocsInputSchema,
    },
    async (input) => asToolResult(await runSearchDocs(input, { rag: ports.rag })),
  );

  if (ports.fields && ports.approvals) {
    registerFieldTools(server, { userId, fields: ports.fields, approvals: ports.approvals, now });
  }
}
