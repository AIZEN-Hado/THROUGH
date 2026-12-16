import { describe, expect, it } from "vitest";
import { inviteRequest } from "../shared/contract";
import { readWrite, respond } from "../server/http";

const origin = "https://through.example.test";

function write(body: string, headers: Record<string, string> = {}) {
  return new Request(origin + "/api/invitations", {
    method: "POST",
    headers: { origin, "content-type": "application/json", ...headers },
    body,
  });
}

describe("HTTP write boundary", () => {
  it("blocks origin mismatches and an absent configured origin", async () => {
    const request = write("{}", {
      origin: "https://through.example.test.invalid",
    });
    expect(await readWrite(request, origin, inviteRequest)).toEqual({
      ok: false,
      code: "ORIGIN",
    });
    expect(await readWrite(write("{}"), undefined, inviteRequest)).toEqual({
      ok: false,
      code: "ORIGIN",
    });
  });

  it("rejects incompatible media and malformed or extra JSON fields", async () => {
    expect(
      await readWrite(
        write("{}", { "content-type": "text/plain" }),
        origin,
        inviteRequest,
      ),
    ).toEqual({ ok: false, code: "MEDIA_TYPE" });
    for (const value of [
      "{",
      "null",
      '{"email":"a@example.test","role":"reviewer"}',
      '{"email":"a@example.test<script>"}',
    ]) {
      expect(await readWrite(write(value), origin, inviteRequest)).toEqual({
        ok: false,
        code: "INVALID",
      });
    }
  });

  it("bounds body size even without a declared length", async () => {
    expect(
      await readWrite(
        write("{}", { "content-length": "40000" }),
        origin,
        inviteRequest,
      ),
    ).toEqual({ ok: false, code: "TOO_LARGE" });
    expect(
      await readWrite(write("x".repeat(33 * 1024)), origin, inviteRequest),
    ).toEqual({ ok: false, code: "TOO_LARGE" });
  });

  it("parses a valid DTO and returns private generic errors", async () => {
    expect(
      await readWrite(
        write('{"email":" A@Example.Test "}'),
        origin,
        inviteRequest,
      ),
    ).toEqual({ ok: true, value: { email: "a@example.test" } });
    const response = respond({ ok: false, code: "INVALID" });
    expect(response.status).toBe(422);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({
      error: { code: "INVALID", message: "Check your input and try again." },
    });
  });
});
