import { Inject, Injectable } from "@nestjs/common";
import { DocsRepository } from "@/modules/rag/adapters/DocsRepository";
import { DOCUMENT_EMBEDDER } from "@/modules/rag/rag.tokens";
import { DocChunksRepository } from "@/modules/rag/repositories/DocChunksRepository";
import { ingestDocuments, removeDocumentsNotIn, type DocumentEmbedder, type IngestReport } from "@/modules/rag/ingest/ingest-documents";

@Injectable()
export class RagIndexingService {
  constructor(
    @Inject(DocsRepository) private readonly docs: DocsRepository,
    @Inject(DocChunksRepository) private readonly store: DocChunksRepository,
    @Inject(DOCUMENT_EMBEDDER) private readonly embedder: DocumentEmbedder,
  ) {}

  listDocuments(): string[] {
    return this.docs.readCorpusDocuments().map((document) => document.fileName);
  }

  async indexDocument(fileName: string): Promise<IngestReport> {
    const document = this.docs.readCorpusDocuments().find((candidate) => candidate.fileName === fileName);
    if (!document) throw new Error(`document ${fileName} is not in the corpus`);
    return ingestDocuments([document], this.store, this.embedder);
  }

  prune(fileNames: string[]): Promise<number> {
    return removeDocumentsNotIn(fileNames, this.store);
  }
}
