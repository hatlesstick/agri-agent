import { BadRequestException, ForbiddenException, Get, Inject, Post, Query, Req, Res, UnauthorizedException, Controller } from "@nestjs/common";
import type { Request, Response } from "express";
import type { OAuthClientInformationFull } from "@modelcontextprotocol/sdk/shared/auth.js";
import { API_ENV, type ApiEnv } from "@/config";
import { McpOAuthProvider } from "@/modules/mcp/oauth/McpOAuthProvider";
import { MCP_OAUTH_REPOSITORY, type McpOAuthPort } from "@/modules/identity";
import { isLoopbackHost, renderConsentPage } from "@/modules/mcp/oauth/McpConsentPage";
import { localeFromCookie } from "@/modules/mcp/oauth/oauth-page-shell";

const AUTHORIZE_KEYS = ["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "state", "scope", "resource"] as const;

type Pairs = Array<[string, string]>;

function pick(source: Record<string, unknown>): Pairs {
  return AUTHORIZE_KEYS.flatMap((key) => {
    const value = source[key];
    return typeof value === "string" && value.length > 0 ? [[key, value] as [string, string]] : [];
  });
}

@Controller("mcp/consent")
export class McpConsentController {
  constructor(
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(McpOAuthProvider) private readonly provider: McpOAuthProvider,
    @Inject(MCP_OAUTH_REPOSITORY) private readonly store: McpOAuthPort,
  ) {}

  @Get()
  async show(@Query() query: Record<string, unknown>, @Req() req: Request, @Res() res: Response): Promise<void> {
    const pairs = pick(query);
    const client = await this.validClient(pairs);
    const redirectUri = new URL(this.redirectOf(pairs));
    const userId = await this.provider.signedInUserId(req.headers.cookie);
    const authorizeQuery = new URLSearchParams(pairs).toString();
    if (!userId) {
      res.redirect(302, `/mcp/login?returnTo=${encodeURIComponent(`/authorize?${authorizeQuery}`)}`);
      return;
    }
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
    res.setHeader("Referrer-Policy", "same-origin");
    res.type("html").send(
      renderConsentPage({
        clientName: client.client_name ?? client.client_id,
        params: pairs,
        redirectHost: isLoopbackHost(redirectUri.host) ? undefined : redirectUri.host,
        action: "/mcp/consent",
        cancelUrl: this.cancelUrl(pairs),
        locale: localeFromCookie(req.headers.cookie),
      }),
    );
  }

  @Post()
  async decide(@Req() req: Request, @Res() res: Response): Promise<void> {
    this.requireSameOrigin(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const pairs = pick(body);
    const client = await this.validClient(pairs);
    const userId = await this.provider.signedInUserId(req.headers.cookie);
    if (!userId) throw new UnauthorizedException("sign in first");
    if (body.decision !== "allow") {
      res.redirect(302, this.cancelUrl(pairs));
      return;
    }
    await this.store.saveGrant(userId, client.client_id);
    res.redirect(302, `/authorize?${new URLSearchParams(pairs).toString()}`);
  }

  private async validClient(pairs: Pairs): Promise<OAuthClientInformationFull> {
    const clientId = pairs.find(([key]) => key === "client_id")?.[1];
    const redirectUri = this.redirectOf(pairs);
    const client = clientId ? await this.provider.clientsStore.getClient(clientId) : undefined;
    if (!client || !client.redirect_uris.map(String).includes(redirectUri)) throw new BadRequestException("unknown client or redirect_uri");
    return client;
  }

  private redirectOf(pairs: Pairs): string {
    const value = pairs.find(([key]) => key === "redirect_uri")?.[1];
    if (!value) throw new BadRequestException("redirect_uri is required");
    return value;
  }

  private cancelUrl(pairs: Pairs): string {
    const target = new URL(this.redirectOf(pairs));
    target.searchParams.set("error", "access_denied");
    const state = pairs.find(([key]) => key === "state")?.[1];
    if (state) target.searchParams.set("state", state);
    return target.toString();
  }

  private requireSameOrigin(req: Request): void {
    const origin = req.headers.origin;
    if (!origin || !this.env.PUBLIC_APP_ORIGIN || origin !== new URL(this.env.PUBLIC_APP_ORIGIN).origin) throw new ForbiddenException("cross-origin consent refused");
  }
}
