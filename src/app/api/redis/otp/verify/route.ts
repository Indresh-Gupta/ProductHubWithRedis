
import { NextResponse } from "next/server";
import redis from "@/lib/redis";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const otp =
      typeof body.otp === "string"
        ? body.otp.trim()
        : "";

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^\d{6}$/.test(otp)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Valid email and six-digit OTP are required"
        },
        { status: 400 }
      );
    }

    const otpKey = `producthub:otp:${email}`;

    // Retrieve the stored OTP
    const storedOtp = await redis.get(otpKey);

    if (!storedOtp) {
      return NextResponse.json(
        {
          success: false,
          error: "OTP expired or does not exist"
        },
        { status: 400 }
      );
    }

    if (storedOtp !== otp) {
      return NextResponse.json(
        {
          success: false,
          error: "Incorrect OTP"
        },
        { status: 400 }
      );
    }

    // Delete OTP after successful verification
    await redis.del(otpKey);

    return NextResponse.json({
      success: true,
      message: "OTP verified successfully"
    });
  } catch (error) {
    console.error("OTP verification error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to verify OTP"
      },
      { status: 500 }
    );
  }
}
