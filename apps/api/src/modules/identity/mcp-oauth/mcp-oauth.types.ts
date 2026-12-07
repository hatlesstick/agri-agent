import type { OAuthClientInformationFull } from "@modelcontextprotocol/sdk/shared/auth.js";

export type NewCode = {
  codeHash: string;
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string[];
  resource: string | null;
  expiresAt: Date;
};

export type CodeRow = NewCode & { usedAt: Date | null };

export type TokenKind = "access" | "refresh";

export type NewToken = {
  tokenHash: string;
  kind: TokenKind;
  userId: string;
  clientId: string;
  scopes: string[];
  resource: string | null;
  expiresAt: Date;
};

export type TokenRow = NewToken & { revoked: boolean };

export type McpOAuthPort = {
  saveClient(client: OAuthClientInformationFull): Promise<void>;
  findClient(clientId: string): Promise<OAuthClientInformationFull | undefined>;
  saveCode(row: NewCode): Promise<void>;
  findCode(codeHash: string, now: Date): Promise<CodeRow | undefined>;
  consumeCode(codeHash: string, now: Date): Promise<CodeRow | undefined>;
  saveToken(row: NewToken): Promise<void>;
  findToken(tokenHash: string, kind: TokenKind, now: Date): Promise<TokenRow | undefined>;
  revokeToken(tokenHash: string): Promise<void>;
  revokeFamily(userId: string, clientId: string): Promise<void>;
  hasGrant(userId: string, clientId: string): Promise<boolean>;
  saveGrant(userId: string, clientId: string): Promise<void>;
  listGrants(userId: string): Promise<McpGrant[]>;
  removeGrant(userId: string, clientId: string): Promise<boolean>;
};

export type McpGrant = { clientId: string; name: string; connectedAt: Date };
