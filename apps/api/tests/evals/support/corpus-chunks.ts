import { DocsRepository } from "@/modules/rag/adapters/DocsRepository";
import { chunkDocument } from "@/modules/rag/domain/chunk-document";

export async function corpusChunks() {
  const documents = new DocsRepository().readCorpusDocuments();
  const chunks = [];
  for (const document of documents) {
    const result = await chunkDocument(document.fileName, document.markdown);
    if ("error" in result) throw new Error(`${document.fileName}: ${result.error}`);
    chunks.push(...result.chunks);
  }
  return chunks;
}
