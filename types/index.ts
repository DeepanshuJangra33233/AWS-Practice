// src/types/index.ts

// ── Roles ─────────────────────────────────────────────────────────────────────
export type UserRole = "superadmin" | "admin" | "user" | "account";

export const ROLE_LABELS: Record<UserRole, string> = {
  superadmin: "Super Admin",
  admin: "Admin",
  user: "User",
  account: "Account",
};

// Role hierarchy — higher number = more permissions
export const ROLE_HIERARCHY: Record<UserRole, number> = {
  superadmin: 4,
  admin: 3,
  account: 2,
  user: 1,
};

export function hasPermission(
  userRole: UserRole,
  requiredRole: UserRole,
): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}

// ── Session user stored in cookie (minimal — NO tokens) ──────────────────────
// Cognito JWTs are 1-2KB each. Storing all 3 in a cookie exceeds the 4KB
// browser limit and iron-session throws. Only store what the app needs for
// rendering and role-based access checks.
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface IronSessionData {
  user?: SessionUser;
}

// ── Safe user (browser-safe — no tokens) ─────────────────────────────────────
export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

// ── Request payloads ──────────────────────────────────────────────────────────
export interface LoginPayload {
  email: string;
  password: string;
}

export interface SetPasswordPayload {
  email: string;
  temporaryPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface CreateUserPayload {
  email: string;
  name: string;
  phone: string;
  role: UserRole;
}

// ── API responses ─────────────────────────────────────────────────────────────
export interface ApiResponse<T = void> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

export interface LoginApiResponse {
  success: boolean;
  user?: SafeUser;
  challenge?: "NEW_PASSWORD_REQUIRED";
  // These two are passed back temporarily to complete the set-password step
  // They do NOT contain AWS credentials — just cognito session/username
  cognitoSession?: string;
  username?: string;
  error?: string;
}

// ── Cognito decoded idToken ───────────────────────────────────────────────────
export interface CognitoIdTokenPayload {
  sub: string;
  email: string;
  name?: string;
  phone_number?: string;
  "custom:role"?: UserRole;
  exp: number;
  iat: number;
}
