import { Module } from "@nestjs/common";
import { AgentModule } from "@/modules/agent";
import { McpController } from "@/modules/mcp/McpController";
import { McpService } from "@/modules/mcp/McpService";

@Module({
  imports: [AgentModule],
  controllers: [McpController],
  providers: [McpService],
})
export class McpModule {}
