import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import type { ZodType } from "zod";
import { failure, type Result } from "../shared/contract";
import { appOrigin, clerkConfigured, convexOrigin } from "./config";
import { readWrite, respond } from "./http";

export async function withClient<T>(
  invoke: (client: ConvexHttpClient) => Promise<Result<T>>,
  status = 200,
) {
  try {
    if (!clerkConfigured()) return respond(failure("UNAUTHENTICATED"));
    const session = await auth();
    const token = session.userId
      ? await session.getToken({ template: "convex" })
      : null;
    if (!token) return respond(failure("UNAUTHENTICATED"));
    const endpoint = convexOrigin();
    if (!endpoint) return respond(failure("UNAVAILABLE"));
    // A new client per request prevents credentials from being shared between users.
    const client = new ConvexHttpClient(endpoint, {
      logger: false,
      auth: token,
    });
    return respond(await invoke(client), status);
  } catch {
    console.error("convex_request_failed", { requestId: crypto.randomUUID() });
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
  return withClient((client) => invoke(client, parsed.value), status);
}
