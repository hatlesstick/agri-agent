import { Controller, Delete, Get, Inject, NotFoundException, Post, Req, Res, type RawBodyRequest } from "@nestjs/common";
import type { Request, Response } from "express";
import { requireBearerAuth } from "@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js";
import { API_ENV, type ApiEnv } from "@/config";
import { McpService } from "@/modules/mcp/McpService";
import { McpTokenVerifier } from "@/modules/mcp/oauth/McpTokenVerifier";

@Controller("mcp")
export class McpController {
  private readonly bearer;

  constructor(
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(McpService) private readonly mcp: McpService,
    @Inject(McpTokenVerifier) private readonly verifier: McpTokenVerifier,
  ) {
    this.bearer = requireBearerAuth({
      verifier,
      resourceMetadataUrl: env.PUBLIC_APP_ORIGIN ? `${env.PUBLIC_APP_ORIGIN.replace(/\/$/, "")}/.well-known/oauth-protected-resource` : undefined,
    });
  }

  @Post()
  async post(@Req() req: RawBodyRequest<Request>, @Res() res: Response): Promise<void> {
    await this.serve(req, res);
  }

  @Get()
  async get(@Req() req: RawBodyRequest<Request>, @Res() res: Response): Promise<void> {
    await this.serve(req, res);
  }

  @Delete()
  async remove(@Req() req: RawBodyRequest<Request>, @Res() res: Response): Promise<void> {
    await this.serve(req, res);
  }

  private async serve(req: Request, res: Response): Promise<void> {
    if (!this.env.MCP_ENABLED) throw new NotFoundException();
    if (!(await this.authorized(req, res))) return;
    await this.mcp.handle(req, res, req.body, String(req.auth?.extra?.userId));
  }

  private authorized(req: Request, res: Response): Promise<boolean> {
    return new Promise<boolean>((resolve, reject) => {
      res.once("finish", () => resolve(false));
      this.bearer(req, res, (error?: unknown) => (error ? reject(error) : resolve(true)));
    });
  }
}
