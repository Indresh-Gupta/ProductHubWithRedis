
import redis from "@/lib/redis";

export const PRODUCT_LIST_KEY = "producthub:products:all";

export const PRODUCT_CACHE_TTL_SECONDS = 60;
export const SINGLE_PRODUCT_CACHE_TTL_SECONDS = 60;

export const CACHE_HIT_KEY = "producthub:cache:stats:hits";
export const CACHE_MISS_KEY = "producthub:cache:stats:misses";

export async function invalidateProductCache(productId?: string) {
  const keys = [PRODUCT_LIST_KEY];

  if (productId) {
    keys.push(`producthub:product:${productId}`);
  }

  await redis.del(...keys);
}

export async function getOrSetJson<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<{
  value: T;
  source: "redis" | "database";
}> {
  // Step 1: Check whether data already exists in Redis.
  const cached = await redis.get(key);

  // Step 2: Cache HIT.
  if (cached !== null) {
    await redis.incr(CACHE_HIT_KEY);

    return {
      value: JSON.parse(cached) as T,
      source: "redis"
    };
  }

  // Step 3: Cache MISS.
  await redis.incr(CACHE_MISS_KEY);

  // Fetch fresh data from the database.
  const value = await loader();

  // Step 4: Store the data in Redis for 60 seconds.
  await redis.set(
    key,
    JSON.stringify(value),
    "EX",
    ttlSeconds
  );

  return {
    value,
    source: "database"
  };
}
