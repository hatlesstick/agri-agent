import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { Response } from "express";
import type { OAuthClientInformationFull, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import type { AuthorizationParams, OAuthServerProvider } from "@modelcontextprotocol/sdk/server/auth/provider.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { InvalidGrantError, InvalidTokenError } from "@modelcontextprotocol/sdk/server/auth/errors.js";
import { CLOCK, type Clock } from "@/common/clock";
import { IDENTITIES_REPOSITORY, SESSIONS_REPOSITORY } from "@/modules/identity/identity.tokens";
import type { IdentitiesPort, SessionsPort } from "@/modules/identity/identity.types";
import { readSessionCookie } from "@/modules/identity/session/session-cookie";
import { hashSessionToken } from "@/modules/identity/session/session-token";
import { ACCESS_TTL_SECONDS, CODE_TTL_SECONDS, REFRESH_TTL_SECONDS, hashOpaqueToken, newOpaqueToken } from "@/modules/mcp/oauth/mcp-oauth-tokens";
import { MCP_OAUTH_REPOSITORY } from "@/modules/mcp/oauth/mcp-oauth.tokens";
import type { McpOAuthPort } from "@/modules/mcp/oauth/mcp-oauth.types";

const SIGN_IN_PROVIDERS = ["github", "google"] as const;

@Injectable()
export class McpOAuthProvider implements OAuthServerProvider {
  constructor(
    @Inject(MCP_OAUTH_REPOSITORY) private readonly store: McpOAuthPort,
    @Inject(SESSIONS_REPOSITORY) private readonly sessions: SessionsPort,
    @Inject(IDENTITIES_REPOSITORY) private readonly identities: IdentitiesPort,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  get clientsStore() {
    return {
      getClient: (clientId: string) => this.store.findClient(clientId),
      registerClient: async (client: Omit<OAuthClientInformationFull, "client_id" | "client_id_issued_at">) => {
        const full = { ...client, client_id: randomUUID(), client_id_issued_at: Math.floor(this.clock().getTime() / 1000) } as OAuthClientInformationFull;
        await this.store.saveClient(full);
        return full;
      },
    };
  }

  async authorize(client: OAuthClientInformationFull, params: AuthorizationParams, res: Response): Promise<void> {
    const userId = await this.signedInUserId(res.req.headers.cookie);
    if (!userId) {
      res.redirect(302, `/mcp/login?returnTo=${encodeURIComponent(res.req.originalUrl)}`);
      return;
    }
    if (!(await this.store.hasGrant(userId, client.client_id))) {
      res.redirect(302, `/mcp/consent?${res.req.originalUrl.split("?")[1] ?? ""}`);
      return;
    }
    const code = newOpaqueToken("agri_code");
    const now = this.clock();
    await this.store.saveCode({
      codeHash: hashOpaqueToken(code),
      clientId: client.client_id,
      userId,
      redirectUri: params.redirectUri,
      codeChallenge: params.codeChallenge,
      scopes: params.scopes ?? [],
      resource: params.resource?.toString() ?? null,
      expiresAt: new Date(now.getTime() + CODE_TTL_SECONDS * 1000),
    });
    const target = new URL(params.redirectUri);
    target.searchParams.set("code", code);
    if (params.state) target.searchParams.set("state", params.state);
    res.redirect(302, target.toString());
  }

  async challengeForAuthorizationCode(client: OAuthClientInformationFull, authorizationCode: string): Promise<string> {
    const row = await this.store.consumeCode(hashOpaqueToken(authorizationCode), this.clock());
    if (!row || row.clientId !== client.client_id) throw new InvalidGrantError("Invalid authorization code");
    return row.codeChallenge;
  }

  async exchangeAuthorizationCode(client: OAuthClientInformationFull, authorizationCode: string, _codeVerifier?: string, redirectUri?: string): Promise<OAuthTokens> {
    const row = await this.store.consumeCode(hashOpaqueToken(authorizationCode), this.clock());
    if (!row || row.clientId !== client.client_id) throw new InvalidGrantError("Invalid authorization code");
    if (redirectUri !== undefined && redirectUri !== row.redirectUri) throw new InvalidGrantError("redirect_uri does not match");
    return this.issue(row.userId, row.clientId, row.scopes, row.resource);
  }

  async exchangeRefreshToken(client: OAuthClientInformationFull, refreshToken: string): Promise<OAuthTokens> {
    const now = this.clock();
    const row = await this.store.findToken(hashOpaqueToken(refreshToken), "refresh", now);
    if (!row || row.clientId !== client.client_id) throw new InvalidGrantError("Invalid refresh token");
    if (row.revoked) {
      await this.store.revokeFamily(row.userId, row.clientId);
      throw new InvalidGrantError("Refresh token was already used");
    }
    await this.store.revokeToken(hashOpaqueToken(refreshToken));
    return this.issue(row.userId, row.clientId, row.scopes, row.resource);
  }

  async verifyAccessToken(token: string): Promise<AuthInfo> {
    const now = this.clock();
    const row = await this.store.findToken(hashOpaqueToken(token), "access", now);
    if (!row || row.revoked) throw new InvalidTokenError("Invalid or expired token");
    return {
      token,
      clientId: row.clientId,
      scopes: row.scopes,
      expiresAt: Math.floor(row.expiresAt.getTime() / 1000),
      resource: row.resource ? new URL(row.resource) : undefined,
      extra: { userId: row.userId },
    };
  }

  async revokeToken(_client: OAuthClientInformationFull, request: { token: string }): Promise<void> {
    await this.store.revokeToken(hashOpaqueToken(request.token));
  }

  async signedInUserId(cookieHeader: string | undefined): Promise<string | undefined> {
    const token = readSessionCookie(cookieHeader);
    if (!token) return undefined;
    const now = this.clock();
    const session = await this.sessions.findActive(hashSessionToken(token), now);
    if (!session) return undefined;
    const providers = await this.identities.listProviders(session.userId);
    return providers.some((provider) => (SIGN_IN_PROVIDERS as readonly string[]).includes(provider)) ? session.userId : undefined;
  }

  private async issue(userId: string, clientId: string, scopes: string[], resource: string | null): Promise<OAuthTokens> {
    const now = this.clock();
    const access = newOpaqueToken("agri_at");
    const refresh = newOpaqueToken("agri_rt");
    await this.store.saveToken({ tokenHash: hashOpaqueToken(access), kind: "access", userId, clientId, scopes, resource, expiresAt: new Date(now.getTime() + ACCESS_TTL_SECONDS * 1000) });
    await this.store.saveToken({ tokenHash: hashOpaqueToken(refresh), kind: "refresh", userId, clientId, scopes, resource, expiresAt: new Date(now.getTime() + REFRESH_TTL_SECONDS * 1000) });
    return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_SECONDS, refresh_token: refresh, scope: scopes.join(" ") };
  }
}
