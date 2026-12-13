
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

import Redis from "ioredis";
import {
  PRODUCTHUB_STREAM,
  PRODUCTHUB_GROUP
} from "../src/lib/stream";

const redisUrl =
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true
});

const consumerName = `producthub-consumer-${process.pid}`;

interface StreamEvent {
  streamId: string;
  eventId: string;
  eventType: string;
  description: string;
  data: string;
  createdAt: string;
}

// Create the consumer group if it does not already exist.
async function createConsumerGroup() {
  try {
    await redis.xgroup(
      "CREATE",
      PRODUCTHUB_STREAM,
      PRODUCTHUB_GROUP,
      "0",
      "MKSTREAM"
    );

    console.log("Redis consumer group created.");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : String(error);

    if (!message.includes("BUSYGROUP")) {
      throw error;
    }

    console.log("Redis consumer group already exists.");
  }
}

// Process one event.
async function processEvent(event: StreamEvent) {
  console.log("----------------------------------");
  console.log("Processing Redis Stream event");
  console.log("Stream ID:", event.streamId);
  console.log("Event ID:", event.eventId);
  console.log("Event type:", event.eventType);
  console.log("Description:", event.description);
  console.log("Data:", event.data);
  console.log("----------------------------------");

  // Simulate processing time.
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // Add your real business logic here later.
  console.log("Event processed successfully:", event.streamId);
}

// Convert Redis field-value pairs into an event object.
function parseEvent(
  streamId: string,
  fields: string[]
): StreamEvent {
  const event: Record<string, string> = {};

  for (let index = 0; index < fields.length; index += 2) {
    event[fields[index]] = fields[index + 1];
  }

  return {
    streamId,
    eventId: event.eventId ?? "",
    eventType: event.eventType ?? "",
    description: event.description ?? "",
    data: event.data ?? "{}",
    createdAt: event.createdAt ?? ""
  };
}

// Read and process new events continuously.
async function startWorker() {
  await createConsumerGroup();

  console.log("ProductHub Redis Stream worker started.");
  console.log("Consumer:", consumerName);

  while (true) {
    try {
      const response = await redis.xreadgroup(
        "GROUP",
        PRODUCTHUB_GROUP,
        consumerName,
        "COUNT",
        5,
        "BLOCK",
        5000,
        "STREAMS",
        PRODUCTHUB_STREAM,
        ">"
      );

      if (!response) {
        continue;
      }

      for (const [, messages] of response) {
        for (const [streamId, fields] of messages) {
          const event = parseEvent(streamId, fields);

          try {
            await processEvent(event);

            // Acknowledge only after successful processing.
            await redis.xack(
              PRODUCTHUB_STREAM,
              PRODUCTHUB_GROUP,
              streamId
            );

            console.log("Event acknowledged:", streamId);
          } catch (error) {
            console.error(
              "Event processing failed:",
              streamId,
              error
            );

            // Do not acknowledge a failed event.
            // It remains pending for later recovery.
          }
        }
      }
    } catch (error) {
      console.error("Stream worker error:", error);

      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}

startWorker().catch((error) => {
  console.error("Unable to start stream worker:", error);
  process.exitCode = 1;
});
