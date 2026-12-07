import { Controller, Delete, Get, HttpCode, Inject, Param, UseGuards } from "@nestjs/common";
import { ApiResponse, ApiTags } from "@nestjs/swagger";
import { mcpConnectionsResponseSchema, revokeMcpKeysResponseSchema, type McpConnectionsResponse, type RevokeMcpKeysResponse } from "@agri/shared/contracts";
import { problem } from "@/common/errors";
import { ProxyAuthGuard } from "@/common/http";
import { ApiProblemResponses, openApiSchema } from "@/common/openapi";
import { McpConnectionsService } from "@/modules/identity/mcp-connections/McpConnectionsService";
import { CurrentUserId } from "@/modules/identity/session/current-user-id.decorator";
import { SessionGuard } from "@/modules/identity/session/SessionGuard";

@ApiTags("session")
@Controller("me/mcp")
@UseGuards(ProxyAuthGuard, SessionGuard)
export class McpConnectionsController {
  constructor(@Inject(McpConnectionsService) private readonly connections: McpConnectionsService) {}

  @Get()
  @ApiResponse({
    status: 200,
    description: "MCP clients the signed-in user has connected, and how many personal MCP keys exist.",
    content: { "application/json": { schema: openApiSchema(mcpConnectionsResponseSchema) } },
  })
  @ApiProblemResponses({ 403: ["forbidden"] })
  describe(@CurrentUserId() userId: string): Promise<McpConnectionsResponse> {
    return this.connections.describe(userId);
  }

  @Delete("clients/:clientId")
  @HttpCode(204)
  @ApiResponse({ status: 204, description: "The client's grant is removed and its tokens are revoked." })
  @ApiProblemResponses({ 403: ["forbidden"], 404: ["not_found"] })
  async disconnectClient(@CurrentUserId() userId: string, @Param("clientId") clientId: string): Promise<void> {
    if (!(await this.connections.disconnectClient(userId, clientId))) throw problem("not_found", 404);
  }

  @Delete("keys")
  @ApiResponse({
    status: 200,
    description: "Every personal MCP key of the user is revoked. Keys are shown once and cannot be listed.",
    content: { "application/json": { schema: openApiSchema(revokeMcpKeysResponseSchema) } },
  })
  @ApiProblemResponses({ 403: ["forbidden"] })
  revokeKeys(@CurrentUserId() userId: string): Promise<RevokeMcpKeysResponse> {
    return this.connections.revokeKeys(userId);
  }
}
