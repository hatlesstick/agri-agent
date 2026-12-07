import { All, BadRequestException, Controller, Get, Inject, Next, Query, Req, Res, ServiceUnavailableException } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
import { API_ENV, type ApiEnv } from "@/config";
import { McpOAuthProvider } from "@/modules/mcp/oauth/McpOAuthProvider";
import { isAllowedReturnTo, renderLoginChooser } from "@/modules/mcp/oauth/McpLoginPage";
import { localeFromCookie } from "@/modules/mcp/oauth/oauth-page-shell";

type SdkRouter = ReturnType<typeof mcpAuthRouter>;

const SDK_PATHS = [
  ".well-known/oauth-authorization-server",
  ".well-known/oauth-protected-resource/mcp",
  "register",
  "authorize",
  "token",
  "revoke",
];

@Controller()
export class McpOAuthController {
  private sdkRouter: SdkRouter | undefined;

  constructor(
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(McpOAuthProvider) private readonly provider: McpOAuthProvider,
  ) {}

  @All(SDK_PATHS)
  oauth(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): void {
    this.router()(req, res, next);
  }

  @Get("mcp/login")
  login(@Query("returnTo") returnTo: unknown, @Req() req: Request, @Res() res: Response): void {
    if (!isAllowedReturnTo(returnTo)) throw new BadRequestException("returnTo must point to /authorize");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
    res.type("html").send(renderLoginChooser(returnTo, localeFromCookie(req.headers.cookie)));
  }

  private router(): SdkRouter {
    if (!this.env.PUBLIC_APP_ORIGIN) throw new ServiceUnavailableException("PUBLIC_APP_ORIGIN is not set");
    this.sdkRouter ??= mcpAuthRouter({
      provider: this.provider,
      issuerUrl: new URL(this.env.PUBLIC_APP_ORIGIN),
      resourceServerUrl: new URL("/mcp", this.env.PUBLIC_APP_ORIGIN),
      scopesSupported: [],
    });
    return this.sdkRouter;
  }
}
