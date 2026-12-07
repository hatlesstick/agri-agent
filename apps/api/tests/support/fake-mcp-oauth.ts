import type { OAuthClientInformationFull } from "@modelcontextprotocol/sdk/shared/auth.js";
import type { CodeRow, McpOAuthPort, NewCode, NewToken, TokenKind, TokenRow } from "@/modules/identity/mcp-oauth/mcp-oauth.types";

export function fakeMcpOAuthRepository(): McpOAuthPort & { codes: Map<string, CodeRow>; tokens: Map<string, TokenRow>; grants: Set<string> } {
  const clients = new Map<string, OAuthClientInformationFull>();
  const grants = new Set<string>();
  const codes = new Map<string, CodeRow>();
  const tokens = new Map<string, TokenRow>();
  return {
    codes,
    tokens,
    grants,
    async hasGrant(userId, clientId) {
      return grants.has(`${userId}:${clientId}`);
    },
    async saveGrant(userId, clientId) {
      grants.add(`${userId}:${clientId}`);
    },
    async listGrants(userId) {
      return [...grants]
        .filter((key) => key.startsWith(`${userId}:`))
        .map((key) => {
          const clientId = key.slice(userId.length + 1);
          return { clientId, name: String(clients.get(clientId)?.client_name ?? clientId), connectedAt: new Date(0) };
        });
    },
    async removeGrant(userId, clientId) {
      return grants.delete(`${userId}:${clientId}`);
    },
    async saveClient(client) {
      clients.set(client.client_id, client);
    },
    async findClient(clientId) {
      return clients.get(clientId);
    },
    async saveCode(row: NewCode) {
      codes.set(row.codeHash, { ...row, usedAt: null });
    },
    async findCode(codeHash, now) {
      const row = codes.get(codeHash);
      if (!row || row.usedAt || row.expiresAt <= now) return undefined;
      return row;
    },
    async consumeCode(codeHash, now) {
      const row = codes.get(codeHash);
      if (!row || row.usedAt || row.expiresAt <= now) return undefined;
      const used = { ...row, usedAt: now };
      codes.set(codeHash, used);
      return used;
    },
    async saveToken(row: NewToken) {
      tokens.set(row.tokenHash, { ...row, revoked: false });
    },
    async findToken(tokenHash, kind: TokenKind, now) {
      const row = tokens.get(tokenHash);
      if (!row || row.kind !== kind || row.expiresAt <= now) return undefined;
      return row;
    },
    async revokeToken(tokenHash) {
      const row = tokens.get(tokenHash);
      if (row) tokens.set(tokenHash, { ...row, revoked: true });
    },
    async revokeFamily(userId, clientId) {
      for (const [hash, row] of tokens) if (row.userId === userId && row.clientId === clientId) tokens.set(hash, { ...row, revoked: true });
    },
  };
}
