import { setServers } from "node:dns/promises";
import dotenv from "dotenv";
import { createServer } from "node:http";
import Redis from "ioredis";
import { Server } from "socket.io";

setServers(["8.8.8.8", "1.1.1.1"]);

dotenv.config({ path: ".env.local" });

const PORT = 3001;
const CHANNEL = "producthub:notifications";

const httpServer = createServer();

const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

const redisSubscriber = new Redis(
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379"
);

redisSubscriber.on("connect", () => {
  console.log("[Notification Server] Redis connected");
});

redisSubscriber.on("error", (error) => {
  console.error("[Notification Server] Redis error:", error.message);
});

io.on("connection", (socket) => {
  console.log("[Socket.IO] Browser connected:", socket.id);

  socket.on("disconnect", () => {
    console.log("[Socket.IO] Browser disconnected:", socket.id);
  });
});

async function startServer() {
  try {
    await redisSubscriber.subscribe(CHANNEL);

    console.log(`[Redis Pub/Sub] Subscribed to ${CHANNEL}`);

    redisSubscriber.on("message", (channel, message) => {
      if (channel !== CHANNEL) return;

      try {
        const notification = JSON.parse(message);

        // Send the notification to all connected browsers.
        io.emit("notification", notification);

        console.log("[Notification sent]", notification.title);
      } catch (error) {
        console.error("[Notification Parse Error]", error);
      }
    });

    httpServer.listen(PORT, () => {
      console.log(
        `[Socket.IO] Notification server running on http://localhost:${PORT}`
      );
    });
  } catch (error) {
    console.error("[Notification Server Startup Error]", error);
    process.exit(1);
  }
}

startServer();
