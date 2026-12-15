
import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { randomUUID } from "node:crypto";

import { connectDB } from "@/lib/mongodb";
import Product from "@/models/Product";
import redis from "@/lib/redis";

import { productSchema } from "@/lib/validation";

import {
  getOrSetJson,
  invalidateProductCache,
  SINGLE_PRODUCT_CACHE_TTL_SECONDS
} from "@/lib/cache";

import { publishProductEvent } from "@/lib/stream-events";

// Redis channel used by the Socket.IO server
const NOTIFICATION_CHANNEL = "producthub:notifications";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// Reusable function to publish real-time notifications
async function publishProductNotification(
  title: string,
  message: string,
  type: string
): Promise<boolean> {
  try {
    const notification = {
      id: randomUUID(),
      title,
      message,
      type,
      createdAt: new Date().toISOString()
    };

    await redis.publish(
      NOTIFICATION_CHANNEL,
      JSON.stringify(notification)
    );

    return true;
  } catch (error) {
    console.error("[Product Notification Error]", error);
    return false;
  }
}

// GET SINGLE PRODUCT
export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    if (!isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid product ID" },
        { status: 400 }
      );
    }

    await connectDB();

    const result = await getOrSetJson(
      `producthub:product:${id}`,
      SINGLE_PRODUCT_CACHE_TTL_SECONDS,
      async () => {
        const product = await Product.findById(id).lean();

        if (!product) {
          return null;
        }

        return {
          ...product,
          _id: product._id.toString()
        };
      }
    );

    if (!result.value) {
      return NextResponse.json(
        { success: false, message: "Product not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      source: result.source,
      product: result.value
    });

  } catch (error) {
    console.error("[Product GET Error]", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch product" },
      { status: 500 }
    );
  }
}

// UPDATE PRODUCT
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    if (!isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid product ID" },
        { status: 400 }
      );
    }

    const body = await request.json();

    const validation = productSchema.partial().safeParse(body);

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

    if (Object.keys(validation.data).length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "At least one field is required"
        },
        { status: 400 }
      );
    }

    await connectDB();

    const updatedProduct = await Product.findByIdAndUpdate(
      id,
      { $set: validation.data },
      {
        new: true,
        runValidators: true
      }
    );

    if (!updatedProduct) {
      return NextResponse.json(
        { success: false, message: "Product not found" },
        { status: 404 }
      );
    }

    // Invalidate product list and individual product caches.
    let cacheInvalidated = false;

    try {
      await invalidateProductCache(id);
      cacheInvalidated = true;
    } catch (error) {
      console.error("[Product Cache Invalidation Error]", error);
    }

    // Publish product.updated event to Redis Streams.
    let streamEvent = null;

    try {
      streamEvent = await publishProductEvent(
        "product.updated",
        `Product updated: ${updatedProduct.name}`,
        {
          productId: updatedProduct._id.toString(),
          name: updatedProduct.name,
          price: updatedProduct.price,
          category: updatedProduct.category,
          stock: updatedProduct.stock,
          updatedFields: Object.keys(validation.data)
        }
      );
    } catch (error) {
      console.error("[Product Stream Error]", error);
    }

    // Publish real-time update notification using Redis Pub/Sub.
    const notificationPublished = await publishProductNotification(
      "Product Updated",
      `${updatedProduct.name} has been updated successfully.`,
      "success"
    );

    return NextResponse.json({
      success: true,
      message: "Product updated successfully",
      product: updatedProduct,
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
    });

  } catch (error) {
    console.error("[Product PATCH Error]", error);

    return NextResponse.json(
      { success: false, message: "Failed to update product" },
      { status: 500 }
    );
  }
}

// DELETE PRODUCT
export async function DELETE(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    if (!isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid product ID" },
        { status: 400 }
      );
    }

    await connectDB();

    const deletedProduct = await Product.findByIdAndDelete(id);

    if (!deletedProduct) {
      return NextResponse.json(
        { success: false, message: "Product not found" },
        { status: 404 }
      );
    }

    // Invalidate product list and individual product caches.
    let cacheInvalidated = false;

    try {
      await invalidateProductCache(id);
      cacheInvalidated = true;
    } catch (error) {
      console.error("[Product Cache Invalidation Error]", error);
    }

    // Publish product.deleted event to Redis Streams.
    let streamEvent = null;

    try {
      streamEvent = await publishProductEvent(
        "product.deleted",
        `Product deleted: ${deletedProduct.name}`,
        {
          productId: deletedProduct._id.toString(),
          name: deletedProduct.name,
          price: deletedProduct.price,
          category: deletedProduct.category,
          stock: deletedProduct.stock
        }
      );
    } catch (error) {
      console.error("[Product Stream Error]", error);
    }

    // Publish real-time deletion notification using Redis Pub/Sub.
    const notificationPublished = await publishProductNotification(
      "Product Deleted",
      `${deletedProduct.name} has been deleted successfully.`,
      "success"
    );

    return NextResponse.json({
      success: true,
      message: "Product deleted successfully",
      product: {
        _id: deletedProduct._id.toString(),
        name: deletedProduct.name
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
    });

  } catch (error) {
    console.error("[Product DELETE Error]", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete product" },
      { status: 500 }
    );
  }
}
