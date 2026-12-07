import { Inject, Injectable } from "@nestjs/common";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import { AGENT_PORTS, type AgentPorts } from "@/modules/agent";
import { registerMcpTools } from "@/modules/mcp/mcp.tools";
import { registerMcpResources } from "@/modules/mcp/mcp.resources";
import { registerMcpPrompts } from "@/modules/mcp/mcp.prompts";
import { DOCS_CORPUS, type DocsCorpusPort } from "@/modules/rag";

export const MCP_SERVER_INFO = { name: "agri-agent", version: "0.1.0" } as const;

@Injectable()
export class McpService {
  constructor(
    @Inject(AGENT_PORTS) private readonly ports: AgentPorts,
    @Inject(DOCS_CORPUS) private readonly docs: DocsCorpusPort,
  ) {}

  createServer(userId: string): McpServer {
    const server = new McpServer(MCP_SERVER_INFO);
    registerMcpTools(server, { ports: this.ports, now: () => new Date(), userId });
    registerMcpResources(server, { userId, fields: this.ports.fields, docs: this.docs });
    registerMcpPrompts(server);
    return server;
  }

  async handle(req: IncomingMessage, res: ServerResponse, body: unknown, userId: string): Promise<void> {
    const server = this.createServer(userId);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  }
}
