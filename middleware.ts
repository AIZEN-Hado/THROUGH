import { clerkMiddleware } from "@clerk/nextjs/server";
import {
  NextResponse,
  type NextFetchEvent,
  type NextRequest,
} from "next/server";
import { appOrigin, clerkConfigured, clerkIssuer } from "./server/config";

function secureResponse(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const issuer = clerkIssuer();
  const providerOrigin = issuer ? ` ${issuer}` : "";
  const development = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'none'",
    `script-src 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://img.clerk.com",
    "font-src 'self'",
    `connect-src 'self'${providerOrigin} https://*.protect.clerk.com${development ? " ws://127.0.0.1:* ws://localhost:*" : ""}`,
    `frame-src 'self'${providerOrigin} https://*.protect.clerk.com`,
    "frame-ancestors 'none'",
    "worker-src blob:",
    "base-uri 'none'",
    "form-action 'self'",
  ].join("; ");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set(
    "Permissions-Policy",
    "camera=(self), microphone=(), geolocation=()",
  );
  response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}

const authenticate = clerkMiddleware(
  (_auth, request) => secureResponse(request),
  () => {
    const origin = appOrigin();
    return { authorizedParties: origin ? [origin] : [] };
  },
);

export function middleware(request: NextRequest, event: NextFetchEvent) {
  const origin = appOrigin();
  if (origin?.startsWith("https://") && request.nextUrl.protocol !== "https:") {
    const destination = new URL(origin);
    destination.pathname = request.nextUrl.pathname;
    destination.search = request.nextUrl.search;
    return NextResponse.redirect(destination, 308);
  }
  if (request.nextUrl.pathname.startsWith("/api/"))
    return secureResponse(request);
  return clerkConfigured()
    ? authenticate(request, event)
    : secureResponse(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
