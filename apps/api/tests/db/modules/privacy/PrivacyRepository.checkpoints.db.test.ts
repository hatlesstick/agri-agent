import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ConversationsRepository } from "@/modules/conversations/repositories/ConversationsRepository";
import { PrivacyRepository } from "@/modules/privacy/repositories/PrivacyRepository";
import { IdentitiesRepository } from "@/modules/identity";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const NOW = new Date("2026-12-14T06:00:00Z");

describe("PrivacyRepository.forget and graph checkpoints", () => {
  let test: TestDatabase;
  let privacy: PrivacyRepository;
  let conversations: ConversationsRepository;
  let alice: string;
  let bob: string;

  beforeAll(async () => {
    test = await testDatabase();
    privacy = new PrivacyRepository(databaseHandle(test.db));
    conversations = new ConversationsRepository(databaseHandle(test.db));
  });

  beforeEach(async () => {
    await test.reset();
    const identities = new IdentitiesRepository(databaseHandle(test.db));
    alice = (await identities.findOrCreateUser({ provider: "web", externalId: "alice-ckpt" })).userId;
    bob = (await identities.findOrCreateUser({ provider: "web", externalId: "bob-ckpt" })).userId;
  });

  afterAll(async () => {
    await test.close();
  });

  async function checkpointsFor(threadId: string): Promise<number> {
    const result = (await test.db.execute(sql`select count(*)::int as n from checkpoints where thread_id = ${threadId}`)) as unknown as { rows: Array<{ n: number }> };
    return Number(result.rows[0].n);
  }

  async function addCheckpoint(threadId: string): Promise<void> {
    await test.db.execute(sql`insert into checkpoints (thread_id, checkpoint_id, checkpoint, metadata) values (${threadId}, 'c1', '{}'::jsonb, '{}'::jsonb)`);
  }

  it("removes checkpoints of the user's conversations on forget and keeps other users' checkpoints", async () => {
    const aliceConversation = await conversations.create(alice, null, NOW);
    const bobConversation = await conversations.create(bob, null, NOW);
    await addCheckpoint(aliceConversation.id);
    await addCheckpoint(bobConversation.id);

    await privacy.forget(alice);

    expect(await checkpointsFor(aliceConversation.id)).toBe(0);
    expect(await checkpointsFor(bobConversation.id)).toBe(1);
  });
});
