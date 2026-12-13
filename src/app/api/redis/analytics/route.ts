
import { NextResponse } from "next/server";
import redis from "@/lib/redis";

export async function GET() {
  try {
    // --------------------------------
    // 1. PAGE VIEW COUNTER
    // --------------------------------

    const pageViews = await redis.incr(
      "producthub:analytics:pageviews"
    );

    // --------------------------------
    // 2. PRODUCT VIEW COUNTER
    // --------------------------------

    const productViews = await redis.incr(
      "producthub:analytics:productviews"
    );

    // --------------------------------
    // 3. UNIQUE VISITORS
    // --------------------------------

    // Demo visitor identifiers
    await redis.sadd(
      "producthub:analytics:visitors",
      "visitor-101",
      "visitor-102",
      "visitor-103"
    );

    const uniqueVisitors = await redis.scard(
      "producthub:analytics:visitors"
    );

    // --------------------------------
    // 4. PRODUCT LEADERBOARD
    // --------------------------------

    await redis.zincrby(
      "producthub:analytics:leaderboard",
      1,
      "Laptop"
    );

    await redis.zincrby(
      "producthub:analytics:leaderboard",
      1,
      "Mobile"
    );

    await redis.zincrby(
      "producthub:analytics:leaderboard",
      1,
      "Headphones"
    );

    const leaderboard = await redis.zrevrange(
      "producthub:analytics:leaderboard",
      0,
      9,
      "WITHSCORES"
    );

    // --------------------------------
    // 5. RETURN ANALYTICS
    // --------------------------------

    return NextResponse.json({
      success: true,
      message: "Analytics fetched successfully",

      analytics: {
        pageViews,
        productViews,
        uniqueVisitors,
        leaderboard
      }
    });
  } catch (error) {
    console.error("Redis analytics error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to fetch analytics"
      },
      { status: 500 }
    );
  }
}
