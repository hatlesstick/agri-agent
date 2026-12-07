import { BadRequestException, Controller, Get, Inject, Next, Post, Query, Req, Res, ServiceUnavailableException } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { authorizationHandler } from "@modelcontextprotocol/sdk/server/auth/handlers/authorize.js";
import { clientRegistrationHandler } from "@modelcontextprotocol/sdk/server/auth/handlers/register.js";
import { revocationHandler } from "@modelcontextprotocol/sdk/server/auth/handlers/revoke.js";
import { tokenHandler } from "@modelcontextprotocol/sdk/server/auth/handlers/token.js";
import { metadataHandler } from "@modelcontextprotocol/sdk/server/auth/handlers/metadata.js";
import { createOAuthMetadata } from "@modelcontextprotocol/sdk/server/auth/router.js";
import { API_ENV, type ApiEnv } from "@/config";
import { McpOAuthProvider } from "@/modules/mcp/oauth/McpOAuthProvider";
import { isAllowedReturnTo, renderLoginChooser } from "@/modules/mcp/oauth/McpLoginPage";

@Controller()
export class McpOAuthController {
  private readonly authorizeRoute;
  private readonly tokenRoute;
  private readonly registerRoute;
  private readonly revokeRoute;

  constructor(
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(McpOAuthProvider) private readonly provider: McpOAuthProvider,
  ) {
    this.authorizeRoute = authorizationHandler({ provider });
    this.tokenRoute = tokenHandler({ provider });
    this.registerRoute = clientRegistrationHandler({ clientsStore: provider.clientsStore });
    this.revokeRoute = revocationHandler({ provider });
  }

  @Get(".well-known/oauth-authorization-server")
  authorizationServerMetadata(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): void {
    metadataHandler(createOAuthMetadata({ provider: this.provider, issuerUrl: this.issuer(), scopesSupported: [] }))(req, res, next);
  }

  @Get(".well-known/oauth-protected-resource")
  protectedResourceMetadata(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): void {
    const origin = this.issuer().toString().replace(/\/$/, "");
    metadataHandler({ resource: `${origin}/mcp`, authorization_servers: [origin], bearer_methods_supported: ["header"] })(req, res, next);
  }

  @Post("register")
  register(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): void {
    this.registerRoute(req, res, next);
  }

  @Get("authorize")
  authorize(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): void {
    this.authorizeRoute(req, res, next);
  }

  @Post("token")
  token(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): void {
    this.tokenRoute(req, res, next);
  }

  @Post("revoke")
  revoke(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction): void {
    this.revokeRoute(req, res, next);
  }

  @Get("mcp/login")
  login(@Query("returnTo") returnTo: unknown, @Res() res: Response): void {
    if (!isAllowedReturnTo(returnTo)) throw new BadRequestException("returnTo must point to /authorize");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
    res.type("html").send(renderLoginChooser(returnTo));
  }

  private issuer(): URL {
    if (!this.env.PUBLIC_APP_ORIGIN) throw new ServiceUnavailableException("PUBLIC_APP_ORIGIN is not set");
    return new URL(this.env.PUBLIC_APP_ORIGIN);
  }
}
