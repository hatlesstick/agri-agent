import { DOCS_REINDEX, type InngestClient } from "@/common/inngest";
import type { RagIndexingService } from "@/modules/rag";

export type ReindexDocsDeps = { indexer: Pick<RagIndexingService, "listDocuments" | "indexDocument" | "prune"> };

export function createReindexDocs(client: InngestClient, { indexer }: ReindexDocsDeps) {
  return client.createFunction(
    { id: "docs-reindex", triggers: [{ event: DOCS_REINDEX }], concurrency: { limit: 1 } },
    async ({ step }) => {
      const fileNames = await step.run("list-documents", () => indexer.listDocuments());
      const rejected: Array<{ fileName: string; error: string }> = [];
      let added = 0;
      let unchanged = 0;
      for (const fileName of fileNames) {
        const report = await step.run(`index-${fileName}`, () => indexer.indexDocument(fileName));
        added += report.added;
        unchanged += report.unchanged;
        rejected.push(...report.rejected);
      }
      const removedChunks = await step.run("prune-removed", () => indexer.prune(fileNames));
      return { documents: fileNames.length, added, unchanged, rejected, removedChunks };
    },
  );
}
