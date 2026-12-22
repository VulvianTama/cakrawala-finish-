import { eq } from "drizzle-orm";
import db from "../../database/db.js";
import { pushSubscriptions } from "../../database/schema/notifications.js";

export async function getNotificationCapability(c) {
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

    const [subscription] = await db
      .select({
        id: pushSubscriptions.id,
        endpoint: pushSubscriptions.endpoint,
      })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.user_id, user.id))
      .limit(1);

    const isSubscribed = Boolean(subscription);

    return c.json({
      data: {
        is_supported: true,
        is_subscribed: isSubscribed,
        status: isSubscribed ? "subscribed" : "unsubscribed",
        instruction: isSubscribed
          ? "Web Push notification is active for your account."
          : "Enable browser notifications to receive important group updates (letter readiness, acceptance status, ended PKL).",
      },
    });
  } catch (err) {
    console.error("getNotificationCapability error:", err);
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

export async function subscribePush(c) {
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

    const body = await c.req.json();
    const { endpoint, keys } = body;

    if (!endpoint || !keys) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Endpoint and keys are required",
          },
        },
        400,
      );
    }

    await db
      .insert(pushSubscriptions)
      .values({
        user_id: user.id,
        endpoint,
        keys,
      })
      .onConflictDoUpdate({
        target: pushSubscriptions.endpoint,
        set: {
          user_id: user.id,
          keys,
          updated_at: new Date(),
        },
      });

    return c.json({
      data: {
        success: true,
      },
    });
  } catch (err) {
    console.error("subscribePush error:", err);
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
