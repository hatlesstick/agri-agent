import { Module } from "@nestjs/common";
import { AgentModule } from "@/modules/agent";
import { IdentityModule } from "@/modules/identity";
import { McpController } from "@/modules/mcp/McpController";
import { McpService } from "@/modules/mcp/McpService";
import { McpOAuthController } from "@/modules/mcp/oauth/McpOAuthController";
import { McpOAuthProvider } from "@/modules/mcp/oauth/McpOAuthProvider";
import { McpTokenVerifier } from "@/modules/mcp/oauth/McpTokenVerifier";
import { McpConsentController } from "@/modules/mcp/oauth/McpConsentController";

@Module({
  imports: [AgentModule, IdentityModule],
  controllers: [McpController, McpOAuthController, McpConsentController],
  providers: [McpService, McpOAuthProvider, McpTokenVerifier],
})
export class McpModule {}
