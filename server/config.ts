import { z } from "zod";

function configuredOrigin(value: string | undefined) {
  const parsed = z.url().safeParse(value);
  if (!parsed.success) return undefined;
  const url = new URL(parsed.data);
  const local =
    url.protocol === "http:" &&
    ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  return (local || url.protocol === "https:") && url.origin === value
    ? url.origin
    : undefined;
}

export function appOrigin() {
  return configuredOrigin(process.env.APP_ORIGIN);
}

export function clerkIssuer() {
  return configuredOrigin(process.env.CLERK_JWT_ISSUER_DOMAIN);
}

export function clerkSettings() {
  const origin = appOrigin();
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const secretKey = process.env.CLERK_SECRET_KEY;
  return origin && clerkIssuer() && publishableKey && secretKey
    ? { origin, publishableKey, secretKey }
    : null;
}

export function clerkConfigured() {
  return Boolean(clerkSettings());
}

export function convexOrigin() {
  return configuredOrigin(
    process.env.CONVEX_URL ?? process.env.NEXT_PUBLIC_CONVEX_URL,
  );
}
