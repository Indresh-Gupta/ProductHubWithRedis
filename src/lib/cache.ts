
// import redis from "@/lib/redis";

// export const PRODUCT_LIST_KEY = "producthub:products:all";

// export const PRODUCT_CACHE_TTL_SECONDS = 60;
// export const SINGLE_PRODUCT_CACHE_TTL_SECONDS = 60;

// export const CACHE_HIT_KEY = "producthub:cache:stats:hits";
// export const CACHE_MISS_KEY = "producthub:cache:stats:misses";

// export async function invalidateProductCache(productId?: string) {
//   const keys = [PRODUCT_LIST_KEY];

//   if (productId) {
//     keys.push(`producthub:product:${productId}`);
//   }

//   await redis.del(...keys);
// }

// export async function getOrSetJson<T>(
//   key: string,
//   ttlSeconds: number,
//   loader: () => Promise<T>
// ): Promise<{
//   value: T;
//   source: "redis" | "database";
// }> {
//   // Step 1: Check whether data already exists in Redis.
//   const cached = await redis.get(key);

//   // Step 2: Cache HIT.
//   if (cached !== null) {
//     await redis.incr(CACHE_HIT_KEY);

//     return {
//       value: JSON.parse(cached) as T,
//       source: "redis"
//     };
//   }

//   // Step 3: Cache MISS.
//   await redis.incr(CACHE_MISS_KEY);

//   // Fetch fresh data from the database.
//   const value = await loader();

//   // Step 4: Store the data in Redis for 60 seconds.
//   await redis.set(
//     key,
//     JSON.stringify(value),
//     "EX",
//     ttlSeconds
//   );

//   return {
//     value,
//     source: "database"
//   };
// }


import redis from "@/lib/redis";

// Redis key for storing the complete product list.
export const PRODUCT_LIST_KEY = "producthub:products:all";

// Cache expiration time: 60 seconds.
export const PRODUCT_CACHE_TTL_SECONDS = 60;

// Cache expiration time for an individual product.
export const SINGLE_PRODUCT_CACHE_TTL_SECONDS = 60;

// Redis keys used to track cache performance.
export const CACHE_HIT_KEY = "producthub:cache:stats:hits";
export const CACHE_MISS_KEY = "producthub:cache:stats:misses";

// Increase a Redis counter without breaking the API if Redis fails.
async function incrementStat(key: string) {
  try {
    await redis.incr(key);
  } catch (error) {
    console.warn(`[Cache] Could not update ${key}:`, error);
  }
}

// Main reusable cache function.
export async function getOrSetJson<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<{
  value: T;
  source: "redis" | "database";
}> {
  // STEP 1: Try to get data from Redis.
  try {
    const cached = await redis.get(key);

    // STEP 2: If the key exists, return cached data.
    if (cached !== null) {
      try {
        const value = JSON.parse(cached) as T;

        await incrementStat(CACHE_HIT_KEY);

        return {
          value,
          source: "redis"
        };
      } catch (parseError) {
        console.warn(
          `[Cache] Invalid JSON for ${key}; refreshing it.`,
          parseError
        );

        // Remove corrupted cache data.
        try {
          await redis.del(key);
        } catch {
          // Continue to the database.
        }
      }
    }
  } catch (redisError) {
    console.warn(
      `[Cache] Redis read failed for ${key}; using MongoDB.`,
      redisError
    );
  }

  // STEP 3: Redis did not provide usable data.
  await incrementStat(CACHE_MISS_KEY);

  // STEP 4: Execute the database function.
  const value = await loader();

  // STEP 5: Try to save the database result in Redis.
  try {
    await redis.set(
      key,
      JSON.stringify(value),
      "EX",
      ttlSeconds
    );
  } catch (redisError) {
    console.warn(
      `[Cache] Redis write failed for ${key}; returning database data.`,
      redisError
    );
  }

  // STEP 6: Return the database result.
  return {
    value,
    source: "database"
  };
}

// Remove the product-list cache and optional individual product cache.
export async function invalidateProductCache(
  productId?: string
): Promise<boolean> {
  const keys = [PRODUCT_LIST_KEY];

  if (productId) {
    keys.push(`producthub:product:${productId}`);
  }

  try {
    await redis.del(...keys);
    return true;
  } catch (error) {
    console.error(
      "[Cache] Product cache invalidation failed:",
      error
    );
    return false;
  }
}

// Remove every product cache using SCAN.
export async function invalidateAllProductCaches(): Promise<number> {
  let cursor = "0";
  let deletedCount = 0;
  let batch: string[] = [];

  do {
    const [nextCursor, keys] = await redis.scan(
      cursor,
      "MATCH",
      "producthub:product:*",
      "COUNT",
      100
    );

    cursor = nextCursor;
    batch.push(...keys);

    if (batch.length >= 100) {
      deletedCount += await redis.del(...batch);
      batch = [];
    }
  } while (cursor !== "0");

  batch.push(PRODUCT_LIST_KEY);

  if (batch.length > 0) {
    deletedCount += await redis.del(...batch);
  }

  return deletedCount;
}
