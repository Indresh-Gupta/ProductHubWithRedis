
import { NextResponse } from "next/server";
import redis from "@/lib/redis";

export async function GET() {
  try {
    // All demo keys use this common prefix
    const prefix = "producthub:lab";

    const keys = [
      `${prefix}:string`,
      `${prefix}:list`,
      `${prefix}:set`,
      `${prefix}:hash`,
      `${prefix}:sortedset`
    ];

    // Remove previous demo data so every run starts clean
    await redis.del(...keys);

    // --------------------------------
    // 1. STRINGS
    // --------------------------------

    await redis.set(
      `${prefix}:string`,
      "Redis is working!"
    );

    const stringValue = await redis.get(
      `${prefix}:string`
    );

    // --------------------------------
    // 2. LISTS
    // --------------------------------

    await redis.lpush(
      `${prefix}:list`,
      "Login",
      "Viewed Products",
      "Added to Cart"
    );

    const listValues = await redis.lrange(
      `${prefix}:list`,
      0,
      -1
    );

    // --------------------------------
    // 3. SETS
    // --------------------------------

    await redis.sadd(
      `${prefix}:set`,
      "Electronics",
      "Clothing",
      "Books",
      "Electronics"
    );

    const setValues = await redis.smembers(
      `${prefix}:set`
    );

    // --------------------------------
    // 4. HASHES
    // --------------------------------

    await redis.hset(
      `${prefix}:hash`,
      {
        name: "Indresh",
        email: "indresh@example.com",
        role: "developer"
      }
    );

    const hashValues = await redis.hgetall(
      `${prefix}:hash`
    );

    // --------------------------------
    // 5. SORTED SETS
    // --------------------------------

    await redis.zadd(
      `${prefix}:sortedset`,
      100,
      "Player A",
      250,
      "Player B",
      180,
      "Player C"
    );

    const sortedSetValues = await redis.zrevrange(
      `${prefix}:sortedset`,
      0,
      -1,
      "WITHSCORES"
    );

    // Give demo data a 5-minute expiry
    for (const key of keys) {
      await redis.expire(key, 300);
    }

    // Send all results to frontend
    return NextResponse.json({
      success: true,
      message: "Redis data structures demonstrated successfully",

      results: {
        strings: {
          description: "Stores simple key-value data",
          value: stringValue
        },

        lists: {
          description: "Stores ordered collections",
          values: listValues
        },

        sets: {
          description: "Stores unique values",
          values: setValues
        },

        hashes: {
          description: "Stores field-value objects",
          values: hashValues
        },

        sortedSets: {
          description: "Stores unique members with scores",
          values: sortedSetValues
        }
      }
    });
  } catch (error) {
    console.error("Redis structures error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to demonstrate Redis data structures"
      },
      { status: 500 }
    );
  }
}
