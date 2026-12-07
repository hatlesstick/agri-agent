import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it } from "vitest";
import { fakeRag, fakeWeather } from "@tests/support/fake-ports";
import type { AgentApprovalsPort, AgentFieldsPort } from "@/modules/agent";
import { registerMcpTools } from "@/modules/mcp/mcp.tools";

const USER_ID = randomUUID();
const FIELD_ID = randomUUID();

function fakeFields(): AgentFieldsPort & { ownerSeen: string[] } {
  const field = { id: FIELD_ID, name: "Wheat near Lyon", crop: "wheat", areaHa: "12.50", lat: 45.76, lon: 4.84, notes: null };
  const ownerSeen: string[] = [];
  return {
    ownerSeen,
    async list(userId) {
      ownerSeen.push(userId);
      return [field] as never;
    },
    async getById(userId, id) {
      ownerSeen.push(userId);
      return id === FIELD_ID ? (field as never) : null;
    },
  };
}

function fakeApprovals(): AgentApprovalsPort & { proposals: Array<Record<string, unknown>> } {
  const proposals: Array<Record<string, unknown>> = [];
  return {
    proposals,
    async propose(input) {
      proposals.push(input as unknown as Record<string, unknown>);
      return { id: randomUUID() } as never;
    },
  };
}

async function connect(fields: AgentFieldsPort, approvals: AgentApprovalsPort) {
  const server = new McpServer({ name: "agri-agent", version: "test" });
  registerMcpTools(server, {
    ports: { weather: fakeWeather({ error: "city_not_found" } as never), rag: fakeRag([]), fields, approvals },
    now: () => new Date("2026-11-11T08:30:00Z"),
    userId: USER_ID,
  });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: "test-client", version: "1" });
  await client.connect(clientTransport);
  return { client, close: async () => { await client.close(); await server.close(); } };
}

describe("MCP field tools", () => {
  it("lists only the signed-in user's fields", async () => {
    const fields = fakeFields();
    const session = await connect(fields, fakeApprovals());
    const result = await session.client.callTool({ name: "listFields", arguments: {} });
    expect(result.structuredContent).toMatchObject({ fields: [{ id: FIELD_ID, name: "Wheat near Lyon" }] });
    expect(fields.ownerSeen).toEqual([USER_ID]);
    await session.close();
  });

  it("proposes a save through approvals on the mcp channel and changes nothing itself", async () => {
    const approvals = fakeApprovals();
    const session = await connect(fakeFields(), approvals);
    const result = await session.client.callTool({ name: "proposeSaveField", arguments: { name: "Barley", crop: "barley", lat: 50, lon: 25, areaHa: "4.00" } });
    expect(result.structuredContent).toMatchObject({ status: "awaiting_confirmation" });
    expect(approvals.proposals).toHaveLength(1);
    expect(approvals.proposals[0]).toMatchObject({ userId: USER_ID, channel: "mcp", type: "field.save" });
    await session.close();
  });

  it("refuses to propose a change to a field the user does not own", async () => {
    const approvals = fakeApprovals();
    const session = await connect(fakeFields(), approvals);
    const result = await session.client.callTool({ name: "proposeDeleteField", arguments: { id: randomUUID() } });
    expect(result.structuredContent).toEqual({ error: "field_not_found" });
    expect(approvals.proposals).toHaveLength(0);
    await session.close();
  });
});
