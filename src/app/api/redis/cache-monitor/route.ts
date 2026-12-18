
// import redis from "@/lib/redis";
// import { invalidateProductCache } from "@/lib/cache";

// export const dynamic = "force-dynamic";
import redis from "@/lib/redis";

import {
  invalidateProductCache,
  CACHE_HIT_KEY,
  CACHE_MISS_KEY
} from "@/lib/cache";

export const dynamic = "force-dynamic";

// const HIT_KEY = "producthub:cache:stats:hits";
// const MISS_KEY = "producthub:cache:stats:misses";

type CacheKeyInfo = {
  key: string;
  type: string;
  ttl: number;
  memoryBytes: number | null;
};

function getInfoValue(info: string, field: string): string {
  const line = info
    .split("\r\n")
    .find((item) => item.startsWith(`${field}:`));

  return line ? line.split(":")[1] : "0";
}

// GET: Redis cache statistics, memory and keys
export async function GET() {
  try {
    const [hitValue, missValue, memoryInfo] = await Promise.all([
  redis.get(CACHE_HIT_KEY),
  redis.get(CACHE_MISS_KEY),
  redis.info("memory")
]);
    const hits = Number(hitValue ?? 0);
    const misses = Number(missValue ?? 0);
    const total = hits + misses;

    const usedMemory = Number(
      getInfoValue(memoryInfo, "used_memory")
    );

    const usedMemoryHuman = getInfoValue(
      memoryInfo,
      "used_memory_human"
    );

    // Find ProductHub Redis keys using SCAN.
    let cursor = "0";
    const keys: string[] = [];

    do {
      const [nextCursor, foundKeys] = await redis.scan(
        cursor,
        "MATCH",
        "producthub:*",
        "COUNT",
        100
      );

      cursor = nextCursor;
      keys.push(...foundKeys);
    } while (cursor !== "0");

    // Read type, TTL and memory for every discovered key.
    const keyDetails: CacheKeyInfo[] = await Promise.all(
      keys.map(async (key) => {
        const [type, ttl, memoryResult] = await Promise.all([
          redis.type(key),
          redis.ttl(key),
          redis.call("MEMORY", "USAGE", key)
        ]);

        return {
          key,
          type,
          ttl,
          memoryBytes:
            typeof memoryResult === "number"
              ? memoryResult
              : null
        };
      })
    );

    return Response.json({
      success: true,
      stats: {
        hits,
        misses,
        total,
        hitRate: total > 0 ? (hits / total) * 100 : 0,
        missRate: total > 0 ? (misses / total) * 100 : 0
      },
      memory: {
        usedBytes: usedMemory,
        usedHuman: usedMemoryHuman
      },
      keys: keyDetails,
      keyCount: keyDetails.length
    });
  } catch (error) {
    console.error("[Cache Monitor GET Error]", error);

    return Response.json(
      {
        success: false,
        message: "Unable to load Redis cache information."
      },
      { status: 500 }
    );
  }
}

// POST: Invalidate product cache
export async function POST() {
  try {
    await invalidateProductCache();

    return Response.json({
      success: true,
      message: "Product cache invalidated successfully."
    });
  } catch (error) {
    console.error("[Cache Monitor POST Error]", error);

    return Response.json(
      {
        success: false,
        message: "Unable to invalidate product cache."
      },
      { status: 500 }
    );
  }
}
