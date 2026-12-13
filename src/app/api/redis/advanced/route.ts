
import { NextResponse } from "next/server";
import redis from "@/lib/redis";

export async function GET() {
  try {
    // ==================================
    // 1. PIPELINE
    // ==================================

    const pipeline = redis.pipeline();

    pipeline.set(
      "producthub:advanced:laptop",
      "55000"
    );

    pipeline.set(
      "producthub:advanced:mobile",
      "25000"
    );

    pipeline.set(
      "producthub:advanced:tablet",
      "30000"
    );

    pipeline.get("producthub:advanced:laptop");
    pipeline.get("producthub:advanced:mobile");
    pipeline.get("producthub:advanced:tablet");

    const pipelineResults = await pipeline.exec();

    if (!pipelineResults) {
      throw new Error("Pipeline execution failed");
    }

    const pipelineValues = pipelineResults
      .slice(3)
      .map(([error, result]) => {
        if (error) {
          throw error;
        }

        return result;
      });

    // ==================================
    // 2. TRANSACTION
    // ==================================

    const transaction = redis.multi();

    transaction.set(
      "producthub:advanced:stock",
      "10"
    );

    transaction.set(
      "producthub:advanced:sales",
      "0"
    );

    transaction.incr(
      "producthub:advanced:sales"
    );

    transaction.decr(
      "producthub:advanced:stock"
    );

    const transactionResults = await transaction.exec();

    if (!transactionResults) {
      throw new Error("Transaction execution failed");
    }

    for (const [error] of transactionResults) {
      if (error) {
        throw error;
      }
    }

    const stock = await redis.get(
      "producthub:advanced:stock"
    );

    const sales = await redis.get(
      "producthub:advanced:sales"
    );

    // ==================================
    // 3. LUA SCRIPT
    // ==================================

    const stockKey = "producthub:advanced:lua-stock";

    // Reset demo stock on every request
    await redis.set(stockKey, "10");

    const luaScript = `
      local currentStock = tonumber(redis.call("GET", KEYS[1]))

      local requestedQuantity = tonumber(ARGV[1])

      if not currentStock then
        return -1
      end

      if requestedQuantity <= 0 then
        return -2
      end

      if currentStock < requestedQuantity then
        return 0
      end

      local remainingStock = currentStock - requestedQuantity

      redis.call("SET", KEYS[1], remainingStock)

      return remainingStock
    `;

    // Execute the Lua script inside Redis
    const luaResult = await redis.eval(
      luaScript,
      1,
      stockKey,
      3
    );

    const remainingLuaStock = await redis.get(stockKey);

    // ==================================
    // 4. RETURN RESULTS
    // ==================================

    return NextResponse.json({
      success: true,
      message: "Advanced Redis commands executed successfully",

      pipeline: {
        description: "Multiple commands sent together",
        values: pipelineValues
      },

      transaction: {
        description: "Multiple Redis commands executed as a transaction",
        stock,
        sales
      },

      lua: {
        description: "Stock validation and deduction executed atomically",
        requestedQuantity: 3,
        result: luaResult,
        remainingStock: remainingLuaStock
      }
    });
  } catch (error) {
    console.error("Advanced Redis error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to execute advanced Redis commands"
      },
      { status: 500 }
    );
  }
}
