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
    const clerk = createClerkClient({
      ...credentials,
      telemetry: { disabled: true },
    });
    const state = await clerk.authenticateRequest(request, {
      acceptsToken: "session_token",
      authorizedParties: [origin],
    });
    const session = state.toAuth();
    const token = session?.userId
      ? await session.getToken({ template: "convex" })
      : null;
    if (!token) return respond(failure("UNAUTHENTICATED"));
    const endpoint = convexOrigin();
    if (!endpoint) return respond(failure("UNAVAILABLE"));
    operation = "convex";
    // A new client per request prevents credentials from being shared between users.
    const client = new ConvexHttpClient(endpoint, {
      logger: false,
      auth: token,
    });
    return respond(await invoke(client), status);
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
