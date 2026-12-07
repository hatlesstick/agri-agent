import { Inject, Injectable } from "@nestjs/common";
import type { McpConnectionsResponse, RevokeMcpKeysResponse } from "@agri/shared/contracts";
import { IDENTITIES_REPOSITORY } from "@/modules/identity/identity.tokens";
import type { IdentitiesPort } from "@/modules/identity/identity.types";
import { MCP_OAUTH_REPOSITORY } from "@/modules/identity/mcp-oauth/mcp-oauth.tokens";
import type { McpOAuthPort } from "@/modules/identity/mcp-oauth/mcp-oauth.types";

@Injectable()
export class McpConnectionsService {
  constructor(
    @Inject(MCP_OAUTH_REPOSITORY) private readonly store: McpOAuthPort,
    @Inject(IDENTITIES_REPOSITORY) private readonly identities: IdentitiesPort,
  ) {}

  async describe(userId: string): Promise<McpConnectionsResponse> {
    const [grants, keyCount] = await Promise.all([this.store.listGrants(userId), this.identities.countProviderIdentities(userId, "mcp")]);
    return {
      clients: grants.map((grant) => ({ clientId: grant.clientId, name: grant.name, connectedAt: grant.connectedAt.toISOString() })),
      keyCount,
    };
  }

  async disconnectClient(userId: string, clientId: string): Promise<boolean> {
    const removed = await this.store.removeGrant(userId, clientId);
    if (!removed) return false;
    await this.store.revokeFamily(userId, clientId);
    return true;
  }

  async revokeKeys(userId: string): Promise<RevokeMcpKeysResponse> {
    return { revoked: await this.identities.detachAll(userId, "mcp") };
  }
}
