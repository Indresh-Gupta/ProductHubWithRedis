
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import redis from "@/lib/redis";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const userId =
      typeof body.userId === "string"
        ? body.userId.trim()
        : "";

    const message =
      typeof body.message === "string"
        ? body.message.trim()
        : "";

    if (
      !userId ||
      userId.length > 100 ||
      !message ||
      message.length > 500
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Valid userId and message are required"
        },
        { status: 400 }
      );
    }

    const notification = {
      id: randomUUID(),
      userId,
      message,
      read: false,
      createdAt: new Date().toISOString()
    };

    const key = `producthub:notifications:${userId}`;

    // Add notification to the beginning of the list
    await redis.lpush(
      key,
      JSON.stringify(notification)
    );

    // Keep only the latest 50 notifications
    await redis.ltrim(key, 0, 49);

    // Expire notifications after 7 days
    await redis.expire(key, 604800);

    return NextResponse.json(
      {
        success: true,
        message: "Notification created successfully",
        notification
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Notification creation error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to create notification"
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const userId = searchParams.get("userId");

    if (
      !userId ||
      userId.length > 100
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Valid userId is required"
        },
        { status: 400 }
      );
    }

    const key = `producthub:notifications:${userId}`;

    const notifications = await redis.lrange(
      key,
      0,
      49
    );

    return NextResponse.json({
      success: true,
      total: notifications.length,
      notifications: notifications.map((item) =>
        JSON.parse(item)
      )
    });
  } catch (error) {
    console.error("Notification retrieval error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to retrieve notifications"
      },
      { status: 500 }
    );
  }
}
