import { Inject, Injectable } from "@nestjs/common";
import { InvalidTokenError } from "@modelcontextprotocol/sdk/server/auth/errors.js";
import type { OAuthTokenVerifier } from "@modelcontextprotocol/sdk/server/auth/provider.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { McpKeysService } from "@/modules/identity";
import { MCP_KEY_PREFIX } from "@/modules/identity/mcp/mcp-keys";
import { McpOAuthProvider } from "@/modules/mcp/oauth/McpOAuthProvider";

const CLI_KEY_CHECK_SECONDS = 60;

@Injectable()
export class McpTokenVerifier implements OAuthTokenVerifier {
  constructor(
    @Inject(McpOAuthProvider) private readonly oauth: McpOAuthProvider,
    @Inject(McpKeysService) private readonly keys: McpKeysService,
  ) {}

  async verifyAccessToken(token: string): Promise<AuthInfo> {
    if (token.startsWith(MCP_KEY_PREFIX)) {
      const userId = await this.keys.resolve(token);
      if (!userId) throw new InvalidTokenError("Invalid or expired token");
      return { token, clientId: "cli-key", scopes: [], expiresAt: Math.floor(Date.now() / 1000) + CLI_KEY_CHECK_SECONDS, extra: { userId } };
    }
    return this.oauth.verifyAccessToken(token);
  }
}
