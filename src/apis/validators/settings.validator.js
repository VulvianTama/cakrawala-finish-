import { z } from "zod";

export const UpdateSettingsSchema = z.object({
  content: z.record(z.string(), z.any(), {
    required_error: "Content must be a valid JSON object",
    invalid_type_error: "Content must be an object",
  }),
});
