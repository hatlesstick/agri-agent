import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { IdentitiesRepository } from "@/modules/identity";
import { PendingActionsRepository } from "@/modules/approvals/repositories/PendingActionsRepository";
import { PendingActionsSystemRepository } from "@/modules/approvals/repositories/PendingActionsSystemRepository";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const NOW = new Date("2026-12-03T12:00:00.000Z");
const PAST = new Date("2026-12-03T11:00:00.000Z");
const FUTURE = new Date("2026-12-03T13:00:00.000Z");

describe("pending action expiry", () => {
  let test: TestDatabase;
  let actions: PendingActionsRepository;
  let system: PendingActionsSystemRepository;
  let alice: string;
  let bob: string;

  beforeAll(async () => {
    test = await testDatabase();
    actions = new PendingActionsRepository(databaseHandle(test.db));
    system = new PendingActionsSystemRepository(databaseHandle(test.db));
  });

  beforeEach(async () => {
    await test.reset();
    const identities = new IdentitiesRepository(databaseHandle(test.db));
    alice = (await identities.findOrCreateUser({ provider: "web", externalId: "alice-expiry" })).userId;
    bob = (await identities.findOrCreateUser({ provider: "web", externalId: "bob-expiry" })).userId;
  });

  afterAll(async () => {
    await test.close();
  });

  const propose = (userId: string, expiresAt: Date, key: string) =>
    actions.propose(userId, { channel: "web", type: "field.save", payload: { name: "x" }, expiresAt, idempotencyKey: key });

  it("sweep expires only awaiting actions that are past their deadline, and audits each one as system", async () => {
    const due = await propose(alice, PAST, "due");
    const open = await propose(alice, FUTURE, "open");
    expect(await system.expireDue(NOW)).toBe(1);
    expect((await actions.find(alice, due.id))?.status).toBe("expired");
    expect((await actions.find(alice, open.id))?.status).toBe("awaiting_confirmation");
    const audit = (await test.db.execute(sql`select actor, action from audit_log where pending_action_id = ${due.id}`)) as unknown as {
      rows: Array<{ actor: string; action: string }>;
    };
    expect(audit.rows).toEqual([{ actor: "system", action: "action.expired" }]);
  });

  it("the sweep does not touch an action that was already confirmed", async () => {
    const done = await propose(alice, PAST, "done");
    await test.db.execute(sql`update pending_actions set status = 'confirmed' where id = ${done.id}`);
    expect(await system.expireDue(NOW)).toBe(0);
    expect((await actions.find(alice, done.id))?.status).toBe("confirmed");
  });

  it("expireIfAwaiting works only for the owner, and only once", async () => {
    const due = await propose(alice, PAST, "owner");
    expect(await actions.expireIfAwaiting(bob, due.id, NOW)).toBe(false);
    expect(await actions.expireIfAwaiting(alice, due.id, NOW)).toBe(true);
    expect(await actions.expireIfAwaiting(alice, due.id, NOW)).toBe(false);
  });

  it("expireIfAwaiting does not expire an action whose deadline has not passed", async () => {
    const open = await propose(alice, FUTURE, "not-yet");
    expect(await actions.expireIfAwaiting(alice, open.id, NOW)).toBe(false);
    expect((await actions.find(alice, open.id))?.status).toBe("awaiting_confirmation");
  });
});
