
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import redis from "@/lib/redis";

const eventsKey = "producthub:events";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const eventType =
      typeof body.eventType === "string"
        ? body.eventType.trim()
        : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const allowedEvents = [
      "USER_REGISTERED",
      "USER_LOGIN",
      "PRODUCT_CREATED",
      "PRODUCT_UPDATED",
      "PRODUCT_DELETED",
      "ORDER_COMPLETED"
    ];

    if (
      !allowedEvents.includes(eventType) ||
      !description ||
      description.length > 500
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Valid event type and description are required"
        },
        { status: 400 }
      );
    }

    const event = {
      id: randomUUID(),
      eventType,
      description,
      createdAt: new Date().toISOString()
    };

    // Store the newest event at the beginning
    await redis.lpush(
      eventsKey,
      JSON.stringify(event)
    );

    // Keep the latest 100 events
    await redis.ltrim(eventsKey, 0, 99);

    // Expire event history after 7 days
    await redis.expire(eventsKey, 604800);

    return NextResponse.json(
      {
        success: true,
        message: "Event recorded successfully",
        event
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Redis event error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to record event"
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const events = await redis.lrange(
      eventsKey,
      0,
      99
    );

    return NextResponse.json({
      success: true,
      total: events.length,
      events: events.map((event) => JSON.parse(event))
    });
  } catch (error) {
    console.error("Redis event retrieval error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to retrieve events"
      },
      { status: 500 }
    );
  }
}
