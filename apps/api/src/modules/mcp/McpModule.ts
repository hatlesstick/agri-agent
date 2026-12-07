import { Module } from "@nestjs/common";
import { AgentModule } from "@/modules/agent";
import { IdentityModule } from "@/modules/identity";
import { McpController } from "@/modules/mcp/McpController";
import { McpService } from "@/modules/mcp/McpService";

@Module({
  imports: [AgentModule, IdentityModule],
  controllers: [McpController],
  providers: [McpService],
})
export class McpModule {}
