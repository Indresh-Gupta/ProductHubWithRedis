
import { NextRequest, NextResponse } from "next/server";
import redis from "@/lib/redis";

export const dynamic = "force-dynamic";

const CHANNEL = "producthub:notifications";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    const allowedTypes = ["info", "success", "warning"] as const;

    const type = allowedTypes.includes(body.type)
      ? body.type
      : "info";

    if (!title || !message) {
      return NextResponse.json(
        {
          success: false,
          message: "Title and message are required."
        },
        { status: 400 }
      );
    }

    if (title.length > 100 || message.length > 500) {
      return NextResponse.json(
        {
          success: false,
          message: "Title or message is too long."
        },
        { status: 400 }
      );
    }

    const notification = {
      id: crypto.randomUUID(),
      title,
      message,
      type,
      createdAt: new Date().toISOString()
    };

    // Publish the notification to Redis Pub/Sub.
    const subscriberCount = await redis.publish(
      CHANNEL,
      JSON.stringify(notification)
    );

    return NextResponse.json({
      success: true,
      message: "Notification published successfully.",
      subscriberCount,
      notification
    });
  } catch (error) {
    console.error("[Notification Publish Error]", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to publish notification."
      },
      { status: 500 }
    );
  }
}
