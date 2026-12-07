import { z } from "zod";

export const mcpConnectionsResponseSchema = z.object({
  clients: z.array(z.object({ clientId: z.string().min(1), name: z.string(), connectedAt: z.iso.datetime() })),
  keyCount: z.number().int().nonnegative(),
});

export const revokeMcpKeysResponseSchema = z.object({ revoked: z.number().int().nonnegative() });

export type McpConnectionsResponse = z.infer<typeof mcpConnectionsResponseSchema>;
export type RevokeMcpKeysResponse = z.infer<typeof revokeMcpKeysResponseSchema>;
