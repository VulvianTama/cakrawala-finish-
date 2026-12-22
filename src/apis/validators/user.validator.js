import { z } from "zod";

const createUserFields = {
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .optional(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  full_name: z.string().min(3, "Full name must be at least 3 characters"),
  class_name: z.string().optional(),
  nis_nip: z.string().optional(),
};

const usernameOrNis = (data) =>
  Boolean(data.username?.trim() || data.nis_nip?.trim());

export const CreateStudentSchema = z
  .object(createUserFields)
  .refine(usernameOrNis, {
    message:
      "username or nis_nip is required (NIS is used as username when username is omitted)",
    path: ["username"],
  });

export const CreateTeacherSchema = z
  .object(createUserFields)
  .refine(usernameOrNis, {
    message:
      "username or nis_nip is required (NIP is used as username when username is omitted)",
    path: ["username"],
  });
