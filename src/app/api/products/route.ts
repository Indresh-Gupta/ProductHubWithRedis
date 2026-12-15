
import { NextRequest, NextResponse } from "next/server";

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

const NOTIFICATION_CHANNEL = "producthub:notifications";

export async function GET() {
  try {
    await connectDB();

    const result = await getOrSetJson(
      PRODUCT_LIST_KEY,
      PRODUCT_CACHE_TTL_SECONDS,
      async () => {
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
      { success: false, message: "Failed to fetch products" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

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

    await connectDB();

    // 1. Save the product in MongoDB.
    const product = await Product.create(validation.data);

    // 2. Clear the old product cache.
    await invalidateProductCache();

    // 3. Publish a product.created event to Redis Streams.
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
    } catch (streamError) {
      console.error("[Product Stream Error]", streamError);
    }

    // 4. Publish a real-time notification through Redis Pub/Sub.
    let notificationPublished = false;

    try {
      const notification = {
        id: crypto.randomUUID(),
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

    } catch (notificationError) {
      console.error(
        "[Product Notification Error]",
        notificationError
      );
    }

    // 5. Return the response.
    return NextResponse.json(
      {
        success: true,
        message: "Product created successfully",
        product,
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
      { success: false, message: "Failed to create product" },
      { status: 500 }
    );
  }
}
