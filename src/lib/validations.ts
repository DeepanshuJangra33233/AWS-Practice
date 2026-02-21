// src/lib/validations.ts
import { z } from "zod";

const ROLES = ["superadmin", "admin", "user", "account"] as const;

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const setPasswordSchema = z
  .object({
    email: z.string().email("Invalid email address"),
    temporaryPassword: z.string().min(1, "Temporary password is required"),
    newPassword: z
      .string()
      .min(8, "Minimum 8 characters")
      .regex(/[A-Z]/, "Must include an uppercase letter")
      .regex(/[a-z]/, "Must include a lowercase letter")
      .regex(/[0-9]/, "Must include a number")
      .regex(/[^A-Za-z0-9]/, "Must include a special character"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const createUserSchema = z.object({
  email: z.string().email("Invalid email address"),
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name is too long")
    .regex(/^[a-zA-Z\s'-]+$/, "Name contains invalid characters"),
  phone: z
    .string()
    .regex(/^\+[1-9]\d{7,14}$/, "Use E.164 format e.g. +14155552671"),
  role: z.enum(ROLES, {
    errorMap: () => ({ message: "Invalid role selected" }),
  }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SetPasswordInput = z.infer<typeof setPasswordSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
