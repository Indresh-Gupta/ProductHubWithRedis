
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import redis from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Redis Sorted Set key.
const LEADERBOARD_KEY = "producthub:analytics:leaderboard";

// Validate incoming leaderboard data.
const updateSchema = z.object({
  member: z.string().trim().min(1).max(100),
  score: z.number().finite(),
  action: z.enum(["increment", "set"]).default("increment")
});

// Reusable function to read leaderboard data.
async function readLeaderboard(limit: number) {
  const raw = await redis.zrevrange(
    LEADERBOARD_KEY,
    0,
    limit - 1,
    "WITHSCORES"
  );

  const entries = [];

  for (let i = 0; i < raw.length; i += 2) {
    entries.push({
      member: raw[i],
      score: Number(raw[i + 1]),
      rank: entries.length + 1
    });
  }

  return entries;
}

// GET /api/redis/leaderboard?limit=10
// Retrieve leaderboard members.
export async function GET(request: NextRequest) {
  try {
    const requestedLimit = Number(
      request.nextUrl.searchParams.get("limit") ?? 10
    );

    const limit = Number.isInteger(requestedLimit)
      ? Math.min(100, Math.max(1, requestedLimit))
      : 10;

    const leaderboard = await readLeaderboard(limit);

    return NextResponse.json({
      success: true,
      key: LEADERBOARD_KEY,
      total: leaderboard.length,
      leaderboard
    });

  } catch (error) {
    console.error("[Leaderboard GET Error]", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to read leaderboard."
      },
      { status: 500 }
    );
  }
}

// POST /api/redis/leaderboard
// Add or update a leaderboard member.
export async function POST(request: NextRequest) {
  try {
    const parsed = updateSchema.safeParse(
      await request.json()
    );

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid leaderboard data.",
          errors: parsed.error.flatten()
        },
        { status: 400 }
      );
    }

    const { member, score, action } = parsed.data;

    let newScore: string;

    if (action === "increment") {
      newScore = await redis.zincrby(
        LEADERBOARD_KEY,
        score,
        member
      );
    } else {
      await redis.zadd(
        LEADERBOARD_KEY,
        score,
        member
      );

      newScore = String(score);
    }

    return NextResponse.json({
      success: true,
      message: "Leaderboard updated.",
      member,
      score: Number(newScore),
      leaderboard: await readLeaderboard(10)
    });

  } catch (error) {
    console.error("[Leaderboard POST Error]", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update leaderboard."
      },
      { status: 500 }
    );
  }
}

// DELETE /api/redis/leaderboard?member=Laptop
// Remove a member from the leaderboard.
export async function DELETE(request: NextRequest) {
  try {
    const member = request.nextUrl.searchParams
      .get("member")
      ?.trim();

    if (!member || member.length > 100) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid member query parameter is required."
        },
        { status: 400 }
      );
    }

    const removed = await redis.zrem(
      LEADERBOARD_KEY,
      member
    );

    return NextResponse.json({
      success: true,
      removed: removed === 1,
      member,
      leaderboard: await readLeaderboard(10)
    });

  } catch (error) {
    console.error("[Leaderboard DELETE Error]", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to remove leaderboard member."
      },
      { status: 500 }
    );
  }
}
