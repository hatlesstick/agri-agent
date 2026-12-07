import { Controller, Delete, Get, Inject, NotFoundException, Post, Req, Res, UnauthorizedException, type RawBodyRequest } from "@nestjs/common";
import type { Request, Response } from "express";
import { API_ENV, type ApiEnv } from "@/config";
import { McpKeysService } from "@/modules/identity";
import { McpService } from "@/modules/mcp/McpService";

@Controller("mcp")
export class McpController {
  constructor(
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(McpService) private readonly mcp: McpService,
    @Inject(McpKeysService) private readonly keys: McpKeysService,
  ) {}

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
    const userId = await this.userFor(req);
    await this.mcp.handle(req, res, req.body, userId);
  }

  private async userFor(req: Request): Promise<string> {
    const header = req.headers.authorization ?? "";
    const presented = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
    const userId = presented ? await this.keys.resolve(presented) : null;
    if (!userId) throw new UnauthorizedException();
    return userId;
  }
}
