import { setServers } from "node:dns/promises";

import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

import { Worker, type Job } from "bullmq";

setServers(["8.8.8.8", "1.1.1.1"]);
interface EmailJobData {
  to: string;
  subject: string;
  message: string;
  simulateFailure: boolean;
}

const redisUrl =
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

const parsedRedisUrl = new URL(redisUrl);

const connection = {
  host: parsedRedisUrl.hostname,
  port: Number(parsedRedisUrl.port || 6379),
  maxRetriesPerRequest: null as null
};

// This function simulates email processing.
// It does not send a real email.
async function sendDemoEmail(
  job: Job<EmailJobData>
) {
  const { to, subject, message, simulateFailure } =
    job.data;

  console.log("--------------------------------");
  console.log("Processing email job:", job.id);
  console.log("Recipient:", to);
  console.log("Subject:", subject);
  console.log("Message:", message);

  // Simulate a temporary failure on the first attempt.
  if (simulateFailure && job.attemptsMade === 0) {
    console.log("Simulating a temporary failure...");

    throw new Error("Simulated email processing failure");
  }

  // Simulate successful processing.
  console.log("Demo email processed successfully!");
  console.log("--------------------------------");

  return {
    success: true,
    recipient: to,
    processedAt: new Date().toISOString()
  };
}

// Create a worker for the same queue used by the API.
const emailWorker = new Worker<EmailJobData>(
  "producthub-email",
  async (job) => {
    return await sendDemoEmail(job);
  },
  {
    connection,
    concurrency: 5
  }
);

// Called when a job completes successfully.
emailWorker.on("completed", (job, result) => {
  console.log("Job completed:", job.id);
  console.log("Result:", result);
});

// Called when a job fails.
emailWorker.on("failed", (job, error) => {
  console.error("Job failed:", job?.id);
  console.error("Reason:", error.message);
});

// Called when the worker has an error.
emailWorker.on("error", (error) => {
  console.error("Worker error:", error);
});

console.log("ProductHub email worker is running...");
