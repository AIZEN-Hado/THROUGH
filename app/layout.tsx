import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { clerkConfigured } from "../server/config";

export const metadata: Metadata = {
  title: "THROUGH",
  description: "A work-sample interview for backend engineers.",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="en">
      <body>
        {clerkConfigured() ? (
          <ClerkProvider dynamic nonce={nonce} telemetry={false}>
            {children}
          </ClerkProvider>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
