
import dotenv from "dotenv";
import Redis from "ioredis";
import { spawn } from "child_process";
import { randomUUID } from "crypto";
// import path from "path";

dotenv.config({ path: ".env.local" });

import {
  PRODUCTHUB_STREAM,
  PRODUCTHUB_GROUP
} from "../src/lib/stream";

const redisUrl =
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

const redis = new Redis(redisUrl);

async function main() {
  const testConsumer = `recovery-test-${process.pid}`;
  const eventId = randomUUID();

  try {
    console.log("\nSTEP 1: Checking Redis consumer group...");

    try {
      await redis.xgroup(
        "CREATE",
        PRODUCTHUB_STREAM,
        PRODUCTHUB_GROUP,
        "0",
        "MKSTREAM"
      );
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !error.message.includes("BUSYGROUP")
      ) {
        throw error;
      }
    }

    const pending = await redis.xpending(
      PRODUCTHUB_STREAM,
      PRODUCTHUB_GROUP
    );

    if (Number(pending[0]) > 0) {
      throw new Error(
        "Existing pending events were found. " +
        "Please check them before running this isolated test."
      );
    }

    console.log("Consumer group is ready.");
    console.log("\nSTEP 2: Creating a test Stream event...");

    const streamId = await redis.xadd(
      PRODUCTHUB_STREAM,
      "*",
      "eventId",
      eventId,
      "eventType",
      "product.recovery.test",
      "description",
      "Temporary pending recovery test",
      "data",
      JSON.stringify({ test: true }),
      "createdAt",
      new Date().toISOString()
    );

    console.log("Test event created:", streamId);

    console.log("\nSTEP 3: Delivering event without acknowledging it...");

    const response = await redis.xreadgroup(
      "GROUP",
      PRODUCTHUB_GROUP,
      testConsumer,
      "COUNT",
      1,
      "STREAMS",
      PRODUCTHUB_STREAM,
      ">"
    );

    if (!response || response.length === 0) {
      throw new Error("Test event was not delivered.");
    }

    const deliveredId = response[0][1][0][0];

    if (deliveredId !== streamId) {
      throw new Error(
        "Unexpected event was delivered. Stopping the test safely."
      );
    }

    console.log("Event delivered but NOT acknowledged.");
    console.log("The event is now pending in Redis.");

    console.log("\nSTEP 4: Waiting 31 seconds...");
    console.log("This allows the event to become eligible for recovery.");

    await new Promise((resolve) => setTimeout(resolve, 31_000));

    console.log("\nSTEP 5: Starting your actual Stream worker...");

    const worker = spawn(
      process.execPath,
      ["--import", "tsx", "workers/streamWorker.ts"],
      {
        stdio: ["ignore", "pipe", "pipe"],
        cwd: process.cwd()
      }
    );

    let output = "";
    let finished = false;

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        if (!finished) {
          finished = true;
          reject(
            new Error("Recovery test timed out. Check worker output.")
          );
        }
      }, 45_000);

      const checkOutput = (chunk: Buffer) => {
        const message = chunk.toString();

        output += message;
        process.stdout.write(message);

        if (
          output.includes(`Recovering pending event: ${streamId}`) &&
          output.includes(`Event acknowledged: ${streamId}`)
        ) {
          if (!finished) {
            finished = true;
            clearTimeout(timeout);
            resolve();
          }
        }
      };

      worker.stdout.on("data", checkOutput);

      worker.stderr.on("data", (chunk: Buffer) => {
        process.stderr.write(chunk);
      });

      worker.on("error", (error) => {
        if (!finished) {
          finished = true;
          clearTimeout(timeout);
          reject(error);
        }
      });

      worker.on("close", (code) => {
        if (!finished) {
          finished = true;
          clearTimeout(timeout);
          reject(
            new Error(`Stream worker stopped unexpectedly: ${code}`)
          );
        }
      });
    });

    console.log("\n====================================");
    console.log("SUCCESS: PENDING RECOVERY TEST PASSED");
    console.log("The worker recovered and acknowledged the test event.");
    console.log("====================================");

    worker.kill();
  } finally {
    await redis.quit();
  }
}

main().catch((error) => {
  console.error("\nRECOVERY TEST FAILED:");
  console.error(error);
  process.exitCode = 1;
});
