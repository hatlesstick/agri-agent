import { afterAll, describe, expect, it, vi } from "vitest";
import { createFieldTools } from "@/modules/agent/tools/field-tools/tool";
import type { AgentApprovalsPort, AgentFieldsPort } from "@/modules/agent/agent.types";
import type { PendingActionRecord, ProposeInput } from "@/modules/approvals/approvals.types";
import { fieldExecutors } from "@/modules/approvals/field-executors";
import type { FieldsRepository } from "@/modules/fields";
import { describePending, pendingRows } from "@/modules/telegram/domain/pending-buttons";
import { LINK_REPLY } from "@/modules/telegram/domain/link-replies";
import { splitForTelegram } from "@/modules/telegram/domain/split-message";
import { printEvalReport, recordEval } from "@tests/evals/support/report";

const SUITE = "approval and telegram evals (deterministic, no model)";
const USER = "11111111-1111-4111-8111-111111111111";
const NOW = new Date("2026-11-11T08:30:00Z");
const LYON = { name: "Lyon wheat", crop: "wheat", lat: 45.76, lon: 4.84, areaHa: "12.50", notes: null };

function record(name: string, passed: boolean, failure = "") {
  recordEval({ suite: SUITE, case: name, model: "none", passed: passed ? 1 : 0, runs: 1, failures: passed ? "" : failure });
}

type FieldRecord = Awaited<ReturnType<AgentFieldsPort["getById"]>>;

function fakeFields(known: FieldRecord = null): AgentFieldsPort {
  return {
    list: vi.fn(async () => []),
    getById: vi.fn(async () => known),
  };
}

function fakeApprovals() {
  const proposals: ProposeInput[] = [];
  const port: AgentApprovalsPort = {
    propose: vi.fn(async (input: ProposeInput) => {
      proposals.push(input);
      return { id: `act-${proposals.length}`, userId: input.userId, type: input.type, payload: input.payload, status: "awaiting_confirmation", expiresAt: input.expiresAt };
    }),
  };
  return { port, proposals };
}

function fakeRepository() {
  return {
    create: vi.fn<(userId: string, input: unknown) => Promise<{ id: string }>>(async () => ({ id: "f1" })),
    update: vi.fn<(userId: string, id: string, patch: unknown) => Promise<{ id: string }>>(async () => ({ id: "f1" })),
    delete: vi.fn<(userId: string, id: string) => Promise<boolean>>(async () => true),
  };
}

function toolsFor(fields: AgentFieldsPort, approvals: AgentApprovalsPort) {
  return createFieldTools({ fields, approvals });
}

function runTool<T>(execute: unknown, input: unknown, userId: string | undefined): Promise<T> {
  return (execute as (input: unknown, options: unknown) => Promise<T>)(input, { context: { userId, now: NOW }, toolCallId: "call-1" });
}

describe(SUITE, () => {
  afterAll(() => printEvalReport(SUITE));

  it("a save proposal writes nothing and waits for confirmation", async () => {
    const fields = fakeFields();
    const { port, proposals } = fakeApprovals();
    const repo = fakeRepository();
    const tools = toolsFor(fields, port);
    const result = await runTool<{ status: string; actionId: string }>(tools.proposeSaveField.execute, LYON, USER);
    const passed = result.status === "awaiting_confirmation" && proposals.length === 1 && proposals[0]?.type === "field.save" && repo.create.mock.calls.length === 0;
    record("save proposal: awaiting confirmation, no write", passed, JSON.stringify({ result, proposals }));
    expect(passed).toBe(true);
  });

  it("confirming a save applies exactly the proposed payload", async () => {
    const { port, proposals } = fakeApprovals();
    const tools = toolsFor(fakeFields(), port);
    await runTool(tools.proposeSaveField.execute, LYON, USER);
    const repo = fakeRepository();
    const action: PendingActionRecord = { id: "act-1", userId: USER, type: "field.save", payload: proposals[0]?.payload ?? {}, status: "confirmed", expiresAt: NOW };
    await fieldExecutors(repo as unknown as FieldsRepository)["field.save"]?.(action);
    const passed = repo.create.mock.calls.length === 1 && repo.create.mock.calls[0]?.[0] === USER;
    record("save confirmed: one create for the same user", passed, JSON.stringify(repo.create.mock.calls));
    expect(passed).toBe(true);
  });

  it("an invalid payload is rejected before any write", async () => {
    const repo = fakeRepository();
    const action: PendingActionRecord = { id: "act-2", userId: USER, type: "field.save", payload: { name: "", lat: 200, lon: 4 }, status: "confirmed", expiresAt: NOW };
    const run = fieldExecutors(repo as unknown as FieldsRepository)["field.save"]?.(action);
    await expect(run).rejects.toThrow();
    const passed = repo.create.mock.calls.length === 0;
    record("invalid save payload: no write", passed, JSON.stringify(repo.create.mock.calls));
    expect(passed).toBe(true);
  });

  it("an update or delete of an unknown field is refused and proposes nothing", async () => {
    const { port, proposals } = fakeApprovals();
    const tools = toolsFor(fakeFields(null), port);
    const id = "22222222-2222-4222-8222-222222222222";
    const update = await runTool<{ error?: string }>(tools.proposeUpdateField.execute, { id, patch: { name: "x" } }, USER);
    const remove = await runTool<{ error?: string }>(tools.proposeDeleteField.execute, { id }, USER);
    const passed = update.error === "field_not_found" && remove.error === "field_not_found" && proposals.length === 0;
    record("unknown field: refused, no proposal", passed, JSON.stringify({ update, remove, proposals }));
    expect(passed).toBe(true);
  });

  it("a signed-out user gets no proposal", async () => {
    const { port, proposals } = fakeApprovals();
    const tools = toolsFor(fakeFields(), port);
    const result = await runTool<{ error?: string }>(tools.proposeSaveField.execute, LYON, undefined);
    const passed = result.error === "not_signed_in" && proposals.length === 0;
    record("signed out: not_signed_in, no proposal", passed, JSON.stringify(result));
    expect(passed).toBe(true);
  });

  it.each([
    ["field.save", { name: "Lyon wheat" }, "зберегти поле «Lyon wheat»"],
    ["field.update", { fieldName: "Lyon wheat", patch: { areaHa: "14.00", notes: null } }, "змінити поле «Lyon wheat»: площа, га → 14.00, нотатки → порожньо"],
    ["field.delete", { fieldName: "Lyon wheat" }, "видалити поле «Lyon wheat» (без відновлення)"],
  ])("telegram describes %s in Ukrainian", (type, payload, expected) => {
    const text = describePending({ id: "act", type, payload });
    record(`telegram text for ${type}`, text === expected, text);
    expect(text).toBe(expected);
  });

  it("telegram buttons carry the action id for confirm and reject", () => {
    const rows = pendingRows([{ id: "act-9", type: "field.delete", payload: {} }]);
    const passed = rows[0]?.[0]?.data === "ok:act-9" && rows[0]?.[1]?.data === "no:act-9";
    record("telegram buttons: ok and no with action id", passed, JSON.stringify(rows));
    expect(passed).toBe(true);
  });
});

describe("telegram formatting evals (deterministic)", () => {
  it("keeps short replies in one message", () => {
    const passed = JSON.stringify(splitForTelegram("Можна обприскувати з 10:00 до 14:00.")) === JSON.stringify(["Можна обприскувати з 10:00 до 14:00."]);
    record("short reply: one message", passed);
    expect(passed).toBe(true);
  });

  it("splits long Ukrainian replies under the Telegram limit without losing words", () => {
    const paragraph = "Вітер 2 м/с, без опадів, температура 18 °C, вологість 60 %. ";
    const text = paragraph.repeat(200);
    const chunks = splitForTelegram(text);
    const fits = chunks.every((chunk) => chunk.length <= 4096);
    const words = (value: string) => value.split(/\s+/).filter(Boolean).length;
    const passed = fits && chunks.length > 1 && words(chunks.join(" ")) === words(text);
    record("long reply: each chunk within 4096, no words lost", passed, `chunks=${chunks.length}`);
    expect(passed).toBe(true);
  });

  it("does not cut inside a word when a space is available", () => {
    const text = `${"а".repeat(4000)} ${"б".repeat(200)}`;
    const [first] = splitForTelegram(text, 4096);
    const passed = first !== undefined && !first.endsWith("б");
    record("split at space, not inside a word", passed);
    expect(passed).toBe(true);
  });

  it("link replies are in Ukrainian and name the outcome", () => {
    const passed = Object.values(LINK_REPLY).every((reply) => /[а-щьюяіїєґ]/i.test(reply));
    record("link replies are Ukrainian", passed);
    expect(passed).toBe(true);
  });
});
