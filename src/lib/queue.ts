
// import "server-only";
// import { Queue } from "bullmq";

// const redisUrl =
//   process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

// const parsedRedisUrl = new URL(redisUrl);

// const connection = {
//   host: parsedRedisUrl.hostname,
//   port: Number(parsedRedisUrl.port || 6379),
//   maxRetriesPerRequest: null as null
// };

// export const emailQueue = new Queue(
//   "producthub-email",
//   {
//     connection
//   }
// );



import "server-only";
import { Queue } from "bullmq";

const redisUrl =
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

const parsedRedisUrl = new URL(redisUrl);

const connection = {
  host: parsedRedisUrl.hostname,
  port: Number(parsedRedisUrl.port || 6379),
  maxRetriesPerRequest: null as null
};

export const emailQueue = new Queue("producthub-email", {
  connection
});
