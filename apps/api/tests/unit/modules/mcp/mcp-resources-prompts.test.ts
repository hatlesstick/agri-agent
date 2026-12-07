import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";
import type { AgentFieldsPort } from "@/modules/agent";
import type { DocsRepository } from "@/modules/rag";
import { registerMcpPrompts } from "@/modules/mcp/mcp.prompts";
import { registerMcpResources } from "@/modules/mcp/mcp.resources";

const USER = "00000000-0000-4000-8000-000000000001";
const FIELD_ID = "22222222-2222-4222-8222-222222222222";

const LYON_FIELD = { id: FIELD_ID, name: "Lyon wheat", crop: "wheat", lat: 45.76, lon: 4.84, areaHa: 12.5, notes: null };

function fakeDocs(): DocsRepository {
  return { readCorpusDocuments: () => [{ fileName: "spray-drift.md", markdown: "# Spray drift" }] } as unknown as DocsRepository;
}

async function connect(options: { fields?: AgentFieldsPort }) {
  const server = new McpServer({ name: "agri-agent", version: "test" });
  registerMcpResources(server, { userId: USER, fields: options.fields, docs: fakeDocs() });
  registerMcpPrompts(server);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: "test-client", version: "1" });
  await client.connect(clientTransport);
  return { client, close: async () => { await client.close(); await server.close(); } };
}

describe("MCP resources and prompts", () => {
  it("lists the user's fields and the knowledge base documents as resources", async () => {
    const session = await connect({ fields: { list: vi.fn(async () => [LYON_FIELD]) } as unknown as AgentFieldsPort });
    const { resources } = await session.client.listResources();
    expect(resources.map((resource) => resource.uri)).toContain("agri://fields");
    const { resourceTemplates } = await session.client.listResourceTemplates();
    expect(resourceTemplates.map((template) => template.uriTemplate)).toEqual(["agri://docs/{file}"]);
    await session.close();
  });

  it("reads the signed-in user's fields for that user only", async () => {
    const list = vi.fn(async () => [LYON_FIELD]);
    const session = await connect({ fields: { list } as unknown as AgentFieldsPort });
    const result = await session.client.readResource({ uri: "agri://fields" });
    const text = (result.contents[0] as { text: string }).text;
    expect(JSON.parse(text)).toEqual({ fields: [LYON_FIELD] });
    expect(list).toHaveBeenCalledWith(USER);
    await session.close();
  });

  it("omits the fields resource when there is no fields port", async () => {
    const session = await connect({});
    const { resources } = await session.client.listResources();
    expect(resources.map((resource) => resource.uri)).not.toContain("agri://fields");
    await session.close();
  });

  it("reads a corpus document by file name", async () => {
    const session = await connect({});
    const result = await session.client.readResource({ uri: "agri://docs/spray-drift.md" });
    expect(result.contents[0]).toMatchObject({ mimeType: "text/markdown", text: "# Spray drift" });
    await session.close();
  });

  it("refuses a document that is not in the corpus", async () => {
    const session = await connect({});
    await expect(session.client.readResource({ uri: "agri://docs/../secrets.md" })).rejects.toThrow();
    await expect(session.client.readResource({ uri: "agri://docs/missing.md" })).rejects.toThrow("document_not_found");
    await session.close();
  });

  it("offers the check-spray-window prompt that points at sprayWindow for the field", async () => {
    const session = await connect({});
    const { prompts } = await session.client.listPrompts();
    expect(prompts.map((prompt) => prompt.name)).toEqual(["check-spray-window"]);
    const prompt = await session.client.getPrompt({ name: "check-spray-window", arguments: { fieldId: FIELD_ID, date: "tomorrow" } });
    const text = (prompt.messages[0]?.content as { text: string }).text;
    expect(text).toContain(`fieldId "${FIELD_ID}"`);
    expect(text).toContain('date "tomorrow"');
    expect(text).toContain("do not change the decision");
    await session.close();
  });
});
