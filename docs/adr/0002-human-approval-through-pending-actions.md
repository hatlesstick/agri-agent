# 0002: Writes go through `pending_actions` and a person's approval

## Context
The assistant can save a field, and later log work. A model that writes directly can save wrong data, repeat a write, or be steered by text in a document. Every channel (web, Telegram, MCP) must enforce the same rule.

## Decision
- A write tool only proposes: it inserts a `pending_actions` row with a type, a payload, an expiry and an idempotency key.
- Execution happens only after an approval in the web app or Telegram. The approval is a conditional update (see [architecture.md, Data consistency](../architecture.md#data-consistency)).
- Executors are code, scoped to the user who owns the row. Each outcome is written to `audit_log`.

## Alternatives considered
- **Direct writes with an undo.** Simpler; rejected because undo does not cover data shared with an agronomist later and gives no approval record.
- **Approval in the chat text only (the model asks, then executes).** Rejected: the model could execute on a "yes" from a document or a tool result.

## Consequences
- Every write has a visible card, an expiry and an audit trail.
- Two steps for the user; expired proposals must be re-asked.
- A crash between approval and execution can leave an action `confirmed` without a recovery job. This is recorded as a known gap, not hidden.
