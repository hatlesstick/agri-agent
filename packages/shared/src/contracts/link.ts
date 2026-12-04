import { z } from "zod";

export const linkCodeSchema = z.object({
  code: z.string(),
  expiresAt: z.iso.datetime(),
});

export type LinkCode = z.infer<typeof linkCodeSchema>;
