
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { emailQueue } from "@/lib/queue";

export const runtime = "nodejs";

const emailSchema = z.object({
  to: z.string().email(),
  subject: z.string().trim().min(2).max(150),
  message: z.string().trim().min(2).max(2000),
  simulateFailure: z.boolean().optional().default(false)
});

// Add a new email job to BullMQ.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const validation = emailSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid email job data.",
          errors: validation.error.flatten()
        },
        { status: 400 }
      );
    }

    const job = await emailQueue.add(
      "send-demo-email",
      validation.data,
      {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 2000
        },
        removeOnComplete: 100,
        removeOnFail: 200
      }
    );

    return NextResponse.json(
      {
        success: true,
        message: "Email job added to the queue.",
        jobId: job.id
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Email queue error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to add the email job."
      },
      { status: 500 }
    );
  }
}

// Get the current queue counts.
export async function GET() {
  try {
    const counts = await emailQueue.getJobCounts(
      "waiting",
      "active",
      "completed",
      "failed",
      "delayed"
    );

    return NextResponse.json({
      success: true,
      queue: "producthub-email",
      counts
    });
  } catch (error) {
    console.error("Queue status error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to get queue status."
      },
      { status: 500 }
    );
  }
}
