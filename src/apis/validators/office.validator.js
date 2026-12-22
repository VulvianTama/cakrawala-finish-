import { z } from "zod";

const optionalEmail = z
  .string()
  .email("Invalid email format")
  .optional()
  .nullable();

const optionalUrl = z
  .string()
  .url("Invalid website URL format")
  .optional()
  .nullable();

export const CreateOfficeSchema = z.object({
  name: z
    .string()
    .min(3, "Office name must be at least 3 characters")
    .max(255, "Office name cannot exceed 255 characters"),
  address: z
    .string()
    .min(5, "Office address must be at least 5 characters")
    .max(500, "Office address cannot exceed 500 characters"),
  field: z.string().max(100, "Field cannot exceed 100 characters").optional(),
  phone: z.string().max(30, "Phone cannot exceed 30 characters").optional(),
  email: optionalEmail,
  website: optionalUrl,
  quota: z
    .number()
    .int()
    .positive("Quota must be a positive integer")
    .optional(),
});

export const UpdateOfficeSchema = z.object({
  name: z
    .string()
    .min(3, "Office name must be at least 3 characters")
    .max(255, "Office name cannot exceed 255 characters")
    .optional(),
  address: z
    .string()
    .min(5, "Office address must be at least 5 characters")
    .max(500, "Office address cannot exceed 500 characters")
    .optional(),
  field: z.string().max(100, "Field cannot exceed 100 characters").optional(),
  phone: z.string().max(30, "Phone cannot exceed 30 characters").optional(),
  email: optionalEmail,
  website: optionalUrl,
  quota: z
    .number()
    .int()
    .positive("Quota must be a positive integer")
    .optional(),
});

export const VerifyOfficeSchema = z.object({
  is_verified: z.boolean({
    required_error: "is_verified boolean is required",
    invalid_type_error: "is_verified must be a boolean",
  }),
});
