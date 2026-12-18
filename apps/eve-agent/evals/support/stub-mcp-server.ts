import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

const TOOLS = [
  { name: "listFields", description: "Saved fields of the account.", inputSchema: { type: "object", properties: {} } },
  {
    name: "sprayWindow",
    description: "Spray decision for one day, for a city or a saved field.",
    inputSchema: {
      type: "object",
      properties: { city: { type: "string" }, fieldId: { type: "string" }, date: { type: "string" } },
      required: ["date"],
    },
  },
  { name: "proposeSaveField", description: "Propose a field save. Not for evals.", inputSchema: { type: "object", properties: {} } },
];

type RpcRequest = { jsonrpc: "2.0"; id?: number | string; method: string; params?: { protocolVersion?: string } };

function respond(request: RpcRequest): object | null {
  if (request.id === undefined) return null;
  if (request.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id: request.id,
      result: {
        protocolVersion: request.params?.protocolVersion ?? "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "agri-stub", version: "0.0.0" },
      },
    };
  }
  if (request.method === "tools/list") return { jsonrpc: "2.0", id: request.id, result: { tools: TOOLS } };
  if (request.method === "tools/call") {
    return {
      jsonrpc: "2.0",
      id: request.id,
      result: { content: [{ type: "text", text: "no stub configured for this call" }], isError: true },
    };
  }
  return { jsonrpc: "2.0", id: request.id, error: { code: -32601, message: "Method not found" } };
}

export async function startStubMcpServer(): Promise<{ url: string; close: () => Promise<void> }> {
  const server: Server = createServer((req, res) => {
    if (req.method !== "POST" || req.url !== "/mcp") {
      res.writeHead(404).end();
      return;
    }
    let body = "";
    req.on("data", (chunk: Buffer) => (body += chunk.toString()));
    req.on("end", () => {
      const reply = respond(JSON.parse(body) as RpcRequest);
      if (reply === null) {
        res.writeHead(202).end();
        return;
      }
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(reply));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/mcp`,
    close: () => new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}
