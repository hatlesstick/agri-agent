import { randomUUID } from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { fieldIdSchema, fieldInputSchema, fieldPatchSchema } from "@agri/shared/contracts";
import type { AgentApprovalsPort, AgentFieldsPort } from "@/modules/agent";
import { asToolResult } from "@/modules/mcp/mcp.result";

const PROPOSAL_MINUTES = 240;

export type McpFieldToolDeps = {
  userId: string;
  fields: AgentFieldsPort;
  approvals: AgentApprovalsPort;
  now: () => Date;
};

export function registerFieldTools(server: McpServer, { userId, fields, approvals, now }: McpFieldToolDeps): void {
  const expiresAt = () => new Date(now().getTime() + PROPOSAL_MINUTES * 60_000);

  server.registerTool(
    "listFields",
    {
      description: "List the signed-in user's saved fields (id, name, crop, area). Use it before answering about 'my field'.",
      inputSchema: z.object({}),
    },
    async () => {
      const rows = await fields.list(userId);
      return asToolResult({ fields: rows.map((field) => ({ id: field.id, name: field.name, crop: field.crop, areaHa: field.areaHa })) });
    },
  );

  server.registerTool(
    "proposeSaveField",
    {
      description: "Propose saving a new field. Nothing is saved until the user confirms in the app or in Telegram; tell the user it awaits confirmation.",
      inputSchema: fieldInputSchema,
    },
    async (input) => {
      const action = await approvals.propose({
        userId,
        channel: "mcp",
        type: "field.save",
        payload: input,
        expiresAt: expiresAt(),
        idempotencyKey: `field.save:${randomUUID()}`,
      });
      return asToolResult({ status: "awaiting_confirmation", actionId: action.id });
    },
  );

  server.registerTool(
    "proposeUpdateField",
    {
      description: "Propose changing one of the user's fields. Nothing changes until the user confirms in the app or in Telegram.",
      inputSchema: z.object({ id: fieldIdSchema, patch: fieldPatchSchema }),
    },
    async ({ id, patch }) => {
      const field = await fields.getById(userId, id);
      if (!field) return asToolResult({ error: "field_not_found" });
      const action = await approvals.propose({
        userId,
        channel: "mcp",
        type: "field.update",
        payload: { id, patch, fieldName: field.name },
        expiresAt: expiresAt(),
        idempotencyKey: `field.update:${randomUUID()}`,
      });
      return asToolResult({ status: "awaiting_confirmation", actionId: action.id });
    },
  );

  server.registerTool(
    "proposeDeleteField",
    {
      description: "Propose deleting one of the user's fields. Nothing is deleted until the user confirms in the app or in Telegram.",
      inputSchema: z.object({ id: fieldIdSchema }),
    },
    async ({ id }) => {
      const field = await fields.getById(userId, id);
      if (!field) return asToolResult({ error: "field_not_found" });
      const action = await approvals.propose({
        userId,
        channel: "mcp",
        type: "field.delete",
        payload: { id, fieldName: field.name },
        expiresAt: expiresAt(),
        idempotencyKey: `field.delete:${randomUUID()}`,
      });
      return asToolResult({ status: "awaiting_confirmation", actionId: action.id });
    },
  );
}
