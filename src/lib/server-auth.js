"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { v7 as uuidv7 } from "uuid";
import db from "../database/db.js";
import { users } from "../database/schema/users.js";
import { AUTH_COOKIE_NAME, verifyToken } from "./auth.js";
import { getDemoUserById, isDemoMode } from "./demo-mode.js";

/**
 * Get current session and authenticated user profile on the server
 * Reads the HTTP-only cookie and validates against database auth_id
 * @returns {Promise<{ user: object | null, isAuthenticated: boolean }>}
 */
export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    return { user: null, isAuthenticated: false };
  }

  const decoded = verifyToken(token);
  if (!decoded?.id) {
    return { user: null, isAuthenticated: false };
  }

  if (isDemoMode()) {
    const demoUser = getDemoUserById(decoded.id);
    if (!demoUser) {
      return { user: null, isAuthenticated: false };
    }
    return { user: demoUser, isAuthenticated: true };
  }

  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      full_name: users.full_name,
      role: users.role,
      group_id: users.group_id,
      class_name: users.class_name,
      nis_nip: users.nis_nip,
      auth_id: users.auth_id,
    })
    .from(users)
    .where(eq(users.id, decoded.id))
    .limit(1);

  if (!user) {
    return { user: null, isAuthenticated: false };
  }

  // Validate auth_id session revocation
  if (user.auth_id && decoded.auth_id && user.auth_id !== decoded.auth_id) {
    return { user: null, isAuthenticated: false };
  }

  return {
    user: {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
      group_id: user.group_id,
      has_group: Boolean(user.group_id),
      class_name: user.class_name,
      nis_nip: user.nis_nip,
    },
    isAuthenticated: true,
  };
}

/**
 * Server Action / Helper: Check authenticated user role and determine navigation target
 * @returns {Promise<{ destination: string, user: object | null }>}
 */
export async function getAuthDestination() {
  const { user, isAuthenticated } = await getSession();

  if (!isAuthenticated || !user) {
    return { destination: "/login", user: null };
  }

  if (user.role === "teacher") {
    return { destination: "/admin", user };
  }

  if (user.role === "student") {
    return { destination: "/student", user };
  }

  return { destination: "/login", user };
}

/**
 * Server Action / Helper: Require authentication on server components or server actions.
 * Automatically redirects to /login if not authenticated.
 * @returns {Promise<object>} Authenticated user object
 */
export async function requireAuth() {
  const { user, isAuthenticated } = await getSession();
  if (!isAuthenticated || !user) {
    redirect("/login");
  }
  return user;
}

/**
 * Server Action: Logout from current device
 */
export async function serverLogout() {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE_NAME);
  redirect("/login");
}

/**
 * Server Action: Logout from all devices (invalidates auth_id in database)
 */
export async function serverLogoutAll() {
  const { user, isAuthenticated } = await getSession();
  if (isAuthenticated && user?.id) {
    const newAuthId = uuidv7();
    await db
      .update(users)
      .set({ auth_id: newAuthId, updated_at: new Date() })
      .where(eq(users.id, user.id));
  }

  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE_NAME);
  redirect("/login");
}
