
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type ApiResult = {
  success?: boolean;
  message?: string;
  error?: string;
  [key: string]: unknown;
};

type LabAction = {
  title: string;
  description: string;
  endpoint: string;
};

const actions: LabAction[] = [
  {
    title: "Redis Health",
    description: "Check whether Redis is connected.",
    endpoint: "/api/redis/health"
  },
  {
    title: "Redis Structures",
    description: "Explore Redis data structure examples.",
    endpoint: "/api/redis/structures"
  },
  {
    title: "Redis Analytics",
    description: "View Redis analytics information.",
    endpoint: "/api/redis/analytics"
  },
  {
    title: "Redis Metrics",
    description: "Inspect Redis server metrics.",
    endpoint: "/api/redis/metrics"
  }
];

export default function RedisLabPage() {
  const [result, setResult] = useState<ApiResult | null>(null);
  // const [loadingEndpoint, setLoadingEndpoint] = useState("");
  const [loadingEndpoint, setLoadingEndpoint] = useState(
  "/api/redis/health"
);
  const [error, setError] = useState("");

  const runAction = useCallback(async (endpoint: string) => {
    try {
      setLoadingEndpoint(endpoint);
      setError("");
      setResult(null);

      const response = await fetch(endpoint, {
        method: "GET",
        cache: "no-store"
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || `Request failed with status ${response.status}`
        );
      }

      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong"
      );
    } finally {
      setLoadingEndpoint("");
    }
  }, []);

  // useEffect(() => {
  //   runAction("/api/redis/health");
  // }, [runAction]);

  useEffect(() => {
  const controller = new AbortController();

  async function loadInitialHealth() {
    try {
      const response = await fetch("/api/redis/health", {
        method: "GET",
        cache: "no-store",
        signal: controller.signal
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || `Request failed with status ${response.status}`
        );
      }

      setResult(data);
    } catch (err) {
      if (controller.signal.aborted) return;

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong"
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoadingEndpoint("");
      }
    }
  }

  void loadInitialHealth();

  return () => {
    controller.abort();
  };
}, []);


  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Redis Lab
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Learn Redis through practical examples.
            </p>
          </div>

          <Link
            href="/"
            className="rounded-lg border border-slate-300 px-5 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Back to ProductHub
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10">
        <section className="mb-8">
          <h2 className="text-3xl font-bold text-slate-900">
            Redis Playground
          </h2>

          <p className="mt-2 max-w-2xl text-slate-500">
            Test your Redis API endpoints and understand how
            Redis works with your Next.js application.
          </p>
        </section>

        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {actions.map((action) => (
            <article
              key={action.endpoint}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h3 className="font-semibold text-slate-900">
                {action.title}
              </h3>

              <p className="mt-2 min-h-12 text-sm text-slate-500">
                {action.description}
              </p>

              <button
                onClick={() => runAction(action.endpoint)}
                disabled={loadingEndpoint !== ""}
                className="mt-4 w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {loadingEndpoint === action.endpoint
                  ? "Running..."
                  : "Test Feature"}
              </button>
            </article>
          ))}
        </section>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-semibold text-slate-900">
                API Response
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                The selected Redis API response appears here.
              </p>
            </div>

            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              JSON Output
            </span>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {loadingEndpoint && (
            <p className="mb-4 text-sm text-blue-600">
              Sending request...
            </p>
          )}

          {result ? (
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-5 text-sm leading-6 text-green-300">
              {JSON.stringify(result, null, 2)}
            </pre>
          ) : (
            !error && (
              <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                Select a Redis feature to view its response.
              </div>
            )
          )}
        </section>

        <section className="mt-8 rounded-2xl border border-blue-100 bg-blue-50 p-6">
          <h3 className="text-lg font-semibold text-blue-900">
            What will you learn in Redis Lab?
          </h3>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              "Strings and caching",
              "Hashes and sessions",
              "Lists and notifications",
              "Sets and unique members",
              "Sorted Sets and leaderboards",
              "Streams and event records",
              "Pub/Sub messaging",
              "GEO and nearby locations",
              "TTL and expiration",
              "Counters and rate limiting",
              "BullMQ background jobs",
              "Pipelines and transactions"
            ].map((feature) => (
              <div
                key={feature}
                className="rounded-lg border border-blue-100 bg-white p-3 text-sm font-medium text-slate-700"
              >
                {feature}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
