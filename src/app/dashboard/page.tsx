
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type ApiData = Record<string, unknown>;

type DashboardData = {
  productCount: number;
  cacheHits: number;
  cacheMisses: number;
  hitRate: number;
  jobsWaiting: number;
  jobsActive: number;
  jobsCompleted: number;
  jobsFailed: number;
  redisConnected: boolean;
};

const initialData: DashboardData = {
  productCount: 0,
  cacheHits: 0,
  cacheMisses: 0,
  hitRate: 0,
  jobsWaiting: 0,
  jobsActive: 0,
  jobsCompleted: 0,
  jobsFailed: 0,
  redisConnected: false
};

function getNumber(
  object: ApiData,
  keys: string[]
): number {
  for (const key of keys) {
    const value = object[key];

    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  }

  return 0;
}

function getObject(
  object: ApiData,
  key: string
): ApiData {
  const value = object[key];

  if (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  ) {
    return value as ApiData;
  }

  return {};
}

export default function DashboardPage() {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

 
const loadDashboard = useCallback(async () => {
  // setLoading(true);
  // setError("");

  const endpoints = [
    { name: "Products", url: "/api/products" },
    { name: "Redis Health", url: "/api/redis/health" },
    { name: "Cache Statistics", url: "/api/redis/cache-stats" },
    { name: "Background Jobs", url: "/api/jobs/email" }
  ];

  try {
    // Fetch each API independently.
    const results = await Promise.allSettled(
      endpoints.map(async (endpoint) => {
        const response = await fetch(endpoint.url, {
          cache: "no-store"
        });

        const body = await response.json() as ApiData;

        if (!response.ok) {
          throw new Error(`${endpoint.name}: HTTP ${response.status}`);
        }

        return body;
      })
    );

    // Start with empty dashboard values.
    const nextData = { ...initialData };
    const failedEndpoints: string[] = [];

    // 1. Products API
    const productsResult = results[0];

    if (productsResult.status === "fulfilled") {
      const products = productsResult.value.products;

      if (Array.isArray(products)) {
        nextData.productCount = products.length;
      }
    } else {
      failedEndpoints.push("Products");
    }

    // 2. Redis Health API
    const healthResult = results[1];

    if (healthResult.status === "fulfilled") {
      nextData.redisConnected =
        healthResult.value.success === true;
    } else {
      failedEndpoints.push("Redis Health");
    }

    // 3. Cache Statistics API
    const cacheResult = results[2];

    if (cacheResult.status === "fulfilled") {
      const cache = cacheResult.value;
      const stats = getObject(cache, "stats");

      const hits =
        getNumber(cache, ["hits", "cacheHits"]) ||
        getNumber(stats, ["hits", "cacheHits"]);

      const misses =
        getNumber(cache, ["misses", "cacheMisses"]) ||
        getNumber(stats, ["misses", "cacheMisses"]);

      const total = hits + misses;

      nextData.cacheHits = hits;
      nextData.cacheMisses = misses;

      nextData.hitRate = total > 0
        ? (getNumber(cache, ["hitRate"]) ||
           getNumber(stats, ["hitRate"]) ||
           (hits / total) * 100)
        : 0;
    } else {
      failedEndpoints.push("Cache Statistics");
    }

    // 4. Background Jobs API
    const jobsResult = results[3];

    if (jobsResult.status === "fulfilled") {
      const jobs = jobsResult.value;
      const counts = getObject(jobs, "counts");

      nextData.jobsWaiting = getNumber(counts, ["waiting"]);
      nextData.jobsActive = getNumber(counts, ["active"]);
      nextData.jobsCompleted = getNumber(counts, ["completed"]);
      nextData.jobsFailed = getNumber(counts, ["failed"]);
    } else {
      failedEndpoints.push("Background Jobs");
    }

    // Update the dashboard even if one API fails.
    setData(nextData);

    if (failedEndpoints.length > 0) {
      setError(
        `Unable to load: ${failedEndpoints.join(", ")}. Check these API endpoints.`
      );
    }

  } catch (error) {
    console.error("[Dashboard Error]", error);
    setError("An unexpected error occurred while loading the dashboard.");
  } finally {
    setLoading(false);
  }
}, []);


  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const statCards = [
    {
      title: "Total Products",
      value: data.productCount,
      icon: "📦",
      description: "Products stored in MongoDB"
    },
    {
      title: "Cache Hits",
      value: data.cacheHits,
      icon: "⚡",
      description: "Data served from Redis"
    },
    {
      title: "Cache Misses",
      value: data.cacheMisses,
      icon: "🔍",
      description: "Data loaded from database"
    },
    {
      title: "Cache Hit Rate",
      value: `${data.hitRate.toFixed(1)}%`,
      icon: "📊",
      description: "Redis cache performance"
    }
  ];

  const jobCards = [
    { title: "Waiting", value: data.jobsWaiting },
    { title: "Active", value: data.jobsActive },
    { title: "Completed", value: data.jobsCompleted },
    { title: "Failed", value: data.jobsFailed }
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div>
            <Link href="/products" className="text-2xl font-bold text-slate-900">
              ProductHub
            </Link>
            <p className="mt-1 text-sm text-slate-500">
              Product and Redis management dashboard
            </p>
          </div>

          <button
            // onClick={loadDashboard}
            // disabled={loading}
            onClick={() => {
  setLoading(true);
  setError("");
  void loadDashboard();
}}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        {/* Welcome section */}
        <section className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            Dashboard Overview
          </h1>

          <p className="mt-2 text-slate-600">
            Monitor your products, Redis cache and background jobs
            from one place.
          </p>
        </section>

        {/* Redis status */}
        <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white p-5 shadow-sm">
          <div>
            <h2 className="font-semibold text-slate-900">
              Redis Connection
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Current connection status
            </p>
          </div>

          <span
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              data.redisConnected
                ? "bg-green-100 text-green-700"
                : "bg-red-100 text-red-700"
            }`}
          >
            {data.redisConnected ? "● Connected" : "● Disconnected"}
          </span>
        </section>

        {error && (
          <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
            {error}
          </div>
        )}

        {/* Main statistics */}
        <section className="mb-10">
          <h2 className="mb-5 text-xl font-bold text-slate-900">
            Application Statistics
          </h2>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {statCards.map((card) => (
              <div
                key={card.title}
                className="rounded-xl border bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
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
          </div>
        </section>

        {/* Background jobs */}
        <section className="mb-10">
          <h2 className="mb-5 text-xl font-bold text-slate-900">
            Background Jobs
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {jobCards.map((job) => (
              <div
                key={job.title}
                className="rounded-xl border bg-white p-5 shadow-sm"
              >
                <p className="text-sm text-slate-500">
                  {job.title} Jobs
                </p>

                <p className="mt-3 text-2xl font-bold text-slate-900">
                  {loading ? "..." : job.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Navigation modules */}
        <section>
          <h2 className="mb-5 text-xl font-bold text-slate-900">
            ProductHub Modules
          </h2>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/products"
              className="rounded-xl border bg-white p-6 shadow-sm transition hover:border-blue-400 hover:shadow-md"
            >
              <span className="text-3xl">📦</span>
              <h3 className="mt-4 font-bold text-slate-900">
                Products
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Create, update and manage your products.
              </p>
              <p className="mt-4 text-sm font-semibold text-blue-600">
                Manage Products →
              </p>
            </Link>

            <Link
              href="/redis-lab"
              className="rounded-xl border bg-white p-6 shadow-sm transition hover:border-blue-400 hover:shadow-md"
            >
              <span className="text-3xl">🔴</span>
              <h3 className="mt-4 font-bold text-slate-900">
                Redis Lab
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Explore Redis commands and practical examples.
              </p>
              <p className="mt-4 text-sm font-semibold text-blue-600">
                Explore Redis Lab →
              </p>
            </Link>

            <Link
              href="/api/redis/streams"
              target="_blank"
              className="rounded-xl border bg-white p-6 shadow-sm transition hover:border-blue-400 hover:shadow-md"
            >
              <span className="text-3xl">📡</span>
              <h3 className="mt-4 font-bold text-slate-900">
                Stream Events
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Inspect product events stored in Redis Streams.
              </p>
              <p className="mt-4 text-sm font-semibold text-blue-600">
                View Events →
              </p>
            </Link>

            <Link
              href="/api/jobs/email"
              target="_blank"
              className="rounded-xl border bg-white p-6 shadow-sm transition hover:border-blue-400 hover:shadow-md"
            >
              <span className="text-3xl">⚙️</span>
              <h3 className="mt-4 font-bold text-slate-900">
                Background Jobs
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Inspect your BullMQ email queue counts.
              </p>
              <p className="mt-4 text-sm font-semibold text-blue-600">
                View Job Counts →
              </p>
            </Link>

            <Link
              href="/api/redis/cache-stats"
              target="_blank"
              className="rounded-xl border bg-white p-6 shadow-sm transition hover:border-blue-400 hover:shadow-md"
            >
              <span className="text-3xl">📊</span>
              <h3 className="mt-4 font-bold text-slate-900">
                Cache Statistics
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Inspect Redis cache hits and misses.
              </p>
              <p className="mt-4 text-sm font-semibold text-blue-600">
                View Cache Stats →
              </p>
            </Link>

<Link
  href="/cache-monitor"
  className="rounded-xl border bg-white p-6 shadow-sm transition hover:border-blue-400 hover:shadow-md"
>
  <span className="text-3xl">📊</span>

  <h3 className="mt-4 font-bold text-slate-900">
    Cache Monitor
  </h3>

  <p className="mt-2 text-sm text-slate-500">
    Monitor Redis cache hits, misses, memory and TTL.
  </p>

  <p className="mt-4 text-sm font-semibold text-blue-600">
    Monitor Cache →
  </p>
</Link>

          </div>
        </section>

        <footer className="mt-12 border-t pt-6 text-center text-sm text-slate-500">
          ProductHub · Built with Next.js, MongoDB and Redis
        </footer>
      </div>
    </main>
  );
}
