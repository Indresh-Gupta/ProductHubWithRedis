
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type CacheStats = {
  hits: number;
  misses: number;
  total: number;
  hitRate: number;
  missRate: number;
};

type CacheKey = {
  key: string;
  type: string;
  ttl: number;
  memoryBytes: number | null;
};

type CacheMonitorData = {
  success: boolean;
  stats: CacheStats;
  memory: {
    usedBytes: number;
    usedHuman: string;
  };
  keys: CacheKey[];
  keyCount: number;
};

const initialData: CacheMonitorData = {
  success: false,
  stats: {
    hits: 0,
    misses: 0,
    total: 0,
    hitRate: 0,
    missRate: 0
  },
  memory: {
    usedBytes: 0,
    usedHuman: "0B"
  },
  keys: [],
  keyCount: 0
};

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "Unavailable";
  if (bytes < 1024) return `${bytes} B`;

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getTTLText(ttl: number): string {
  if (ttl === -1) return "No expiration";
  if (ttl === -2) return "Key expired / missing";
  return `${ttl} seconds`;
}

export default function CacheMonitorPage() {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [invalidating, setInvalidating] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadCacheData = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/redis/cache-monitor", {
        cache: "no-store"
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to load cache information."
        );
      }

      setData(result as CacheMonitorData);
    } catch (err) {
      console.error("[Cache Monitor Error]", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // useEffect(() => {
  //   loadCacheData();
  // }, [loadCacheData]);

  useEffect(() => {
  const controller = new AbortController();

  async function loadInitialCacheData() {
    try {
      const response = await fetch("/api/redis/cache-monitor", {
        cache: "no-store",
        signal: controller.signal
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to load cache information."
        );
      }

      setData(result as CacheMonitorData);
    } catch (err) {
      if (controller.signal.aborted) return;

      console.error("[Cache Monitor Error]", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }

  void loadInitialCacheData();

  return () => {
    controller.abort();
  };
}, []);


  const handleInvalidateCache = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to invalidate the product cache?"
    );

    if (!confirmed) return;

    setInvalidating(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/redis/cache-monitor", {
        method: "POST"
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Cache invalidation failed."
        );
      }

      setMessage(result.message);
      await loadCacheData();
    } catch (err) {
      console.error("[Cache Invalidation Error]", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to invalidate cache."
      );
    } finally {
      setInvalidating(false);
    }
  };

  const statCards = [
    {
      title: "Cache Hits",
      value: data.stats.hits,
      description: "Requests served from Redis",
      icon: "⚡"
    },
    {
      title: "Cache Misses",
      value: data.stats.misses,
      description: "Requests that missed the cache",
      icon: "🔍"
    },
    {
      title: "Cache Hit Rate",
      value: `${data.stats.hitRate.toFixed(2)}%`,
      description: "Percentage served from Redis",
      icon: "📊"
    },
    {
      title: "Total Cache Requests",
      value: data.stats.total,
      description: "Hits plus misses",
      icon: "📈"
    }
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div>
            <Link
              href="/dashboard"
              className="text-2xl font-bold text-slate-900"
            >
              ProductHub
            </Link>

            <p className="mt-1 text-sm text-slate-500">
              Redis Cache Monitoring
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard"
              className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Dashboard
            </Link>

            <Link
              href="/products"
              className="rounded-lg border px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Products
            </Link>

            <button
              onClick={loadCacheData}
              disabled={loading}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <section className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            Redis Cache Monitor
          </h1>

          <p className="mt-2 text-slate-600">
            Monitor cache performance, Redis memory and product cache keys.
          </p>
        </section>

        {error && (
          <div className="mb-6 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-6 rounded-lg border border-green-300 bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((card) => (
            <div
              key={card.title}
              className="rounded-xl border bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {card.title}
                </p>

                <span className="text-2xl">{card.icon}</span>
              </div>

              <p className="mt-4 text-3xl font-bold text-slate-900">
                {loading ? "..." : card.value}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                {card.description}
              </p>
            </div>
          ))}
        </section>

        <section className="mb-8 grid gap-5 md:grid-cols-2">
          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <h2 className="font-semibold text-slate-900">
              Cache Performance
            </h2>

            <div className="mt-5 flex items-center justify-between text-sm">
              <span className="text-slate-600">Hit Rate</span>
              <span className="font-bold text-green-700">
                {loading ? "..." : `${data.stats.hitRate.toFixed(2)}%`}
              </span>
            </div>

            <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-green-500 transition-all"
                style={{
                  width: `${Math.min(100, Math.max(0, data.stats.hitRate))}%`
                }}
              />
            </div>

            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-slate-600">Miss Rate</span>
              <span className="font-bold text-orange-700">
                {loading ? "..." : `${data.stats.missRate.toFixed(2)}%`}
              </span>
            </div>

            <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-orange-500 transition-all"
                style={{
                  width: `${Math.min(100, Math.max(0, data.stats.missRate))}%`
                }}
              />
            </div>
          </div>

          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <h2 className="font-semibold text-slate-900">
              Redis Memory Usage
            </h2>

            <p className="mt-5 text-3xl font-bold text-slate-900">
              {loading ? "..." : data.memory.usedHuman}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Memory currently used by the Redis server.
            </p>

            <p className="mt-4 text-xs text-slate-400">
              Bytes: {loading ? "..." : data.memory.usedBytes.toLocaleString()}
            </p>
          </div>
        </section>

        <section className="mb-8 rounded-xl border bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Product Cache Keys
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Redis keys beginning with producthub:
              </p>
            </div>

            <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
              {loading ? "..." : data.keyCount} Keys
            </span>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead>
                <tr className="border-b bg-slate-50 text-slate-600">
                  <th className="px-4 py-3">Redis Key</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">TTL</th>
                  <th className="px-4 py-3">Memory</th>
                </tr>
              </thead>

              <tbody>
                {data.keys.map((item) => (
                  <tr key={item.key} className="border-b last:border-0">
                    <td className="px-4 py-3 font-mono text-xs">
                      {item.key}
                    </td>

                    <td className="px-4 py-3">
                      {item.type}
                    </td>

                    <td className="px-4 py-3">
                      {getTTLText(item.ttl)}
                    </td>

                    <td className="px-4 py-3">
                      {formatBytes(item.memoryBytes)}
                    </td>
                  </tr>
                ))}

                {!loading && data.keys.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No ProductHub Redis keys found.
                      Visit the Products page to generate cache data.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-red-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">
            Cache Invalidation
          </h2>

          <p className="mt-2 text-sm text-slate-600">
            Remove the product cache using your existing cache invalidation
            helper. The next product request can fetch fresh data from MongoDB.
          </p>

          <button
            onClick={handleInvalidateCache}
            disabled={invalidating || loading}
            className="mt-5 rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {invalidating ? "Invalidating..." : "Invalidate Product Cache"}
          </button>
        </section>

        <footer className="mt-10 border-t pt-6 text-center text-sm text-slate-500">
          ProductHub · Redis Cache Monitoring
        </footer>
      </div>
    </main>
  );
}
