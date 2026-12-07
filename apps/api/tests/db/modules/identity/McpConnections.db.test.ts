import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { IdentitiesRepository, McpOAuthRepository, UsersRepository } from "@/modules/identity";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const CLIENT = { client_id: "claude-client", client_name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"], token_endpoint_auth_method: "none" };

describe("MCP connections repositories", () => {
  let test: TestDatabase;
  let oauth: McpOAuthRepository;
  let identities: IdentitiesRepository;
  let userId: string;
  let otherUserId: string;

  beforeAll(async () => {
    test = await testDatabase();
    oauth = new McpOAuthRepository(databaseHandle(test.db));
    identities = new IdentitiesRepository(databaseHandle(test.db));
    const users = new UsersRepository(databaseHandle(test.db));
    userId = (await identities.findOrCreateUser({ provider: "github", externalId: "gh-owner" })).userId;
    otherUserId = (await identities.findOrCreateUser({ provider: "github", externalId: "gh-other" })).userId;
    expect(await users.getById(userId)).not.toBeNull();
  });

  beforeEach(async () => {
    await test.reset();
    userId = (await identities.findOrCreateUser({ provider: "github", externalId: "gh-owner" })).userId;
    otherUserId = (await identities.findOrCreateUser({ provider: "github", externalId: "gh-other" })).userId;
  });

  afterAll(async () => {
    await test.close();
  });

  it("lists only the signed-in user's grants with the client name", async () => {
    await oauth.saveClient(CLIENT as never);
    await oauth.saveGrant(userId, CLIENT.client_id);
    await oauth.saveGrant(otherUserId, CLIENT.client_id);
    const grants = await oauth.listGrants(userId);
    expect(grants.map((grant) => [grant.clientId, grant.name])).toEqual([[CLIENT.client_id, "Claude"]]);
    expect(grants[0]?.connectedAt).toBeInstanceOf(Date);
  });

  it("removes a grant once and only for its owner", async () => {
    await oauth.saveClient(CLIENT as never);
    await oauth.saveGrant(userId, CLIENT.client_id);
    expect(await oauth.removeGrant(otherUserId, CLIENT.client_id)).toBe(false);
    expect(await oauth.removeGrant(userId, CLIENT.client_id)).toBe(true);
    expect(await oauth.listGrants(userId)).toEqual([]);
  });

  it("counts and bulk-detaches only the user's MCP keys", async () => {
    await identities.attach(userId, "mcp", "hash-1");
    await identities.attach(userId, "mcp", "hash-2");
    await identities.attach(otherUserId, "mcp", "hash-3");
    expect(await identities.countProviderIdentities(userId, "mcp")).toBe(2);
    expect(await identities.detachAll(userId, "mcp")).toBe(2);
    expect(await identities.countProviderIdentities(userId, "mcp")).toBe(0);
    expect(await identities.countProviderIdentities(otherUserId, "mcp")).toBe(1);
  });
});
