# 0005: Postgres with pgvector instead of a separate vector database

## Context
Retrieval is over a small corpus: seven English crop-protection documents, about 1,450 words in total. The same data sets need relational queries, user scoping and transactions.

## Decision
- Chunks and embeddings live in `doc_chunks` in the same Postgres 17 instance (`pgvector/pgvector:pg17`).
- Search is a vector similarity query with a threshold (`REAL_MIN_SCORE` 0.64, calibrated on the corpus) and top-k of three passages.
- The `searchDocs` tool returns `source` for every passage.

## Alternatives considered
- **A dedicated vector database (Pinecone, Qdrant).** Another service and another backup to manage, for a corpus that fits in one table. Rejected.
- **In-memory index only.** Fine for tests (mock mode uses a bag-of-words index); rejected for production because it is lost on restart and cannot be shared between instances.

## Consequences
- One backup, one restore drill and one transaction boundary cover documents and user data.
- Hybrid search (full text with vector) is not built yet; keyword-heavy questions may recall less. Recorded in tech debt.
- A much larger corpus (product labels, state register) would need a new look at indexes and memory; the port `RagEngine` keeps that change local.
