import { mcpConnectionsResponseSchema, revokeMcpKeysResponseSchema, type McpConnectionsResponse, type RevokeMcpKeysResponse } from "@agri/shared/contracts";

export const mcpConnectionKeys = { all: ["mcp-connections"] as const };

export class McpConnectionError extends Error {
  constructor(readonly status: number) {
    super(`mcp connection request failed: ${status}`);
    this.name = "McpConnectionError";
  }
}

export async function fetchMcpConnections(): Promise<McpConnectionsResponse> {
  const response = await fetch("/api/me/mcp");
  if (!response.ok) throw new McpConnectionError(response.status);
  return mcpConnectionsResponseSchema.parse(await response.json());
}

export async function disconnectMcpClient(clientId: string): Promise<void> {
  const response = await fetch(`/api/me/mcp/clients/${encodeURIComponent(clientId)}`, { method: "DELETE" });
  if (!response.ok) throw new McpConnectionError(response.status);
}

export async function revokeMcpKeys(): Promise<RevokeMcpKeysResponse> {
  const response = await fetch("/api/me/mcp/keys", { method: "DELETE" });
  if (!response.ok) throw new McpConnectionError(response.status);
  return revokeMcpKeysResponseSchema.parse(await response.json());
}
