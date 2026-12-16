import type { ZodType } from "zod";
import { errorResponse, type ErrorCode } from "../shared/contract";

export class RequestError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "RequestError";
  }
}

export async function request<T>(
  url: string,
  schema: ZodType<T>,
  write?: { method: "POST" | "PUT"; body: unknown },
): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
    ...(write
      ? {
          method: write.method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(write.body),
        }
      : {}),
  }).catch(() => {
    throw new RequestError(
      "UNAVAILABLE",
      "The request could not reach the service. Please retry.",
    );
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = errorResponse.safeParse(body);
    if (parsed.success)
      throw new RequestError(parsed.data.error.code, parsed.data.error.message);
    throw new RequestError(
      "UNAVAILABLE",
      "The service is temporarily unavailable.",
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    throw new RequestError(
      "UNAVAILABLE",
      "The service returned an unexpected response.",
    );
  return parsed.data;
}

export function message(error: unknown) {
  return error instanceof RequestError
    ? error.message
    : "Something went wrong. Please try again.";
}
