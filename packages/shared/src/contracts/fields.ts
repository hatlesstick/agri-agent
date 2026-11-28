import { z } from "zod";

export const fieldSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  crop: z.string().nullable(),
  lat: z.number(),
  lon: z.number(),
  areaHa: z.number().nullable(),
  notes: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export const fieldsListSchema = z.object({
  fields: z.array(fieldSchema),
});

export const fieldEditSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  crop: z.string().trim().max(60).nullable().optional(),
  areaHa: z.string().regex(/^\d{1,8}(\.\d{1,2})?$/).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
}).strict();

export type Field = z.infer<typeof fieldSchema>;
export type FieldEdit = z.infer<typeof fieldEditSchema>;
export type FieldsList = z.infer<typeof fieldsListSchema>;
