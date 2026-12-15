import { type ZodType } from "zod";
import {
  failure,
  success,
  type ErrorCode,
  type Result,
} from "../shared/contract";

const maxBodyBytes = 32 * 1024;

const errors: Record<ErrorCode, { status: number; message: string }> = {
  UNAUTHENTICATED: { status: 401, message: "Sign in to continue." },
  NOT_FOUND: { status: 404, message: "This resource is unavailable." },
  INVALID: { status: 422, message: "Check your input and try again." },
  CONFLICT: {
    status: 409,
    message: "This item changed. Reload its current state.",
  },
  ORIGIN: { status: 403, message: "This request was rejected." },
  TOO_LARGE: { status: 413, message: "This request is too large." },
  MEDIA_TYPE: { status: 415, message: "Send a JSON request." },
  RATE_LIMIT: { status: 429, message: "Too many requests. Try again later." },
  UNAVAILABLE: {
    status: 503,
    message: "The service is temporarily unavailable.",
  },
};

export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

export function respond<T>(result: Result<T>, status = 200) {
  if (result.ok)
    return Response.json(result.value, { status, headers: privateHeaders });
  const { status: errorStatus, message } = errors[result.code];
  return Response.json(
    { error: { code: result.code, message } },
    { status: errorStatus, headers: privateHeaders },
  );
}

export async function readWrite<T>(
  request: Request,
  origin: string | undefined,
  schema: ZodType<T>,
): Promise<Result<T>> {
  if (!origin || request.headers.get("origin") !== origin)
    return failure("ORIGIN");
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
    "application/json"
  ) {
    return failure("MEDIA_TYPE");
  }
  const length = request.headers.get("content-length");
  if (
    length !== null &&
    (!/^\d+$/.test(length) || Number(length) > maxBodyBytes)
  )
    return failure("TOO_LARGE");
  if (!request.body) return failure("INVALID");

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    let bytes = 0;
    let body = "";
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBodyBytes) {
        void reader.cancel().catch(() => undefined);
        return failure("TOO_LARGE");
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    const value: unknown = JSON.parse(body + decoder.decode());
    const parsed = schema.safeParse(value);
    return parsed.success ? success(parsed.data) : failure("INVALID");
  } catch {
    void reader.cancel().catch(() => undefined);
    return failure("INVALID");
  } finally {
    reader.releaseLock();
  }
}
