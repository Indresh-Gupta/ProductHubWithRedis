
import "server-only";
import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redisClient?: Redis;
};

const redis =
  globalForRedis.redisClient ??
  new Redis(
    process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
    {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: false
    }
  );

redis.on("connect", () => {
  console.info("[Redis] connected");
});

redis.on("error", (error) => {
  console.error("[Redis] error:", error.message);
});

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redisClient = redis;
}

export default redis;
