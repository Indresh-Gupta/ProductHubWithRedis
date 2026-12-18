
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

import { connectDB } from "@/lib/mongodb";
import Product from "@/models/Product";
import redis from "@/lib/redis";
import { productSchema } from "@/lib/validation";

import {
  getOrSetJson,
  invalidateProductCache,
  PRODUCT_LIST_KEY,
  PRODUCT_CACHE_TTL_SECONDS
} from "@/lib/cache";

import { publishProductEvent } from "@/lib/stream-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NOTIFICATION_CHANNEL = "producthub:notifications";

// GET: Fetch all products.
export async function GET() {
  try {
    const result = await getOrSetJson(
      PRODUCT_LIST_KEY,
      PRODUCT_CACHE_TTL_SECONDS,
      async () => {
        // Connect to MongoDB only when cache misses.
        await connectDB();

        const products = await Product.find()
          .sort({ createdAt: -1 })
          .lean();

        return products.map((product) => ({
          ...product,
          _id: product._id.toString()
        }));
      }
    );

    return NextResponse.json({
      success: true,
      source: result.source,
      products: result.value
    });
  } catch (error) {
    console.error("[Products GET Error]", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch products"
      },
      { status: 500 }
    );
  }
}

// POST: Create a new product.
export async function POST(request: NextRequest) {
  try {
    // STEP 1: Read the data sent by the frontend.
    const body: unknown = await request.json();

    // STEP 2: Validate the incoming product data.
    const validation = productSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid product data",
          errors: validation.error.flatten()
        },
        { status: 400 }
      );
    }

    // STEP 3: Connect to MongoDB.
    await connectDB();

    // STEP 4: Save the product in MongoDB.
    const product = await Product.create(validation.data);

    // STEP 5: Invalidate old product cache.
    const cacheInvalidated = await invalidateProductCache();

    // STEP 6: Publish an event to Redis Streams.
    let streamEvent = null;

    try {
      streamEvent = await publishProductEvent(
        "product.created",
        `Product created: ${product.name}`,
        {
          productId: product._id.toString(),
          name: product.name,
          price: product.price,
          category: product.category,
          stock: product.stock
        }
      );
    } catch (error) {
      console.error("[Product Stream Error]", error);
    }

    // STEP 7: Publish a real-time notification using Pub/Sub.
    let notificationPublished = false;

    try {
      const notification = {
        id: randomUUID(),
        title: "New Product Created",
        message: `${product.name} has been added successfully.`,
        type: "success",
        createdAt: new Date().toISOString()
      };

      await redis.publish(
        NOTIFICATION_CHANNEL,
        JSON.stringify(notification)
      );

      notificationPublished = true;
    } catch (error) {
      console.error("[Product Notification Error]", error);
    }

    // STEP 8: Return the response.
    return NextResponse.json(
      {
        success: true,
        message: "Product created successfully",
        product: {
          ...product.toObject(),
          _id: product._id.toString()
        },
        cache: {
          invalidated: cacheInvalidated
        },
        stream: {
          published: streamEvent !== null,
          event: streamEvent
        },
        notification: {
          published: notificationPublished
        }
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Products POST Error]", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create product"
      },
      { status: 500 }
    );
  }
}
