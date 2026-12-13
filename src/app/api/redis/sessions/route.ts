
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import redis from "@/lib/redis";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const userId =
      typeof body.userId === "string"
        ? body.userId.trim()
        : "";

    if (!userId || userId.length > 100) {
      return NextResponse.json(
        {
          success: false,
          error: "A valid userId is required"
        },
        { status: 400 }
      );
    }

    // Generate a unique session ID
    const sessionId = randomUUID();

    const sessionData = {
      userId,
      createdAt: new Date().toISOString()
    };

    const sessionKey = `producthub:session:${sessionId}`;

    // Store session for 30 minutes
    await redis.set(
      sessionKey,
      JSON.stringify(sessionData),
      "EX",
      1800
    );

    return NextResponse.json({
      success: true,
      message: "Session created successfully",
      sessionId,
      sessionData,
      expiresIn: 1800
    });
  } catch (error) {
    console.error("Session creation error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to create session"
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const sessionId = searchParams.get("sessionId");

    if (!sessionId) {
      return NextResponse.json(
        {
          success: false,
          error: "Session ID is required"
        },
        { status: 400 }
      );
    }

    const sessionKey = `producthub:session:${sessionId}`;

    const session = await redis.get(sessionKey);

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          error: "Session expired or not found"
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Session found",
      session: JSON.parse(session)
    });
  } catch (error) {
    console.error("Session retrieval error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to retrieve session"
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const sessionId = searchParams.get("sessionId");

    if (!sessionId) {
      return NextResponse.json(
        {
          success: false,
          error: "Session ID is required"
        },
        { status: 400 }
      );
    }

    const deleted = await redis.del(
      `producthub:session:${sessionId}`
    );

    return NextResponse.json({
      success: true,
      message: deleted
        ? "Session deleted successfully"
        : "Session was not found"
    });
  } catch (error) {
    console.error("Session deletion error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to delete session"
      },
      { status: 500 }
    );
  }
}
