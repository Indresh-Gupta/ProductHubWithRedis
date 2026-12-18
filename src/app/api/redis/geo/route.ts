
// import { NextResponse } from "next/server";
// import redis from "@/lib/redis";

// const geoKey = "producthub:geo:stores";

// export async function GET(request: Request) {
//   try {
//     // Demo store locations in New Delhi
//     const stores = [
//       {
//         name: "Store A",
//         longitude: 77.2090,
//         latitude: 28.6139
//       },
//       {
//         name: "Store B",
//         longitude: 77.2167,
//         latitude: 28.6304
//       },
//       {
//         name: "Store C",
//         longitude: 77.2300,
//         latitude: 28.6100
//       },
//       {
//         name: "Store D",
//         longitude: 77.2500,
//         latitude: 28.6500
//       }
//     ];

//     // Add demo stores to Redis GEO
//     const geoArguments: (string | number)[] = [];

//     for (const store of stores) {
//       geoArguments.push(
//         store.longitude,
//         store.latitude,
//         store.name
//       );
//     }

//     await redis.geoadd(geoKey, ...geoArguments);

//     const { searchParams } = new URL(request.url);

//     const longitude = Number(
//       searchParams.get("longitude") ?? "77.2090"
//     );

//     const latitude = Number(
//       searchParams.get("latitude") ?? "28.6139"
//     );

//     const radius = Number(
//       searchParams.get("radius") ?? "5"
//     );

//     if (
//       !Number.isFinite(longitude) ||
//       longitude < -180 ||
//       longitude > 180 ||
//       !Number.isFinite(latitude) ||
//       latitude < -85.05112878 ||
//       latitude > 85.05112878 ||
//       !Number.isFinite(radius) ||
//       radius <= 0 ||
//       radius > 100
//     ) {
//       return NextResponse.json(
//         {
//           success: false,
//           error: "Invalid coordinates or radius"
//         },
//         { status: 400 }
//       );
//     }

//     // Find stores within the requested radius
//     const nearbyStores = await redis.geosearch(
//       geoKey,
//       "FROMLONLAT",
//       longitude,
//       latitude,
//       "BYRADIUS",
//       radius,
//       "km",
//       "WITHDIST",
//       "ASC"
//     );

//     return NextResponse.json({
//       success: true,
//       message: "Nearby stores fetched successfully",
//       searchLocation: {
//         longitude,
//         latitude
//       },
//       radiusKm: radius,
//       stores: nearbyStores.map((item) => ({
//         name: item[0],
//         distanceKm: Number(item[1])
//       }))
//     });
//   } catch (error) {
//     console.error("Redis GEO error:", error);

//     return NextResponse.json(
//       {
//         success: false,
//         error: "Unable to find nearby stores"
//       },
//       { status: 500 }
//     );
//   }
// }


import { NextResponse } from "next/server";
import redis from "@/lib/redis";

const geoKey = "producthub:geo:stores";

type NearbyStoreResult = [string, string];

export async function GET(request: Request) {
  try {
    // Demo store locations in New Delhi
    const stores = [
      {
        name: "Store A",
        longitude: 77.2090,
        latitude: 28.6139
      },
      {
        name: "Store B",
        longitude: 77.2167,
        latitude: 28.6304
      },
      {
        name: "Store C",
        longitude: 77.2300,
        latitude: 28.6100
      },
      {
        name: "Store D",
        longitude: 77.2500,
        latitude: 28.6500
      }
    ];

    // Add demo stores to Redis GEO
    const geoArguments: (string | number)[] = [];

    for (const store of stores) {
      geoArguments.push(
        store.longitude,
        store.latitude,
        store.name
      );
    }

    await redis.geoadd(geoKey, ...geoArguments);

    const { searchParams } = new URL(request.url);

    const longitude = Number(
      searchParams.get("longitude") ?? "77.2090"
    );

    const latitude = Number(
      searchParams.get("latitude") ?? "28.6139"
    );

    const radius = Number(
      searchParams.get("radius") ?? "5"
    );

    if (
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180 ||
      !Number.isFinite(latitude) ||
      latitude < -85.05112878 ||
      latitude > 85.05112878 ||
      !Number.isFinite(radius) ||
      radius <= 0 ||
      radius > 100
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid coordinates or radius"
        },
        { status: 400 }
      );
    }

    // Find stores within the requested radius
    const nearbyStores = (await redis.geosearch(
      geoKey,
      "FROMLONLAT",
      longitude,
      latitude,
      "BYRADIUS",
      radius,
      "km",
      "WITHDIST",
      "ASC"
    )) as NearbyStoreResult[];

    return NextResponse.json({
      success: true,
      message: "Nearby stores fetched successfully",
      searchLocation: {
        longitude,
        latitude
      },
      radiusKm: radius,
      stores: nearbyStores.map((item) => ({
        name: item[0],
        distanceKm: Number(item[1])
      }))
    });
  } catch (error) {
    console.error("Redis GEO error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to find nearby stores"
      },
      { status: 500 }
    );
  }
}

