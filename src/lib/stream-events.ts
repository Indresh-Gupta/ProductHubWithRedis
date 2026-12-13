
import { randomUUID } from "crypto";
import redis from "@/lib/redis";

import {
  PRODUCTHUB_STREAM,
  STREAM_MAX_LENGTH
} from "@/lib/stream";

type ProductEventType =
  | "product.created"
  | "product.updated";

export async function publishProductEvent(
  eventType: ProductEventType,
  description: string,
  data: Record<string, unknown>
) {
  const eventId = randomUUID();
  const createdAt = new Date().toISOString();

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
