import { Inject, Injectable } from "@nestjs/common";
import { IDENTITIES_REPOSITORY } from "@/modules/identity/identity.tokens";
import type { IdentitiesPort } from "@/modules/identity/identity.types";
import { hashMcpKey, looksLikeMcpKey, newMcpKey } from "@/modules/identity/mcp/mcp-keys";

@Injectable()
export class McpKeysService {
  constructor(@Inject(IDENTITIES_REPOSITORY) private readonly identities: IdentitiesPort) {}

  async issue(userId: string): Promise<string> {
    const key = newMcpKey();
    const attached = await this.identities.attach(userId, "mcp", hashMcpKey(key));
    if (!attached) throw new Error("mcp_key_collision");
    return key;
  }

  async resolve(presented: string): Promise<string | null> {
    if (!looksLikeMcpKey(presented)) return null;
    return this.identities.findUserId("mcp", hashMcpKey(presented));
  }

  async revoke(userId: string, key: string): Promise<boolean> {
    if (!looksLikeMcpKey(key)) return false;
    return this.identities.detach(userId, "mcp", hashMcpKey(key));
  }
}
