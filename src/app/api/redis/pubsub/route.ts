
import { NextResponse } from "next/server";
import redis from "@/lib/redis";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const message =
      typeof body.message === "string"
        ? body.message.trim()
        : "";

    const channel =
      typeof body.channel === "string"
        ? body.channel.trim()
        : "producthub:chat";

    if (!message || message.length > 1000) {
      return NextResponse.json(
        {
          success: false,
          error: "Message must contain 1 to 1000 characters"
        },
        { status: 400 }
      );
    }

    if (
      !/^producthub:[a-zA-Z0-9:_-]{1,80}$/.test(channel)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid channel name"
        },
        { status: 400 }
      );
    }

    const messageData = {
      message,
      channel,
      createdAt: new Date().toISOString()
    };

    // Publish the message to the Redis channel
    const subscriberCount = await redis.publish(
      channel,
      JSON.stringify(messageData)
    );

    return NextResponse.json({
      success: true,
      message: "Message published successfully",
      subscriberCount,
      data: messageData
    });
  } catch (error) {
    console.error("Redis publish error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to publish message"
      },
      { status: 500 }
    );
  }
}
