import { zValidator } from "@hono/zod-validator";

/**
 * Validates request data (json, query, param, form, etc.) against a Zod schema.
 * Formats errors into the standardized error envelope:
 * {
 *   "error": {
 *     "status": 400,
 *     "message": "Error details..."
 *   }
 * }
 *
 * @param {'json' | 'query' | 'param' | 'form' | 'header'} target
 * @param {import('zod').ZodSchema} schema
 */
export function validate(target, schema) {
  return zValidator(target, schema, (result, c) => {
    if (!result.success) {
      const firstIssue = result.error.issues?.[0] || result.error.errors?.[0];
      const message = firstIssue?.message || "Validation failed";
      return c.json(
        {
          error: {
            status: 400,
            message,
          },
        },
        400,
      );
    }
  });
}
