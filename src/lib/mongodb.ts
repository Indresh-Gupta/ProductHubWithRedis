
// import "server-only";
// import mongoose from "mongoose";

// const uri = process.env.MONGODB_URI;

// if (!uri) {
//   throw new Error("MONGODB_URI is missing in .env.local");
// }

// type MongooseCache = {
//   conn: typeof mongoose | null;
//   promise: Promise<typeof mongoose> | null;
// };

// const globalForMongoose = globalThis as typeof globalThis & {
//   mongooseCache?: MongooseCache;
// };

// const cache = globalForMongoose.mongooseCache ?? {
//   conn: null,
//   promise: null
// };

// globalForMongoose.mongooseCache = cache;

// export async function connectDB() {
//   if (cache.conn) {
//     return cache.conn;
//   }

//   if (!cache.promise) {
//     cache.promise = mongoose.connect(uri);
//   }

//   cache.conn = await cache.promise;

//   return cache.conn;
// }


import "server-only";
import mongoose from "mongoose";

type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as typeof globalThis & {
  mongooseCache?: MongooseCache;
};

const cache = globalForMongoose.mongooseCache ?? {
  conn: null,
  promise: null
};

globalForMongoose.mongooseCache = cache;

export async function connectDB() {
  if (cache.conn) {
    return cache.conn;
  }

  if (!cache.promise) {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
      throw new Error("MONGODB_URI is missing in .env.local");
    }

    cache.promise = mongoose.connect(uri);
  }

  cache.conn = await cache.promise;

  return cache.conn;
}

