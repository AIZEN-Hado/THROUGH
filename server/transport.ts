import { createClerkClient } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import type { ZodType } from "zod";
import { failure, type Result } from "../shared/contract";
import { appOrigin, clerkSettings, convexOrigin } from "./config";
import { readWrite, respond } from "./http";

export async function withClient<T>(
  request: Request,
  invoke: (client: ConvexHttpClient) => Promise<Result<T>>,
  status = 200,
) {
  let operation = "authenticate";
  try {
    const settings = clerkSettings();
    if (!settings) return respond(failure("UNAUTHENTICATED"));
    const { origin, ...credentials } = settings;
    const started = performance.now();
    const clerk = createClerkClient({
      ...credentials,
      telemetry: { disabled: true },
    });
    const state = await clerk.authenticateRequest(request, {
      acceptsToken: "session_token",
      authorizedParties: [origin],
    });
    const verified = performance.now();
    const session = state.toAuth();
    const token = session?.userId
      ? await session.getToken({ template: "convex" })
      : null;
    if (!token) return respond(failure("UNAUTHENTICATED"));
    const exchanged = performance.now();
    const endpoint = convexOrigin();
    if (!endpoint) return respond(failure("UNAVAILABLE"));
    operation = "convex";
    // A new client per request prevents credentials from being shared between users.
    const client = new ConvexHttpClient(endpoint, {
      logger: false,
      auth: token,
    });
    const result = await invoke(client);
    const completed = performance.now();
    const response = respond(result, status);
    if (result.ok) {
      response.headers.set(
        "Server-Timing",
        [
          `clerk_auth;dur=${Math.round(verified - started)}`,
          `clerk_token;dur=${Math.round(exchanged - verified)}`,
          `convex;dur=${Math.round(completed - exchanged)}`,
        ].join(", "),
      );
    }
    return response;
  } catch {
    console.error("through_request_failed", {
      requestId: crypto.randomUUID(),
      operation,
    });
    return respond(failure("UNAVAILABLE"));
  }
}

export async function withWrite<Input, Output>(
  request: Request,
  schema: ZodType<Input>,
  invoke: (client: ConvexHttpClient, input: Input) => Promise<Result<Output>>,
  status = 200,
) {
  const parsed = await readWrite(request, appOrigin(), schema);
  if (!parsed.ok) return respond(parsed);
  return withClient(request, (client) => invoke(client, parsed.value), status);
}
