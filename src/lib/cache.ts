
import redis from "@/lib/redis";

export const PRODUCT_LIST_KEY = "producthub:products:all";

export const PRODUCT_CACHE_TTL_SECONDS = 60;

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
  const cached = await redis.get(key);

  if (cached !== null) {
    return {
      value: JSON.parse(cached) as T,
      source: "redis"
    };
  }

  const value = await loader();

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
