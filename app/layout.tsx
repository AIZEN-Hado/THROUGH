import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { clerkConfigured } from "../server/config";
import { Account } from "../ui/account";
import { Header } from "../ui/chrome";
import "./globals.css";

export const metadata: Metadata = {
  title: "THROUGH",
  description: "An interview platform for evaluating candidate work.",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const configured = clerkConfigured();
  return (
    <html lang="en">
      <body>
        {configured ? (
          <ClerkProvider dynamic nonce={nonce} telemetry={false}>
            <Header account={<Account />} />
            {children}
          </ClerkProvider>
        ) : (
          <>
            <Header />
            {children}
          </>
        )}
      </body>
    </html>
  );
}
