
import { NextResponse } from "next/server";
import redis from "@/lib/redis";

export const dynamic = "force-dynamic";

const CACHE_HITS_KEY = "producthub:cache:stats:hits";
const CACHE_MISSES_KEY = "producthub:cache:stats:misses";

export async function GET() {
  try {
    // Get cache hit and miss counters from Redis.
    const [hitsValue, missesValue] = await redis.mget(
      CACHE_HITS_KEY,
      CACHE_MISSES_KEY
    );

    const hits = Number(hitsValue ?? 0);
    const misses = Number(missesValue ?? 0);

    const total = hits + misses;

    const hitRate =
      total > 0 ? Number(((hits / total) * 100).toFixed(2)) : 0;

    const missRate =
      total > 0 ? Number(((misses / total) * 100).toFixed(2)) : 0;

    return NextResponse.json({
      success: true,
      message: "Cache statistics fetched successfully",
      stats: {
        hits,
        misses,
        total,
        hitRate,
        missRate
      }
    });

  } catch (error) {
    console.error("[Cache Stats Error]", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to fetch Redis cache statistics"
      },
      { status: 500 }
    );
  }
}
