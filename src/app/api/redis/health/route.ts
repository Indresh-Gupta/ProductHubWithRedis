
import { NextResponse } from "next/server";
import redis from "@/lib/redis";

export async function GET() {
  try {
    // Send a PING command to Redis
    const result = await redis.ping();

    return NextResponse.json({
      success: true,
      message: "Redis is connected successfully",
      response: result
    });
  } catch (error) {
    console.error("Redis health check failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Redis connection failed"
      },
      { status: 503 }
    );
  }
}
