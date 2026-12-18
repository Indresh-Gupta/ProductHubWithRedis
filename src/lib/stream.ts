
// import "server-only";

// Name of our Redis Stream.
export const PRODUCTHUB_STREAM = "producthub:events:stream";

// Consumer group name.
export const PRODUCTHUB_GROUP = "producthub-processors";

// Maximum number of events to keep in the stream.
export const STREAM_MAX_LENGTH = 1000;

export type ProductEventType =
  | "product.created"
  | "product.updated"
  | "product.deleted";