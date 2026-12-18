import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { failure, success } from "../shared/contract";
import { withClient } from "../server/transport";

const { authenticateRequest, getToken } = vi.hoisted(() => ({
  authenticateRequest: vi.fn(),
  getToken: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  createClerkClient: () => ({ authenticateRequest }),
}));

const origin = "https://through.example.test";

beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "placeholder");
  vi.stubEnv("CLERK_SECRET_KEY", "placeholder");
  vi.stubEnv("CLERK_JWT_ISSUER_DOMAIN", "https://clerk.example.test");
  vi.stubEnv("CONVEX_URL", "https://convex.example.test");
  authenticateRequest.mockResolvedValue({
    toAuth: () => ({ userId: "synthetic-user", getToken }),
  });
  getToken.mockResolvedValue("synthetic-token");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("authenticated request timing", () => {
  const request = new Request(origin + "/api/sessions/synthetic");

  it("includes phase durations on successful private responses", async () => {
    const response = await withClient(request, async () =>
      success({ revision: 1 }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("server-timing")).toMatch(
      /^clerk_auth;dur=\d+, clerk_token;dur=\d+, convex;dur=\d+$/,
    );
    expect(authenticateRequest).toHaveBeenCalledWith(request, {
      acceptsToken: "session_token",
      authorizedParties: [origin],
    });
    expect(getToken).toHaveBeenCalledWith({ template: "convex" });
    expect(await response.json()).toEqual({ revision: 1 });
  });

  it("omits timing from unauthenticated and denied requests", async () => {
    const invoke = vi.fn(async () => failure("NOT_FOUND"));
    getToken.mockResolvedValueOnce(null);
    const denied = await withClient(request, invoke);
    expect(denied.status).toBe(401);
    expect(denied.headers.has("server-timing")).toBe(false);
    expect(invoke).not.toHaveBeenCalled();

    const unavailable = await withClient(request, invoke);
    expect(unavailable.status).toBe(404);
    expect(unavailable.headers.has("server-timing")).toBe(false);
  });
});
