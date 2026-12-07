import { ErrorCode, McpError } from "@modelcontextprotocol/sdk/types.js";
import { ResourceTemplate, type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AgentFieldsPort } from "@/modules/agent";
import type { DocsCorpusPort } from "@/modules/rag";

export const CORPUS_URI_PREFIX = "agri://docs/";

export type McpResourceDeps = { userId: string; fields?: AgentFieldsPort; docs: DocsCorpusPort };

export function registerMcpResources(server: McpServer, { userId, fields, docs }: McpResourceDeps): void {
  if (fields) {
    server.registerResource(
      "fields",
      "agri://fields",
      {
        title: "My fields",
        description: "The signed-in user's saved fields: id, name, crop, coordinates, area and notes.",
        mimeType: "application/json",
      },
      async (uri) => {
        const rows = await fields.list(userId);
        const body = rows.map((field) => ({ id: field.id, name: field.name, crop: field.crop, lat: field.lat, lon: field.lon, areaHa: field.areaHa, notes: field.notes }));
        return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify({ fields: body }) }] };
      },
    );
  }

  server.registerResource(
    "docs",
    new ResourceTemplate(`${CORPUS_URI_PREFIX}{file}`, {
      list: () => ({
        resources: docs.readCorpusDocuments().map((document) => ({
          uri: `${CORPUS_URI_PREFIX}${document.fileName}`,
          name: document.fileName,
          mimeType: "text/markdown",
        })),
      }),
    }),
    {
      title: "Spraying knowledge base",
      description: "Curated spraying-practice documents with their sources. Public to every client; not user data.",
      mimeType: "text/markdown",
    },
    async (uri, variables) => {
      const file = String(variables.file);
      const document = docs.readCorpusDocuments().find((candidate) => candidate.fileName === file);
      if (!document) throw new McpError(ErrorCode.InvalidParams, "document_not_found");
      return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: document.markdown }] };
    },
  );
}
