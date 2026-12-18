import { describe, expect, it, vi } from "vitest";
import { McpConnectionsService } from "@/modules/identity/mcp-connections/McpConnectionsService";
import type { IdentitiesPort } from "@/modules/identity/identity.types";
import type { McpOAuthPort } from "@/modules/identity/mcp-oauth/mcp-oauth.types";

const USER = "11111111-1111-4111-8111-111111111111";
const CLIENT = "claude-client";

function fakeStore(overrides: Partial<McpOAuthPort> = {}): McpOAuthPort {
  return {
    saveClient: vi.fn(async () => {}),
    findClient: vi.fn(async () => undefined),
    saveCode: vi.fn(async () => {}),
    findCode: vi.fn(async () => undefined),
    consumeCode: vi.fn(async () => undefined),
    saveToken: vi.fn(async () => {}),
    findToken: vi.fn(async () => undefined),
    revokeToken: vi.fn(async () => {}),
    revokeFamily: vi.fn(async () => {}),
    hasGrant: vi.fn(async () => false),
    saveGrant: vi.fn(async () => {}),
    listGrants: vi.fn(async () => []),
    removeGrant: vi.fn(async () => false),
    ...overrides,
  };
}

function fakeIdentities(keys = 0): IdentitiesPort & { detachAll: ReturnType<typeof vi.fn> } {
  return {
    findOrCreateUser: vi.fn(),
    listProviders: vi.fn(async () => []),
    findUserId: vi.fn(async () => null),
    findExternalId: vi.fn(async () => null),
    attach: vi.fn(async () => true),
    detach: vi.fn(async () => true),
    countProviderIdentities: vi.fn(async () => keys),
    detachAll: vi.fn(async () => keys),
  };
}

describe("McpConnectionsService", () => {
  it("lists connected clients with their connection date and the number of keys", async () => {
    const connectedAt = new Date("2026-12-01T09:00:00Z");
    const store = fakeStore({ listGrants: vi.fn(async () => [{ clientId: CLIENT, name: "Claude", connectedAt }]) });
    const service = new McpConnectionsService(store, fakeIdentities(2));
    expect(await service.describe(USER)).toEqual({
      clients: [{ clientId: CLIENT, name: "Claude", connectedAt: "2026-12-01T09:00:00.000Z" }],
      keyCount: 2,
    });
  });

  it("disconnects a client by removing its grant and revoking its tokens", async () => {
    const store = fakeStore({ removeGrant: vi.fn(async () => true) });
    const service = new McpConnectionsService(store, fakeIdentities());
    expect(await service.disconnectClient(USER, CLIENT)).toBe(true);
    expect(store.revokeFamily).toHaveBeenCalledWith(USER, CLIENT);
  });

  it("does not touch tokens for a client the user never connected", async () => {
    const store = fakeStore({ removeGrant: vi.fn(async () => false) });
    const service = new McpConnectionsService(store, fakeIdentities());
    expect(await service.disconnectClient(USER, CLIENT)).toBe(false);
    expect(store.revokeFamily).not.toHaveBeenCalled();
  });

  it("revokes every MCP key of the user and reports how many", async () => {
    const identities = fakeIdentities(3);
    const service = new McpConnectionsService(fakeStore(), identities);
    expect(await service.revokeKeys(USER)).toEqual({ revoked: 3 });
    expect(identities.detachAll).toHaveBeenCalledWith(USER, "mcp");
  });
});
