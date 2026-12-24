import { z } from "zod";

export const photoList = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(24),
  status: z.enum(["Pending", "Queued", "Processing", "Retrying", "Ready", "Failed"]).optional(),
  sort: z.enum(["oldest", "newest"]).default("newest"),
});
export const selection = z.strictObject({
  ids: z.array(z.string().regex(/^[a-f\d]{24}$/)).min(1).max(100),
});
