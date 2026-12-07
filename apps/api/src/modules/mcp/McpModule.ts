import { Module } from "@nestjs/common";
import { AgentModule } from "@/modules/agent";
import { IdentityModule } from "@/modules/identity";
import { McpController } from "@/modules/mcp/McpController";
import { McpService } from "@/modules/mcp/McpService";
import { McpOAuthController } from "@/modules/mcp/oauth/McpOAuthController";
import { McpConsentController } from "@/modules/mcp/oauth/McpConsentController";
import { McpOAuthProvider } from "@/modules/mcp/oauth/McpOAuthProvider";
import { McpOAuthRepository } from "@/modules/mcp/oauth/repositories/McpOAuthRepository";
import { MCP_OAUTH_REPOSITORY } from "@/modules/mcp/oauth/mcp-oauth.tokens";

@Module({
  imports: [AgentModule, IdentityModule],
  controllers: [McpController, McpOAuthController, McpConsentController],
  providers: [McpService, McpOAuthProvider, { provide: MCP_OAUTH_REPOSITORY, useClass: McpOAuthRepository }],
})
export class McpModule {}
