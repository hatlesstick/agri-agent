import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import type { OAuthClientInformationFull } from "@modelcontextprotocol/sdk/shared/auth.js";
import { DATABASE, type DatabaseHandle } from "@/database";
import { mcpOAuthClients, mcpOAuthCodes, mcpOAuthGrants, mcpOAuthTokens } from "@/database/schema";
import type { CodeRow, McpGrant, McpOAuthPort, NewCode, NewToken, TokenKind, TokenRow } from "@/modules/identity/mcp-oauth/mcp-oauth.types";

function toCodeRow(row: typeof mcpOAuthCodes.$inferSelect): CodeRow {
  return {
    codeHash: row.codeHash,
    clientId: row.clientId,
    userId: row.userId,
    redirectUri: row.redirectUri,
    codeChallenge: row.codeChallenge,
    scopes: row.scopes,
    resource: row.resource,
    expiresAt: row.expiresAt,
    usedAt: row.usedAt,
  };
}

@Injectable()
export class McpOAuthRepository implements McpOAuthPort {
  constructor(@Inject(DATABASE) private readonly database: DatabaseHandle) {}

  async saveClient(client: OAuthClientInformationFull): Promise<void> {
    await this.database.get().insert(mcpOAuthClients).values({ clientId: client.client_id, metadata: client });
  }

  async findClient(clientId: string): Promise<OAuthClientInformationFull | undefined> {
    const [row] = await this.database.get().select().from(mcpOAuthClients).where(eq(mcpOAuthClients.clientId, clientId)).limit(1);
    return row ? (row.metadata as OAuthClientInformationFull) : undefined;
  }

  async saveCode(row: NewCode): Promise<void> {
    await this.database.get().insert(mcpOAuthCodes).values(row);
  }

  async findCode(codeHash: string, now: Date): Promise<CodeRow | undefined> {
    const [row] = await this.database
      .get()
      .select()
      .from(mcpOAuthCodes)
      .where(and(eq(mcpOAuthCodes.codeHash, codeHash), isNull(mcpOAuthCodes.usedAt), gt(mcpOAuthCodes.expiresAt, now)))
      .limit(1);
    return row ? toCodeRow(row) : undefined;
  }

  async consumeCode(codeHash: string, now: Date): Promise<CodeRow | undefined> {
    const [row] = await this.database
      .get()
      .update(mcpOAuthCodes)
      .set({ usedAt: now })
      .where(and(eq(mcpOAuthCodes.codeHash, codeHash), isNull(mcpOAuthCodes.usedAt), gt(mcpOAuthCodes.expiresAt, now)))
      .returning();
    return row ? toCodeRow(row) : undefined;
  }

  async saveToken(row: NewToken): Promise<void> {
    await this.database.get().insert(mcpOAuthTokens).values(row);
  }

  async findToken(tokenHash: string, kind: TokenKind, now: Date): Promise<TokenRow | undefined> {
    const [row] = await this.database
      .get()
      .select()
      .from(mcpOAuthTokens)
      .where(and(eq(mcpOAuthTokens.tokenHash, tokenHash), eq(mcpOAuthTokens.kind, kind), gt(mcpOAuthTokens.expiresAt, now)))
      .limit(1);
    if (!row) return undefined;
    return { ...row, kind: row.kind, revoked: row.revoked };
  }

  async revokeToken(tokenHash: string): Promise<void> {
    await this.database.get().update(mcpOAuthTokens).set({ revoked: true }).where(eq(mcpOAuthTokens.tokenHash, tokenHash));
  }

  async revokeFamily(userId: string, clientId: string): Promise<void> {
    await this.database
      .get()
      .update(mcpOAuthTokens)
      .set({ revoked: true })
      .where(and(eq(mcpOAuthTokens.userId, userId), eq(mcpOAuthTokens.clientId, clientId)));
  }

  async hasGrant(userId: string, clientId: string): Promise<boolean> {
    const [row] = await this.database
      .get()
      .select({ userId: mcpOAuthGrants.userId })
      .from(mcpOAuthGrants)
      .where(and(eq(mcpOAuthGrants.userId, userId), eq(mcpOAuthGrants.clientId, clientId)))
      .limit(1);
    return row !== undefined;
  }

  async saveGrant(userId: string, clientId: string): Promise<void> {
    await this.database.get().insert(mcpOAuthGrants).values({ userId, clientId }).onConflictDoNothing();
  }

  async listGrants(userId: string): Promise<McpGrant[]> {
    const rows = await this.database
      .get()
      .select({ clientId: mcpOAuthGrants.clientId, metadata: mcpOAuthClients.metadata, connectedAt: mcpOAuthGrants.createdAt })
      .from(mcpOAuthGrants)
      .innerJoin(mcpOAuthClients, eq(mcpOAuthClients.clientId, mcpOAuthGrants.clientId))
      .where(eq(mcpOAuthGrants.userId, userId))
      .orderBy(desc(mcpOAuthGrants.createdAt));
    return rows.map((row) => ({
      clientId: row.clientId,
      name: (row.metadata as { client_name?: string }).client_name ?? row.clientId,
      connectedAt: row.connectedAt,
    }));
  }

  async removeGrant(userId: string, clientId: string): Promise<boolean> {
    const deleted = await this.database
      .get()
      .delete(mcpOAuthGrants)
      .where(and(eq(mcpOAuthGrants.userId, userId), eq(mcpOAuthGrants.clientId, clientId)))
      .returning({ clientId: mcpOAuthGrants.clientId });
    return deleted.length > 0;
  }
}
