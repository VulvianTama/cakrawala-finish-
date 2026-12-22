import { z } from "zod";

export const CreateGroupSchema = z.object({
  name: z
    .string()
    .min(3, "Group name must be at least 3 characters")
    .max(100, "Group name cannot exceed 100 characters"),
  office_id: z.string().uuid("Invalid office ID format"),
  member_ids: z
    .array(z.string().uuid("Invalid member ID format"))
    .min(1, "At least one member is required"),
});

export const UpdateGroupSchema = z.object({
  name: z
    .string()
    .min(3, "Group name must be at least 3 characters")
    .max(100, "Group name cannot exceed 100 characters")
    .optional(),
  member_ids: z.array(z.string().uuid("Invalid member ID format")).optional(),
});

export const GenerateLetterSchema = z.object({
  template_type: z.string().optional().default("letter.template"), // nama atau jenis template di settings
  signature_type: z.enum(["canvas", "qr_code"], {
    errorMap: () => ({
      message: "signature_type must be either 'canvas' or 'qr_code'",
    }),
  }),
  signature_data: z
    .string()
    .min(1, "Signature data (base64 image buffer) is required"),
});

export const VerifyGroupStatusSchema = z.object({
  status: z.enum(["accept", "rejected"], {
    errorMap: () => ({ message: "Status must be 'accept' or 'rejected'" }),
  }),
  reason: z.string().optional(),
});

export const ReportNonAcceptanceSchema = z.object({
  confirmation: z.literal(true, {
    errorMap: () => ({
      message: "Explicit confirmation (true) is required to delete the group",
    }),
  }),
  reason: z.string().optional(),
});

export const EndPklSchema = z.object({
  notes: z.string().optional(),
});

export const JoinLeaveMentorSchema = z.object({
  action: z.enum(["join", "leave"], {
    errorMap: () => ({ message: "Action must be 'join' or 'leave'" }),
  }),
});

export const UploadAcceptanceProofSchema = z.object({
  file_key: z.string().min(1, "file_key is required"),
});
