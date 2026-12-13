
import "dotenv/config";
import Redis from "ioredis";

const redisUrl =
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

// Create a separate Redis connection for subscribing
const subscriber = new Redis(redisUrl);

const channel = "producthub:chat";

subscriber.on("connect", () => {
  console.log("[Subscriber] Connected to Redis");
});

subscriber.on("error", (error) => {
  console.error("[Subscriber] Redis error:", error.message);
});

// Subscribe to the channel
async function startSubscriber() {
  await subscriber.subscribe(channel);

  console.log(`[Subscriber] Listening on ${channel}`);
}

subscriber.on("message", (receivedChannel, message) => {
  console.log("\nNew message received!");
  console.log("Channel:", receivedChannel);

  try {
    const data = JSON.parse(message);
    console.log("Message:", data.message);
    console.log("Created at:", data.createdAt);
  } catch {
    console.log("Raw message:", message);
  }
});

startSubscriber().catch((error) => {
  console.error("Unable to start subscriber:", error);
  process.exitCode = 1;
});
