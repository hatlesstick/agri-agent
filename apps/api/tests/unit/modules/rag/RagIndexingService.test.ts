import { describe, expect, it } from "vitest";
import { MemoryDocChunkStore } from "@/modules/rag/adapters/MemoryDocChunkStore";
import { RagIndexingService } from "@/modules/rag/RagIndexingService";
import type { DocsRepository } from "@/modules/rag/adapters/DocsRepository";
import type { DocChunksRepository } from "@/modules/rag/repositories/DocChunksRepository";

const SPRAY = "# Spray drift\n\nSource: FAO 2001\nUpdated: 2026-11-25\n\n## Wind\n\nWind above 4 m/s raises drift.";
const LABELS = "# Labels\n\nSource: EU label guidance\nUpdated: 2026-11-25\n\n## Buffers\n\nKeep the buffer zone.";

function service(docs: Array<{ fileName: string; markdown: string }>, store: MemoryDocChunkStore) {
  const repository = { readCorpusDocuments: () => docs } as unknown as DocsRepository;
  const embedder = { embedDocuments: async (texts: string[]) => texts.map((text) => [text.length, 1, 0, 0]) };
  return new RagIndexingService(repository, store as unknown as DocChunksRepository, embedder);
}

describe("RagIndexingService", () => {
  it("lists the corpus file names", () => {
    const svc = service([{ fileName: "spray.md", markdown: SPRAY }, { fileName: "labels.md", markdown: LABELS }], new MemoryDocChunkStore());
    expect(svc.listDocuments()).toEqual(["spray.md", "labels.md"]);
  });

  it("indexes one document and reports what was added", async () => {
    const store = new MemoryDocChunkStore();
    const svc = service([{ fileName: "spray.md", markdown: SPRAY }], store);
    expect(await svc.indexDocument("spray.md")).toEqual({ added: 1, unchanged: 0, rejected: [] });
    expect(await svc.indexDocument("spray.md")).toEqual({ added: 0, unchanged: 1, rejected: [] });
  });

  it("refuses a file that is not in the corpus", async () => {
    const svc = service([{ fileName: "spray.md", markdown: SPRAY }], new MemoryDocChunkStore());
    await expect(svc.indexDocument("ghost.md")).rejects.toThrow("not in the corpus");
  });

  it("prunes documents that left the corpus and keeps the rest", async () => {
    const store = new MemoryDocChunkStore();
    const both = service([{ fileName: "spray.md", markdown: SPRAY }, { fileName: "labels.md", markdown: LABELS }], store);
    await both.indexDocument("spray.md");
    await both.indexDocument("labels.md");
    const onlySpray = service([{ fileName: "spray.md", markdown: SPRAY }], store);
    expect(await onlySpray.prune(["spray.md"])).toBeGreaterThan(0);
    expect(await store.documentKeys()).toEqual(["spray.md"]);
  });
});
