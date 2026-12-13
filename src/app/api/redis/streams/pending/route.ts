
import { NextResponse } from "next/server";
import redis from "@/lib/redis";
import {
  PRODUCTHUB_STREAM,
  PRODUCTHUB_GROUP
} from "@/lib/stream";

export const runtime = "nodejs";

export async function GET() {
  try {
    const pending = await redis.xpending(
      PRODUCTHUB_STREAM,
      PRODUCTHUB_GROUP
    );

    return NextResponse.json({
      success: true,
      stream: PRODUCTHUB_STREAM,
      consumerGroup: PRODUCTHUB_GROUP,
      pending
    });
  } catch (error) {
    console.error("Pending events error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to read pending events. Make sure the worker has created the consumer group."
      },
      { status: 500 }
    );
  }
}
