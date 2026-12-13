
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import redis from "@/lib/redis";
import {
  PRODUCTHUB_STREAM,
  STREAM_MAX_LENGTH
} from "@/lib/stream";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

const eventSchema = z.object({
  eventType: z.enum([
    "product.created",
    "product.updated",
    "product.deleted",
    "user.registered",
    "order.created"
  ]),
  description: z.string().trim().min(2).max(500),
  data: z.record(z.string(), z.unknown()).optional()
});

// POST: Add a new event to Redis Streams.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = eventSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid event information.",
          errors: validation.error.flatten()
        },
        { status: 400 }
      );
    }

    const event = {
      eventId: randomUUID(),
      eventType: validation.data.eventType,
      description: validation.data.description,
      data: JSON.stringify(validation.data.data ?? {}),
      createdAt: new Date().toISOString()
    };

    // XADD stores the event in the Redis Stream.
    const streamId = await redis.xadd(
      PRODUCTHUB_STREAM,
      "MAXLEN",
      "~",
      STREAM_MAX_LENGTH,
      "*",
      "eventId",
      event.eventId,
      "eventType",
      event.eventType,
      "description",
      event.description,
      "data",
      event.data,
      "createdAt",
      event.createdAt
    );

    return NextResponse.json(
      {
        success: true,
        message: "Event added to Redis Stream.",
        streamId,
        event
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Redis Stream POST error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to add event to Redis Stream."
      },
      { status: 500 }
    );
  }
}

// GET: Read the latest stored events.
export async function GET() {
  try {
    const [totalEvents, entries] = await Promise.all([
      redis.xlen(PRODUCTHUB_STREAM),
      redis.xrevrange(
        PRODUCTHUB_STREAM,
        "+",
        "-",
        "COUNT",
        20
      )
    ]);

    const events = entries.map(([id, fields]) => {
      const event: Record<string, string> = {};

      for (let index = 0; index < fields.length; index += 2) {
        event[fields[index]] = fields[index + 1];
      }

      let data: Record<string, unknown> = {};

      try {
        data = JSON.parse(event.data ?? "{}");
      } catch {
        data = {};
      }

      return {
        streamId: id,
        ...event,
        data
      };
    });

    return NextResponse.json({
      success: true,
      stream: PRODUCTHUB_STREAM,
      totalEvents,
      events
    });
  } catch (error) {
    console.error("Redis Stream GET error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to read Redis Stream."
      },
      { status: 500 }
    );
  }
}
