import { setServers } from "node:dns/promises";
import "dotenv/config";
import Redis from "ioredis";
setServers(["8.8.8.8", "1.1.1.1"]);

const redisUrl =
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

// Create a separate Redis connection for subscribing.
const subscriber = new Redis(redisUrl);

// IMPORTANT: This must match the channel in the product API.
const channel = "producthub:notifications";

subscriber.on("connect", () => {
  console.log("[Subscriber] Connected to Redis");
});

subscriber.on("error", (error) => {
  console.error("[Subscriber] Redis error:", error.message);
});

// Subscribe to the notification channel.
async function startSubscriber() {
  await subscriber.subscribe(channel);

  console.log(`[Subscriber] Listening on ${channel}`);
}

// Receive messages published to this channel.
subscriber.on("message", (receivedChannel, message) => {
  console.log("\nNew notification received!");
  console.log("Channel:", receivedChannel);

  try {
    const data = JSON.parse(message);

    console.log("Notification ID:", data.id);
    console.log("Title:", data.title);
    console.log("Message:", data.message);
    console.log("Type:", data.type);
    console.log("Created at:", data.createdAt);
  } catch {
    console.log("Raw message:", message);
  }
});

startSubscriber().catch((error) => {
  console.error("[Subscriber] Unable to start:", error);
  process.exitCode = 1;
});
