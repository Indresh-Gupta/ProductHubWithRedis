
import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import redis from "@/lib/redis";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        {
          success: false,
          error: "Please provide a valid email address"
        },
        { status: 400 }
      );
    }

    // Generate a secure six-digit OTP
    const otp = randomInt(100000, 1000000).toString();

    // Create a unique Redis key for this email
    const otpKey = `producthub:otp:${email}`;

    // Store OTP for five minutes
    await redis.set(otpKey, otp, "EX", 300);

    // DEMO ONLY: Return OTP in response so you can test locally.
    // A real application must send it through an email/SMS provider.
    if (process.env.OTP_DEMO_MODE !== "true") {
      return NextResponse.json({
        success: true,
        message: "OTP generated. Connect an email provider to deliver it."
      });
    }

    return NextResponse.json({
      success: true,
      message: "OTP generated successfully",
      demoOtp: otp,
      expiresIn: 300
    });
  } catch (error) {
    console.error("OTP generation error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to generate OTP"
      },
      { status: 500 }
    );
  }
}
