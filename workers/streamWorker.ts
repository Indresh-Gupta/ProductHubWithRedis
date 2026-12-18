
import { setServers } from "node:dns/promises";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

import Redis from "ioredis";
import {
  PRODUCTHUB_STREAM,
  PRODUCTHUB_GROUP
} from "../src/lib/stream";

setServers(["8.8.8.8", "1.1.1.1"]);

const redisUrl =
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true
});

const consumerName = `producthub-consumer-${process.pid}`;

// An event must be idle for 30 seconds before
// another worker can claim it.
const MIN_IDLE_TIME_MS = 30_000;

const PENDING_BATCH_SIZE = 10;

interface StreamEvent {
  streamId: string;
  eventId: string;
  eventType: string;
  description: string;
  data: string;
  createdAt: string;
}

// Explicit types for Redis Stream responses.
type PendingMessage = [string, string, number, number];

type StreamMessage = [string, string[]];

type StreamReadResponse = [string, StreamMessage[]][];

type ClaimedMessages = StreamMessage[];

// Create the consumer group if it does not exist.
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

  // Add real business logic here when required.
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

// Process an event and acknowledge it only after success.
async function processAndAcknowledge(
  streamId: string,
  fields: string[]
) {
  const event = parseEvent(streamId, fields);

  try {
    await processEvent(event);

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

    // Do not acknowledge failed events.
    // They remain pending for recovery.
  }
}

// Find old pending events and claim them.
async function recoverPendingEvents() {
  const pendingMessages = (await redis.xpending(
    PRODUCTHUB_STREAM,
    PRODUCTHUB_GROUP,
    "-",
    "+",
    PENDING_BATCH_SIZE
  )) as PendingMessage[];

  for (const pendingMessage of pendingMessages) {
    const streamId = pendingMessage[0];
    const idleTime = Number(pendingMessage[2]);

    // Do not claim an event that may still be processing.
    if (idleTime < MIN_IDLE_TIME_MS) {
      continue;
    }

    console.log("----------------------------------");
    console.log("Recovering pending event:", streamId);
    console.log("Idle time (ms):", idleTime);

    // Transfer the pending event to this consumer.
    const claimedMessages = (await redis.xclaim(
      PRODUCTHUB_STREAM,
      PRODUCTHUB_GROUP,
      consumerName,
      MIN_IDLE_TIME_MS,
      streamId
    )) as ClaimedMessages;

    for (const [claimedStreamId, fields] of claimedMessages) {
      console.log("Pending event claimed:", claimedStreamId);

      await processAndAcknowledge(
        claimedStreamId,
        fields
      );
    }
  }
}

// Read and process new events continuously.
async function startWorker() {
  await createConsumerGroup();

  console.log("ProductHub Redis Stream worker started.");
  console.log("Consumer:", consumerName);
  console.log("Pending event recovery enabled.");
  console.log("Minimum idle time:", MIN_IDLE_TIME_MS, "ms");

  while (true) {
    try {
      // First recover old pending events.
      await recoverPendingEvents();

      // Then read new events.
      const response = (await redis.xreadgroup(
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
      )) as StreamReadResponse | null;

      if (!response) {
        continue;
      }

      for (const [, messages] of response) {
        for (const [streamId, fields] of messages) {
          await processAndAcknowledge(streamId, fields);
        }
      }
    } catch (error) {
      console.error("Stream worker error:", error);

      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}

redis.on("error", (error) => {
  console.error("Redis connection error:", error.message);
});

startWorker().catch((error) => {
  console.error("Unable to start stream worker:", error);
  process.exitCode = 1;
});
