import { describe, expect, it, vi } from "vitest";
import { DOCS_REINDEX, type InngestClient } from "@/common/inngest";
import { createReindexDocs } from "@/modules/jobs/functions/reindex-docs";

type Built = { config: { id: string; triggers: Array<Record<string, unknown>>; concurrency?: unknown }; handler: (context: unknown) => Promise<unknown> };

function fakeClient(): InngestClient {
  return { createFunction: (config: unknown, handler: unknown) => ({ config, handler }) } as unknown as InngestClient;
}

function step() {
  return { run: vi.fn(async (_id: string, fn: () => unknown) => fn()) };
}

describe("docs reindex function", () => {
  it("is triggered by docs/reindex.requested and runs one at a time", () => {
    const fn = createReindexDocs(fakeClient(), { indexer: { listDocuments: vi.fn(), indexDocument: vi.fn(), prune: vi.fn() } }) as unknown as Built;
    expect(fn.config.triggers).toEqual([{ event: DOCS_REINDEX }]);
    expect(fn.config.concurrency).toEqual({ limit: 1 });
  });

  it("indexes each document in its own step, then prunes what is no longer in the corpus", async () => {
    const indexer = {
      listDocuments: vi.fn(() => ["a.md", "b.md"]),
      indexDocument: vi.fn(async (fileName: string) => ({ added: fileName === "a.md" ? 2 : 0, unchanged: fileName === "b.md" ? 1 : 0, rejected: [] })),
      prune: vi.fn(async () => 4),
    };
    const fn = createReindexDocs(fakeClient(), { indexer }) as unknown as Built;
    const tools = step();
    const result = await fn.handler({ step: tools });
    expect(tools.run.mock.calls.map(([id]) => id)).toEqual(["list-documents", "index-a.md", "index-b.md", "prune-removed"]);
    expect(indexer.prune).toHaveBeenCalledWith(["a.md", "b.md"]);
    expect(result).toEqual({ documents: 2, added: 2, unchanged: 1, rejected: [], removedChunks: 4 });
  });

  it("reports rejected documents instead of hiding them", async () => {
    const indexer = {
      listDocuments: vi.fn(() => ["bad.md"]),
      indexDocument: vi.fn(async () => ({ added: 0, unchanged: 0, rejected: [{ fileName: "bad.md", error: "missing_source" as const }] })),
      prune: vi.fn(async () => 0),
    };
    const fn = createReindexDocs(fakeClient(), { indexer }) as unknown as Built;
    const result = await fn.handler({ step: step() });
    expect(result).toMatchObject({ rejected: [{ fileName: "bad.md", error: "missing_source" }] });
  });
});
