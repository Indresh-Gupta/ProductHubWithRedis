
import type { Metadata } from "next";
import "./globals.css";
import { setServers } from "node:dns/promises";
// Change DNS
setServers(["8.8.8.8", "1.1.1.1"]);

export const metadata: Metadata = {
  title: "ProductHub | Redis Learning Project",
  description:
    "A product management application built with Next.js, TypeScript, MongoDB and Redis."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
