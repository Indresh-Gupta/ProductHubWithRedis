
import { NextResponse } from "next/server";
import redis from "@/lib/redis";

export async function GET() {
  try {
    // Check Redis connection
    const ping = await redis.ping();

    // Get memory information
    const memoryInfo = await redis.info("memory");

    // Get server statistics
    const statsInfo = await redis.info("stats");

    // Get connected client information
    const clientsInfo = await redis.info("clients");

    // Get total number of keys in the current database
    const totalKeys = await redis.dbsize();

    // Helper function to extract values from INFO output
    function getInfoValue(
      info: string,
      field: string
    ): string | null {
      const line = info
        .split("\r\n")
        .find((item) => item.startsWith(`${field}:`));

      return line ? line.split(":")[1] : null;
    }

    const metrics = {
      memory: {
        usedMemory: getInfoValue(
          memoryInfo,
          "used_memory_human"
        ),

        peakMemory: getInfoValue(
          memoryInfo,
          "used_memory_peak_human"
        ),

        maxMemory: getInfoValue(
          memoryInfo,
          "maxmemory_human"
        )
      },

      statistics: {
        totalConnections: getInfoValue(
          statsInfo,
          "total_connections_received"
        ),

        totalCommands: getInfoValue(
          statsInfo,
          "total_commands_processed"
        ),

        keyspaceHits: getInfoValue(
          statsInfo,
          "keyspace_hits"
        ),

        keyspaceMisses: getInfoValue(
          statsInfo,
          "keyspace_misses"
        )
      },

      clients: {
        connectedClients: getInfoValue(
          clientsInfo,
          "connected_clients"
        )
      },

      database: {
        totalKeys
      }
    };

    return NextResponse.json({
      success: true,
      message: "Redis metrics fetched successfully",
      connection: ping,
      metrics
    });
  } catch (error) {
    console.error("Redis metrics error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to fetch Redis metrics"
      },
      { status: 500 }
    );
  }
}
