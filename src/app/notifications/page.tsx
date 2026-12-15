
"use client";

import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";

type Notification = {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning";
  createdAt: string;
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [type, setType] = useState<Notification["type"]>("info");
  const [connection, setConnection] = useState("Connecting...");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socket = io("http://localhost:3001");

    socketRef.current = socket;

    socket.on("connect", () => {
      setConnection("Connected");
    });

    socket.on("disconnect", () => {
      setConnection("Disconnected");
    });

    socket.on("connect_error", () => {
      setConnection("Connection failed");
    });

    socket.on("notification", (notification: Notification) => {
      setNotifications((previous) => [
        notification,
        ...previous
      ]);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  async function sendNotification(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSending(true);
    setError("");

    try {
      const response = await fetch(
        "/api/redis/notifications/publish",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            title,
            message,
            type
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to publish notification.");
      }

      setTitle("");
      setMessage("");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setSending(false);
    }
  }

  function clearNotifications() {
    setNotifications([]);
  }

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">
              Real-Time Notifications
            </h1>
            <p className="mt-2 text-slate-400">
              Redis Pub/Sub + Socket.IO + Next.js
            </p>
          </div>

          <span
            className={`rounded-full px-4 py-2 text-sm ${
              connection === "Connected"
                ? "bg-green-900 text-green-300"
                : "bg-red-900 text-red-300"
            }`}
          >
            {connection}
          </span>
        </header>

        <section className="rounded-xl border border-slate-700 bg-slate-900 p-6">
          <h2 className="mb-4 text-xl font-semibold">
            Send a Notification
          </h2>

          <form onSubmit={sendNotification} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Notification Title
              </label>

              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Example: New Product Created"
                maxLength={100}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 outline-none"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Message
              </label>

              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Write your notification message..."
                maxLength={500}
                required
                rows={3}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 outline-none"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Notification Type
              </label>

              <select
                value={type}
                onChange={(event) =>
                  setType(event.target.value as Notification["type"])
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3"
              >
                <option value="info">Information</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
              </select>
            </div>

            {error && (
              <p className="text-sm text-red-400">{error}</p>
            )}

            <button
              type="submit"
              disabled={sending}
              className="rounded-lg bg-blue-600 px-5 py-3 font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {sending ? "Sending..." : "Send Notification"}
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-700 bg-slate-900 p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">
              Received Notifications ({notifications.length})
            </h2>

            <button
              onClick={clearNotifications}
              className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800"
            >
              Clear All
            </button>
          </div>

          {notifications.length === 0 ? (
            <p className="py-8 text-center text-slate-400">
              No notifications received yet.
            </p>
          ) : (
            <div className="space-y-3">
              {notifications.map((notification) => (
                <article
                  key={notification.id}
                  className="rounded-lg border border-slate-700 bg-slate-800 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">
                      {notification.title}
                    </h3>

                    <span className="rounded-full bg-slate-700 px-3 py-1 text-xs uppercase">
                      {notification.type}
                    </span>
                  </div>

                  <p className="mt-2 text-slate-300">
                    {notification.message}
                  </p>

                  <p className="mt-3 text-xs text-slate-500">
                    {new Date(notification.createdAt).toLocaleString()}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
