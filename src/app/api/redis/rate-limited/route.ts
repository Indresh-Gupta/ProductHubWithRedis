
// import { NextResponse } from "next/server";
// import redis from "@/lib/redis";

// export async function GET() {
//   try {
//     // Demo identifier.
//     // Real applications must derive this from a trusted identity
//     // or correctly configured client IP.
//     const userId = "demo-user";

//     const key = `producthub:ratelimit:${userId}`;

//     const limit = 5;
//     const windowSeconds = 60;

//     // Use a Redis transaction to increment and set expiry together
//     const results = await redis
//       .multi()
//       .incr(key)
//       .ttl(key)
//       .exec();

//     if (!results) {
//       throw new Error("Redis transaction failed");
//     }

//     const countResult = results[0];
//     const ttlResult = results[1];

//     if (countResult[0] || ttlResult[0]) {
//       throw new Error("Unable to update rate limit");
//     }

//     const requestCount = Number(countResult[1]);
//     let remainingTime = Number(ttlResult[1]);

//     // Set expiry on the first request
//     if (requestCount === 1 || remainingTime === -1) {
//       remainingTime = windowSeconds;

//       await redis.expire(key, windowSeconds);
//     }

//     const remainingRequests = Math.max(
//       0,
//       limit - requestCount
//     );

//     if (requestCount > limit) {
//       return NextResponse.json(
//         {
//           success: false,
//           message: "Too many requests. Please try again later.",
//           limit,
//           remainingRequests: 0,
//           retryAfter: remainingTime
//         },
//         {
//           status: 429,
//           headers: {
//             "Retry-After": String(Math.max(1, remainingTime))
//           }
//         }
//       );
//     }

//     return NextResponse.json({
//       success: true,
//       message: "Request allowed",
//       limit,
//       requestCount,
//       remainingRequests,
//       resetIn: remainingTime
//     });
//   } catch (error) {
//     console.error("Rate limiting error:", error);

//     return NextResponse.json(
//       {
//         success: false,
//         error: "Unable to check rate limit"
//       },
//       { status: 500 }
//     );
//   }
// }


import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

// Demo configuration:
// All requests to this endpoint share the same counter.
const DEMO_IDENTIFIER = "demo-user";

const REQUEST_LIMIT = 5;
const WINDOW_MS = 60 * 1000;

export async function GET() {
  try {
    const result = await checkRateLimit(
      DEMO_IDENTIFIER,
      REQUEST_LIMIT,
      WINDOW_MS
    );

    const headers = {
      "X-RateLimit-Limit": String(result.limit),
      "X-RateLimit-Remaining": String(result.remaining),
      "X-RateLimit-Requests": String(result.totalRequests),
      "X-RateLimit-Window": "60 seconds"
    };

    if (!result.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many requests. Please try again later.",
          rateLimit: result
        },
        {
          status: 429,
          headers: {
            ...headers,
            "Retry-After": String(result.retryAfterSeconds)
          }
        }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Request allowed.",
        rateLimit: result
      },
      {
        status: 200,
        headers
      }
    );
  } catch (error) {
    console.error("Rate limit error:", error);

    // Fail closed: don't allow requests if the limiter is unavailable.
    return NextResponse.json(
      {
        success: false,
        message: "Rate limiting service is temporarily unavailable."
      },
      { status: 503 }
    );
  }
}
