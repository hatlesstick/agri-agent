import { Module } from "@nestjs/common";
import { isMockMode } from "@/config";
import { createDatabaseRagEngine, createMockRagEngine } from "@/modules/rag/create-rag-engine";
import { DocsRepository } from "@/modules/rag/adapters/DocsRepository";
import { AiSdkEmbeddings, createEmbeddingBackend } from "@/modules/rag/embeddings/ai-sdk-embeddings";
import { RagIndexingService } from "@/modules/rag/RagIndexingService";
import { DocChunksRepository } from "@/modules/rag/repositories/DocChunksRepository";
import { DOCS_CORPUS, DOCUMENT_EMBEDDER, RAG_ENGINE } from "@/modules/rag/rag.tokens";

@Module({
  providers: [
    DocChunksRepository,
    DocsRepository,
    {
      provide: RAG_ENGINE,
      inject: [DocChunksRepository],
      useFactory: (store: DocChunksRepository) => (isMockMode() ? createMockRagEngine() : createDatabaseRagEngine(store)),
    },
    { provide: DOCS_CORPUS, useExisting: DocsRepository },
    { provide: DOCUMENT_EMBEDDER, useFactory: () => new AiSdkEmbeddings(createEmbeddingBackend(isMockMode())) },
    RagIndexingService,
  ],
  exports: [RAG_ENGINE, RagIndexingService, DOCS_CORPUS],
})
export class RagModule {}
