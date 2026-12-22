import argon2 from "argon2";
import { eq } from "drizzle-orm";
import { deleteCookie, setCookie } from "hono/cookie";
import { v7 as uuidv7 } from "uuid";
import db from "../../database/db.js";
import { users } from "../../database/schema/users.js";
import { AUTH_COOKIE_NAME, generateToken } from "../../lib/auth.js";

export async function login(c) {
  try {
    const body = await c.req.json();
    const { username, password } = body;

    if (!username || !password) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Username and password are required",
          },
        },
        400,
      );
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (!user) {
      return c.json(
        {
          error: {
            status: 401,
            message: "Invalid username or password",
          },
        },
        401,
      );
    }

    const isValidPassword = await argon2.verify(user.password_hash, password);
    if (!isValidPassword) {
      return c.json(
        {
          error: {
            status: 401,
            message: "Invalid username or password",
          },
        },
        401,
      );
    }

    const has_group = Boolean(user.group_id);

    // Keep existing auth_id or create new one if not present
    let authId = user.auth_id;
    if (!authId) {
      authId = uuidv7();
      await db
        .update(users)
        .set({ auth_id: authId, updated_at: new Date() })
        .where(eq(users.id, user.id));
    }

    const token = generateToken({
      id: user.id,
      username: user.username,
      role: user.role,
      auth_id: authId,
    });

    // Set HTTP-only Cookie for automatic web / React use server authentication
    setCookie(c, AUTH_COOKIE_NAME, token, {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Lax",
      maxAge: 7 * 24 * 60 * 60, // 7 days
    });

    return c.json({
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          full_name: user.full_name,
          role: user.role,
          has_group,
          group_id: user.group_id,
          class_name: user.class_name,
          nis_nip: user.nis_nip,
        },
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function logout(c) {
  // Clear the auth cookie on this client/device
  deleteCookie(c, AUTH_COOKIE_NAME, {
    path: "/",
  });

  return c.json({
    data: {
      success: true,
      message: "Logged out successfully",
    },
  });
}

export async function logoutAll(c) {
  try {
    const user = c.get("user");
    if (!user) {
      return c.json(
        {
          error: {
            status: 401,
            message: "Unauthorized",
          },
        },
        401,
      );
    }

    // Invalidate session across all devices by rotating auth_id
    const newAuthId = uuidv7();
    await db
      .update(users)
      .set({ auth_id: newAuthId, updated_at: new Date() })
      .where(eq(users.id, user.id));

    // Clear cookie on the current client
    deleteCookie(c, AUTH_COOKIE_NAME, {
      path: "/",
    });

    return c.json({
      data: {
        success: true,
        message: "Logged out from all devices successfully",
      },
    });
  } catch (err) {
    console.error("logoutAll error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function me(c) {
  try {
    const user = c.get("user");
    if (!user) {
      return c.json(
        {
          error: {
            status: 401,
            message: "Unauthorized",
          },
        },
        401,
      );
    }

    return c.json({
      data: user,
    });
  } catch (err) {
    console.error("Me error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}
