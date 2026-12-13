
import "server-only";
import redis from "@/lib/redis";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  totalRequests: number;
  retryAfterSeconds: number;
}

// Lua script: increment the counter and set its expiry atomically.
const rateLimitScript = `
  local current = redis.call("INCR", KEYS[1])

  if current == 1 then
    redis.call("PEXPIRE", KEYS[1], ARGV[1])
  end

  local ttl = redis.call("PTTL", KEYS[1])

  return { current, ttl }
`;

export async function checkRateLimit(
  identifier: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  if (!identifier.trim()) {
    throw new Error("Rate limit identifier is required.");
  }

  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error("Rate limit must be a positive integer.");
  }

  if (!Number.isInteger(windowMs) || windowMs < 1) {
    throw new Error("Rate limit window must be positive.");
  }

  const key = `producthub:rate-limit:${identifier}`;

  // Redis executes the script atomically.
  const result = (await redis.eval(
    rateLimitScript,
    1,
    key,
    windowMs
  )) as [number, number];

  const totalRequests = Number(result[0]);
  const ttlMilliseconds = Math.max(0, Number(result[1]));

  const allowed = totalRequests <= limit;

  return {
    allowed,
    limit,
    totalRequests,
    remaining: Math.max(0, limit - totalRequests),
    retryAfterSeconds: Math.ceil(ttlMilliseconds / 1000)
  };
}
