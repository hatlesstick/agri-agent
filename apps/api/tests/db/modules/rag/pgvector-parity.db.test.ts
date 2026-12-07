import { describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { MemoryDocChunkStore } from "@/modules/rag/adapters/MemoryDocChunkStore";
import { DocChunksRepository } from "@/modules/rag/repositories/DocChunksRepository";
import { contentHash } from "@/modules/rag/domain/content-hash";
import { normalizeVector } from "@/modules/rag/domain/normalize-vector";
import { mockEmbedding } from "@/modules/rag/embeddings/mock-embedding";
import { EMBEDDING_DIMENSIONS } from "@/modules/rag/embeddings/ai-sdk-embeddings";
import type { StoredChunk } from "@/modules/rag/doc-chunk-store.types";
import { testDatabase, databaseHandle } from "@tests/support/test-database";
import { RETRIEVAL_CASES } from "@tests/evals/support/retrieval-cases";
import { corpusChunks } from "@tests/evals/support/corpus-chunks";

describe.skipIf(!process.env.TEST_DATABASE_URL)("pgvector parity with the in-memory store", () => {
  it("returns the same top 3 for every retrieval case", async () => {
    const stored: StoredChunk[] = (await corpusChunks()).map((chunk) => ({
      ...chunk,
      contentHash: contentHash(chunk.text),
      embedding: normalizeVector(mockEmbedding(chunk.text, EMBEDDING_DIMENSIONS)),
    }));
    const memory = new MemoryDocChunkStore();
    await memory.upsertMany(stored);
    const test = await testDatabase();
    try {
      await test.db.execute(sql`truncate table doc_chunks`);
      const pgvector = new DocChunksRepository(databaseHandle(test.db));
      await pgvector.upsertMany(stored);
      const mismatches: string[] = [];
      for (const testCase of RETRIEVAL_CASES) {
        const vector = normalizeVector(mockEmbedding(testCase.question, EMBEDDING_DIMENSIONS));
        const inMemory = (await memory.search(vector, 3)).map((hit) => hit.chunk.id);
        const inDatabase = (await pgvector.search(vector, 3)).map((hit) => hit.chunk.id);
        if (inMemory.join("|") !== inDatabase.join("|")) mismatches.push(`${testCase.question}: ${inMemory.join(",")} vs ${inDatabase.join(",")}`);
      }
      expect(mismatches).toEqual([]);
    } finally {
      await test.close();
    }
  });
});
