
// import { NextResponse } from "next/server";

// import { connectDB } from "@/lib/mongodb";
// import redis from "@/lib/redis";
// import Product from "@/models/Product";
// import { productSchema } from "@/lib/validation";

// import {
//   PRODUCT_LIST_KEY,
//   PRODUCT_CACHE_TTL_SECONDS,
//   invalidateProductCache
// } from "@/lib/cache";

// export async function GET() {
//   try {
//     // Step 1: Connect to MongoDB
//     await connectDB();

//     let products = null;
//     let source: "redis" | "database" = "database";

//     // Step 2: First, check Redis for cached products
//     try {
//       const cachedProducts = await redis.get(PRODUCT_LIST_KEY);

//       if (cachedProducts) {
//         products = JSON.parse(cachedProducts);
//         source = "redis";
//       }
//     } catch (redisError) {
//       console.error("Redis cache read failed:", redisError);
//     }

//     // Step 3: If Redis has no data, fetch from MongoDB
//     if (!products) {
//       const databaseProducts = await Product.find()
//         .sort({ createdAt: -1 })
//         .lean();

//       // Convert MongoDB documents into JSON-friendly objects
//       products = databaseProducts.map((product) => ({
//         _id: product._id.toString(),
//         name: product.name,
//         description: product.description,
//         price: product.price,
//         category: product.category,
//         stock: product.stock,
//         createdAt: product.createdAt,
//         updatedAt: product.updatedAt
//       }));

//       // Step 4: Save the result in Redis for 60 seconds
//       try {
//         await redis.set(
//           PRODUCT_LIST_KEY,
//           JSON.stringify(products),
//           "EX",
//           PRODUCT_CACHE_TTL_SECONDS
//         );
//       } catch (redisError) {
//         console.error("Redis cache write failed:", redisError);
//       }

//       source = "database";
//     }

//     // Step 5: Send products to the frontend
//     return NextResponse.json({
//       success: true,
//       products,
//       source
//     });
//   } catch (error) {
//     console.error("Get products error:", error);

//     return NextResponse.json(
//       {
//         success: false,
//         error: "Unable to fetch products"
//       },
//       { status: 500 }
//     );
//   }
// }

// export async function POST(request: Request) {
//   try {
//     // Step 1: Read the data sent by the frontend
//     const body = await request.json();

//     // Step 2: Validate the product data
//     const validation = productSchema.safeParse(body);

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

//     // Step 3: Connect to MongoDB
//     await connectDB();

//     // Step 4: Save the product permanently in MongoDB
//     const product = await Product.create(validation.data);

//     // Step 5: Clear the old product cache
//     await invalidateProductCache();

//     // Step 6: Return the newly created product
//     return NextResponse.json(
//       {
//         success: true,
//         message: "Product created successfully",
//         product: {
//           _id: product._id.toString(),
//           name: product.name,
//           description: product.description,
//           price: product.price,
//           category: product.category,
//           stock: product.stock,
//           createdAt: product.createdAt,
//           updatedAt: product.updatedAt
//         }
//       },
//       { status: 201 }
//     );
//   } catch (error) {
//     console.error("Create product error:", error);

//     return NextResponse.json(
//       {
//         success: false,
//         error: "Unable to create product"
//       },
//       { status: 500 }
//     );
//   }
// }


import { NextRequest, NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import Product from "@/models/Product";

import { productSchema } from "@/lib/validation";

import {
  getOrSetJson,
  invalidateProductCache,
  PRODUCT_LIST_KEY,
  PRODUCT_CACHE_TTL_SECONDS
} from "@/lib/cache";

import { publishProductEvent } from "@/lib/stream-events";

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

    const product = await Product.create(validation.data);

    // Clear the product list cache.
    await invalidateProductCache();

    // Publish a product.created event.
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
      console.error(
        "[Product Stream Error]",
        streamError
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Product created successfully",
        product,
        stream: {
          published: streamEvent !== null,
          event: streamEvent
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
