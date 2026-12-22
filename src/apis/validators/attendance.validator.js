import { z } from "zod";

export const SubmitAttendanceSchema = z.object({
  latitude: z
    .number()
    .min(-90, "Latitude must be >= -90")
    .max(90, "Latitude must be <= 90"),
  longitude: z
    .number()
    .min(-180, "Longitude must be >= -180")
    .max(180, "Longitude must be <= 180"),
  file_key: z.string().min(1, "file_key is required"),
  status: z.literal("present").optional(), // backward compatibility if sent
  image_key: z.string().optional(), // backward compatibility
});

export const SubmitAbsenceSchema = z.object({
  reason_type: z.enum(["sick", "permission"], {
    errorMap: () => ({ message: "reason_type must be 'sick' or 'permission'" }),
  }),
  reason: z.string().min(30, "Reason must be at least 30 characters"),
  file_key: z.string().optional(),
  end_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "end_date must be in YYYY-MM-DD format")
    .optional(),
  // backward compatibility aliases
  status: z.enum(["sick", "permission"]).optional(),
  notes: z.string().optional(),
  document_key: z.string().optional(),
});

export const UpdateAbsenceSchema = z.object({
  reason_type: z.enum(["sick", "permission"]).optional(),
  // Minimum 30 characters is enforced in the controller for absence records
  // (teacher correction notes on present records are exempt).
  reason: z.string().min(1).optional(),
  file_key: z.string().optional(),
  end_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "end_date must be in YYYY-MM-DD format")
    .optional(),
  // backward compatibility aliases
  status: z.enum(["sick", "permission"]).optional(),
  notes: z.string().optional(),
  document_key: z.string().optional(),
});
