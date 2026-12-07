import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it } from "vitest";
import { fakeRag, fakeWeather } from "@tests/support/fake-ports";
import { registerMcpTools } from "@/modules/mcp/mcp.tools";

async function connect(ports: { weather: ReturnType<typeof fakeWeather>; rag: ReturnType<typeof fakeRag> }) {
  const userId = "00000000-0000-4000-8000-000000000001";
  const server = new McpServer({ name: "agri-agent", version: "test" });
  registerMcpTools(server, { ports: { weather: ports.weather, rag: ports.rag }, now: () => new Date("2026-11-11T08:30:00Z"), userId });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: "test-client", version: "1" });
  await client.connect(clientTransport);
  return { client, close: async () => { await client.close(); await server.close(); } };
}

describe("MCP tools", () => {
  it("exposes the read-only agent tools and nothing else", async () => {
    const session = await connect({ weather: fakeWeather({ error: "city_not_found" } as never), rag: fakeRag([]) });
    const { tools } = await session.client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(["getWeather", "searchDocs", "sprayOutlook", "sprayWindow"]);
    await session.close();
  });

  it("returns the same structured result the agent tool would return", async () => {
    const weather = fakeWeather({ error: "city_not_found" } as never);
    const session = await connect({ weather, rag: fakeRag([]) });
    const result = await session.client.callTool({ name: "getWeather", arguments: { city: "Atlantis" } });
    expect(result.structuredContent).toEqual({ error: "city_not_found" });
    expect(weather.calls).toEqual(["Atlantis"]);
    await session.close();
  });

  it("searchDocs returns the search error as data when retrieval is unavailable", async () => {
    const session = await connect({ weather: fakeWeather({ error: "city_not_found" } as never), rag: fakeRag(new Error("db down")) });
    const result = await session.client.callTool({ name: "searchDocs", arguments: { query: "drift" } });
    expect(result.structuredContent).toEqual({ error: "search_unavailable" });
    await session.close();
  });
});
