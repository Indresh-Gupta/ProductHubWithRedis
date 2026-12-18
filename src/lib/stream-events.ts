
// import { randomUUID } from "crypto";
// import redis from "@/lib/redis";

// import {
//   PRODUCTHUB_STREAM,
//   STREAM_MAX_LENGTH
// } from "@/lib/stream";

// type ProductEventType =
//   | "product.created"
//   | "product.updated";

// export async function publishProductEvent(
//   eventType: ProductEventType,
//   description: string,
//   data: Record<string, unknown>
// ) {
//   const eventId = randomUUID();
//   const createdAt = new Date().toISOString();

//   const streamId = await redis.xadd(
//     PRODUCTHUB_STREAM,
//     "MAXLEN",
//     "~",
//     STREAM_MAX_LENGTH,
//     "*",
//     "eventId",
//     eventId,
//     "eventType",
//     eventType,
//     "description",
//     description,
//     "data",
//     JSON.stringify(data),
//     "createdAt",
//     createdAt
//   );

//   return {
//     eventId,
//     streamId,
//     createdAt
//   };
// }


import { randomUUID } from "node:crypto";
import redis from "@/lib/redis";
import {
  PRODUCTHUB_STREAM,
  STREAM_MAX_LENGTH
} from "@/lib/stream";

// All product event types supported by the application.
export type ProductEventType =
  | "product.created"
  | "product.updated"
  | "product.deleted";

// Publishes a product event to Redis Streams.
export async function publishProductEvent(
  eventType: ProductEventType,
  description: string,
  data: Record<string, unknown>
) {
  // Generate a unique ID for this event.
  const eventId = randomUUID();

  // Store the event creation time.
  const createdAt = new Date().toISOString();

  // Add the event to the Redis Stream.
  const streamId = await redis.xadd(
    PRODUCTHUB_STREAM,
    "MAXLEN",
    "~",
    STREAM_MAX_LENGTH,
    "*",
    "eventId",
    eventId,
    "eventType",
    eventType,
    "description",
    description,
    "data",
    JSON.stringify(data),
    "createdAt",
    createdAt
  );

  return {
    eventId,
    streamId,
    createdAt
  };
}
