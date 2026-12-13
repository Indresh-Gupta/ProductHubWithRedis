
// import { NextResponse } from "next/server";
// import mongoose from "mongoose";

// import { connectDB } from "@/lib/mongodb";
// import redis from "@/lib/redis";
// import Product from "@/models/Product";
// import { productSchema } from "@/lib/validation";

// import { invalidateProductCache } from "@/lib/cache";

// type RouteContext = {
//   params: Promise<{ id: string }>;
// };

// function formatProduct(product: {
//   _id: mongoose.Types.ObjectId;
//   name: string;
//   description: string;
//   price: number;
//   category: string;
//   stock: number;
//   createdAt?: Date;
//   updatedAt?: Date;
// }) {
//   return {
//     _id: product._id.toString(),
//     name: product.name,
//     description: product.description,
//     price: product.price,
//     category: product.category,
//     stock: product.stock,
//     createdAt: product.createdAt,
//     updatedAt: product.updatedAt
//   };
// }

// // GET: Fetch one product
// export async function GET(
//   _request: Request,
//   context: RouteContext
// ) {
//   try {
//     const { id } = await context.params;

//     // Check whether the ID is a valid MongoDB ObjectId
//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return NextResponse.json(
//         { success: false, error: "Invalid product ID" },
//         { status: 400 }
//       );
//     }

//     await connectDB();

//     const cacheKey = `producthub:product:${id}`;

//     // First check Redis
//     try {
//       const cachedProduct = await redis.get(cacheKey);

//       if (cachedProduct) {
//         return NextResponse.json({
//           success: true,
//           product: JSON.parse(cachedProduct),
//           source: "redis"
//         });
//       }
//     } catch (redisError) {
//       console.error("Redis cache read failed:", redisError);
//     }

//     // If Redis has no product, check MongoDB
//     const product = await Product.findById(id).lean();

//     if (!product) {
//       return NextResponse.json(
//         { success: false, error: "Product not found" },
//         { status: 404 }
//       );
//     }

//     const formattedProduct = {
//       _id: product._id.toString(),
//       name: product.name,
//       description: product.description,
//       price: product.price,
//       category: product.category,
//       stock: product.stock,
//       createdAt: product.createdAt,
//       updatedAt: product.updatedAt
//     };

//     // Store the product in Redis for 60 seconds
//     try {
//       await redis.set(
//         cacheKey,
//         JSON.stringify(formattedProduct),
//         "EX",
//         60
//       );
//     } catch (redisError) {
//       console.error("Redis cache write failed:", redisError);
//     }

//     return NextResponse.json({
//       success: true,
//       product: formattedProduct,
//       source: "database"
//     });
//   } catch (error) {
//     console.error("Get single product error:", error);

//     return NextResponse.json(
//       { success: false, error: "Unable to fetch product" },
//       { status: 500 }
//     );
//   }
// }

// // PATCH: Update an existing product
// export async function PATCH(
//   request: Request,
//   context: RouteContext
// ) {
//   try {
//     const { id } = await context.params;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return NextResponse.json(
//         { success: false, error: "Invalid product ID" },
//         { status: 400 }
//       );
//     }

//     const body = await request.json();

//     // Allow the user to send only the fields they want to update
//     const updateSchema = productSchema.partial();
//     const validation = updateSchema.safeParse(body);

//     if (!validation.success) {
//       return NextResponse.json(
//         {
//           success: false,
//           error: "Invalid product data",
//           details: validation.error.issues
//         },
//         { status: 400 }
//       );
//     }

//     if (Object.keys(validation.data).length === 0) {
//       return NextResponse.json(
//         { success: false, error: "Provide at least one field to update" },
//         { status: 400 }
//       );
//     }

//     await connectDB();

//     const updatedProduct = await Product.findByIdAndUpdate(
//       id,
//       { $set: validation.data },
//       {
//         new: true,
//         runValidators: true
//       }
//     );

//     if (!updatedProduct) {
//       return NextResponse.json(
//         { success: false, error: "Product not found" },
//         { status: 404 }
//       );
//     }

//     // Clear both the list cache and this product's cache
//     try {
//       await invalidateProductCache(id);
//     } catch (redisError) {
//       console.error("Redis cache invalidation failed:", redisError);
//     }

//     return NextResponse.json({
//       success: true,
//       message: "Product updated successfully",
//       product: formatProduct(updatedProduct)
//     });
//   } catch (error) {
//     console.error("Update product error:", error);

//     return NextResponse.json(
//       { success: false, error: "Unable to update product" },
//       { status: 500 }
//     );
//   }
// }

// // DELETE: Delete an existing product
// export async function DELETE(
//   _request: Request,
//   context: RouteContext
// ) {
//   try {
//     const { id } = await context.params;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return NextResponse.json(
//         { success: false, error: "Invalid product ID" },
//         { status: 400 }
//       );
//     }

//     await connectDB();

//     const deletedProduct = await Product.findByIdAndDelete(id);

//     if (!deletedProduct) {
//       return NextResponse.json(
//         { success: false, error: "Product not found" },
//         { status: 404 }
//       );
//     }

//     // Clear the old Redis cache
//     try {
//       await invalidateProductCache(id);
//     } catch (redisError) {
//       console.error("Redis cache invalidation failed:", redisError);
//     }

//     return NextResponse.json({
//       success: true,
//       message: "Product deleted successfully"
//     });
//   } catch (error) {
//     console.error("Delete product error:", error);

//     return NextResponse.json(
//       { success: false, error: "Unable to delete product" },
//       { status: 500 }
//     );
//   }
// }


import { NextRequest, NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";

import { connectDB } from "@/lib/mongodb";
import Product from "@/models/Product";

import { productSchema } from "@/lib/validation";

import {
  getOrSetJson,
  invalidateProductCache,
  SINGLE_PRODUCT_CACHE_TTL_SECONDS
} from "@/lib/cache";

import { publishProductEvent } from "@/lib/stream-events";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET SINGLE PRODUCT
export async function GET(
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
      validation.data,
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

    // Invalidate list and individual product caches.
    await invalidateProductCache(id);

    // Publish a product.updated event.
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

    } catch (streamError) {
      console.error(
        "[Product Stream Error]",
        streamError
      );
    }

    return NextResponse.json({
      success: true,
      message: "Product updated successfully",
      product: updatedProduct,
      stream: {
        published: streamEvent !== null,
        event: streamEvent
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

    await connectDB();

    const deletedProduct = await Product.findByIdAndDelete(id);

    if (!deletedProduct) {
      return NextResponse.json(
        { success: false, message: "Product not found" },
        { status: 404 }
      );
    }

    await invalidateProductCache(id);

    return NextResponse.json({
      success: true,
      message: "Product deleted successfully",
      product: deletedProduct
    });

  } catch (error) {
    console.error("[Product DELETE Error]", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete product" },
      { status: 500 }
    );
  }
}
