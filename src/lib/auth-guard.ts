// src/lib/auth-guard.ts  ← SERVER ONLY — never import from client components

import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getSessionUser } from "./session";
import {
  hasPermission,
  type UserRole,
  type SessionUser,
} from "@/../types/index";

// ── Types ─────────────────────────────────────────────────────────────────────

type AuthSuccess = { user: SessionUser; error: null };
type AuthFailure = { user: null; error: NextResponse };
type ApiGuardResult = AuthSuccess | AuthFailure;

// ── Core: requireAuth ─────────────────────────────────────────────────────────

/**
 * Use in Server Components and page.tsx files.
 * Redirects to /login if the user has no active session.
 * Returns the full SessionUser if authenticated.
 *
 * @example
 * // src/app/dashboard/page.tsx
 * export default async function DashboardPage() {
 *   const user = await requireAuth();
 *   return <div>Hello {user.name}</div>;
 * }
 */
export async function requireAuth(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

// ── Role guards (Server Components / pages) ───────────────────────────────────

/**
 * Requires the session user to meet or exceed the given role in the hierarchy.
 *
 * Role hierarchy (highest → lowest):
 *   superadmin → admin → account → user
 *
 * Redirects to /dashboard if the role is insufficient.
 *
 * @example
 * const user = await requireRole("admin");
 */
export async function requireRole(role: UserRole): Promise<SessionUser> {
  const user = await requireAuth();
  if (!hasPermission(user.role, role)) {
    redirect("/dashboard");
  }
  return user;
}

/**
 * Only superadmin can access.
 * All other roles → redirect to /dashboard.
 *
 * @example
 * const user = await requireSuperAdmin();
 */
export async function requireSuperAdmin(): Promise<SessionUser> {
  return requireRole("superadmin");
}

/**
 * Admin and above can access (admin, superadmin).
 * account and user → redirect to /dashboard.
 *
 * @example
 * const user = await requireAdmin();
 */
export async function requireAdmin(): Promise<SessionUser> {
  return requireRole("admin");
}

/**
 * Account and above can access (account, admin, superadmin).
 * user → redirect to /dashboard.
 *
 * @example
 * const user = await requireAccount();
 */
export async function requireAccount(): Promise<SessionUser> {
  return requireRole("account");
}

// ── API Route guards (Route Handlers) ────────────────────────────────────────

/**
 * Use inside API Route Handlers (route.ts files).
 * Returns a typed result instead of calling redirect() —
 * because Route Handlers must return a NextResponse, not a redirect throw.
 *
 * Returns { user, error: null } on success.
 * Returns { user: null, error: NextResponse } on 401 / 403.
 *
 * @example
 * export async function POST(req: NextRequest) {
 *   const { user, error } = await apiAuthGuard("superadmin");
 *   if (error) return error;
 *   // user is guaranteed SessionUser with superadmin role here
 * }
 */
export async function apiAuthGuard(
  requiredRole?: UserRole,
): Promise<ApiGuardResult> {
  const user = await getSessionUser();

  // Not logged in
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        { success: false, error: "Unauthorized — please sign in" },
        { status: 401 },
      ),
    };
  }

  // Logged in but insufficient role
  if (requiredRole && !hasPermission(user.role, requiredRole)) {
    return {
      user: null,
      error: NextResponse.json(
        {
          success: false,
          error: `Forbidden — requires "${requiredRole}" role or higher. Your role: "${user.role}"`,
        },
        { status: 403 },
      ),
    };
  }

  return { user, error: null };
}

/**
 * Shorthand API guard for superadmin-only Route Handlers.
 *
 * @example
 * const { user, error } = await apiRequireSuperAdmin();
 * if (error) return error;
 */
export async function apiRequireSuperAdmin(): Promise<ApiGuardResult> {
  return apiAuthGuard("superadmin");
}

/**
 * Shorthand API guard for admin and above Route Handlers.
 *
 * @example
 * const { user, error } = await apiRequireAdmin();
 * if (error) return error;
 */
export async function apiRequireAdmin(): Promise<ApiGuardResult> {
  return apiAuthGuard("admin");
}

/**
 * Shorthand API guard for account and above Route Handlers.
 *
 * @example
 * const { user, error } = await apiRequireAccount();
 * if (error) return error;
 */
export async function apiRequireAccount(): Promise<ApiGuardResult> {
  return apiAuthGuard("account");
}

// ── Boolean helpers (no redirect, no error response) ─────────────────────────

/**
 * Returns true if the current session user meets or exceeds the given role.
 * Does NOT redirect — use this for conditional UI rendering.
 *
 * @example
 * const canInvite = await checkRole("superadmin");
 * return <>{canInvite && <InviteButton />}</>;
 */
export async function checkRole(role: UserRole): Promise<boolean> {
  const user = await getSessionUser();
  if (!user) return false;
  return hasPermission(user.role, role);
}

/**
 * Returns true if a valid session exists (any role).
 *
 * @example
 * const loggedIn = await isAuthenticated();
 */
export async function isAuthenticated(): Promise<boolean> {
  const user = await getSessionUser();
  return !!user;
}

/**
 * Returns the current session user or null — no redirect, no throw.
 * Useful when a page is accessible to both guests and logged-in users.
 *
 * @example
 * const user = await getOptionalUser();
 * return <Navbar user={user} />;
 */
export async function getOptionalUser(): Promise<SessionUser | null> {
  return getSessionUser();
}
