import type { Request } from "express";
import type { sessions, users } from "@/database/schema";

export type IdentityProvider = "web" | "telegram" | "mcp" | "github" | "google";

export type FindOrCreateUserInput = { provider: IdentityProvider; externalId: string; displayName?: string; locale?: string };

export type FindOrCreateUserResult = { userId: string; created: boolean };

export type User = typeof users.$inferSelect;

export type Session = typeof sessions.$inferSelect;

export type IdentitiesPort = {
  findOrCreateUser(input: FindOrCreateUserInput): Promise<FindOrCreateUserResult>;
  listProviders(userId: string): Promise<string[]>;
  findUserId(provider: IdentityProvider, externalId: string): Promise<string | null>;
  findExternalId(userId: string, provider: IdentityProvider): Promise<string | null>;
  attach(userId: string, provider: IdentityProvider, externalId: string): Promise<boolean>;
  detach(userId: string, provider: IdentityProvider, externalId: string): Promise<boolean>;
  countProviderIdentities(userId: string, provider: IdentityProvider): Promise<number>;
  detachAll(userId: string, provider: IdentityProvider): Promise<number>;
};

export type UsersPort = {
  getById(userId: string): Promise<User | null>;
  updateProfile(userId: string, profile: { displayName: string | null; avatarUrl: string | null }): Promise<void>;
};

export type SessionsPort = {
  create(userId: string, tokenHash: string, now: Date): Promise<Session>;
  findActive(tokenHash: string, now: Date): Promise<Session | null>;
  touch(sessionId: string, now: Date): Promise<void>;
  delete(tokenHash: string): Promise<boolean>;
};

export type ResolvedSession = { userId: string; token: string; setCookie: boolean };

export type SessionRequest = Request & { userId: string };
