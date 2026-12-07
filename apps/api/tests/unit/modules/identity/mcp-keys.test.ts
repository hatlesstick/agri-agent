import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { fakeIdentityRepositories } from "@tests/support/fake-ports";
import { McpKeysService } from "@/modules/identity/mcp/McpKeysService";
import { hashMcpKey, MCP_KEY_PREFIX } from "@/modules/identity/mcp/mcp-keys";

function service() {
  const { identitiesRepository } = fakeIdentityRepositories(() => new Date());
  return { keys: new McpKeysService(identitiesRepository), identitiesRepository };
}

describe("McpKeysService", () => {
  it("issues a key that resolves to its user and nothing else", async () => {
    const { keys } = service();
    const userId = randomUUID();
    const key = await keys.issue(userId);
    expect(key.startsWith(MCP_KEY_PREFIX)).toBe(true);
    expect(await keys.resolve(key)).toBe(userId);
    expect(await keys.resolve(`${key}x`)).toBeNull();
    expect(await keys.resolve("agri_mcp_missing")).toBeNull();
    expect(await keys.resolve("not-a-key")).toBeNull();
  });

  it("stores only a hash of the key", async () => {
    const { keys, identitiesRepository } = service();
    const userId = randomUUID();
    const key = await keys.issue(userId);
    expect(await identitiesRepository.findUserId("mcp", key)).toBeNull();
    expect(await identitiesRepository.findUserId("mcp", hashMcpKey(key))).toBe(userId);
  });

  it("revokes a key owned by the user, and refuses another user", async () => {
    const { keys } = service();
    const owner = randomUUID();
    const key = await keys.issue(owner);
    expect(await keys.revoke(randomUUID(), key)).toBe(false);
    expect(await keys.resolve(key)).toBe(owner);
    expect(await keys.revoke(owner, key)).toBe(true);
    expect(await keys.resolve(key)).toBeNull();
  });
});
