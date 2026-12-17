"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { redemptionRequest, sessionIdSchema } from "../shared/contract";
import { CameraCheck } from "./camera";
import { SignInLink } from "./chrome";
import { message, request, RequestError } from "./client";

const storageKey = "through.invitation";

function readToken() {
  const fragment = window.location.hash.slice(1);
  if (fragment) window.history.replaceState(null, "", window.location.pathname);
  try {
    if (fragment) {
      window.sessionStorage.removeItem(storageKey);
      if (redemptionRequest.safeParse({ token: fragment }).success)
        window.sessionStorage.setItem(storageKey, fragment);
    }
    return fragment || window.sessionStorage.getItem(storageKey);
  } catch {
    return fragment;
  }
}

export function Invite() {
  const router = useRouter();
  const token = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const stored = readToken();
    if (!stored) return;
    token.current = stored;
    setReady(redemptionRequest.safeParse({ token: stored }).success);
  }, []);

  async function begin() {
    setBusy(true);
    setError("");
    const input = redemptionRequest.safeParse({ token: token.current });
    try {
      if (!input.success) {
        setError("Open the full invitation link from your reviewer.");
        return;
      }
      const { sessionId } = await request(
        "/api/invitations/redeem",
        z.object({ sessionId: sessionIdSchema }),
        { method: "POST", body: input.data },
      );
      token.current = null;
      try {
        window.sessionStorage.removeItem(storageKey);
      } catch {
        /* Storage may be disabled. */
      }
      router.replace(`/session/${sessionId}`);
    } catch (cause) {
      setSignIn(
        cause instanceof RequestError && cause.code === "UNAUTHENTICATED",
      );
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell reading stack" id="main" tabIndex={-1}>
      <p className="kicker">Candidate invitation</p>
      <h1>Start your interview</h1>
      <div className="surface stack">
        <h2>Before you begin</h2>
        <p>
          Plan for 25–35 minutes. Use the invited email address. Your reviewer
          will see the answers, decisions, cited evidence, and work you submit.
        </p>
        <p>
          Work through the rounds in order. Once a turn is committed, the next
          round opens and you can resume from that point after a refresh.
        </p>
        <details className="artifact">
          <summary>Practice citing evidence</summary>
          <p>
            A library reported 14 missing returns this week. Its book drop was
            closed Monday. One possible prediction is that the overdue count
            will drop after the book drop reopens. Cite the closure notice and
            check the next daily count.
          </p>
        </details>
      </div>
      <CameraCheck />
      {error ? (
        <p role="alert" className="notice">
          {error}
        </p>
      ) : null}
      {signIn ? (
        <SignInLink source="invite" />
      ) : (
        <button
          type="button"
          className="button"
          onClick={begin}
          disabled={busy || !ready}
        >
          {busy ? "Opening interview…" : "Begin interview"}
        </button>
      )}
      {!ready ? (
        <p className="note">
          Open the invitation link to enable the interview.
        </p>
      ) : null}
    </main>
  );
}
