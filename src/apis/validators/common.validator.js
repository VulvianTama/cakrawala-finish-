import { z } from "zod";

const optionalUuid = z
  .string()
  .uuid("id_next must be a valid UUID")
  .optional()
  .or(z.literal("").transform(() => undefined));

export const PaginationQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int("Limit must be an integer")
    .min(1, "Limit must be at least 1")
    .max(100, "Limit cannot exceed 100")
    .default(30),
  id_next: optionalUuid,
  search: z.string().optional(),
  status: z.string().optional(),
});
