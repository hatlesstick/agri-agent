import { createHash, randomBytes } from "node:crypto";

export const MCP_KEY_PREFIX = "agri_mcp_";

export function newMcpKey(): string {
  return `${MCP_KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
}

export function hashMcpKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function looksLikeMcpKey(value: string): boolean {
  return value.startsWith(MCP_KEY_PREFIX) && value.length > MCP_KEY_PREFIX.length;
}
