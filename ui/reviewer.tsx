"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import {
  interviewTemplateIds,
  inviteRequest,
  reviewerListSchema,
  type ReviewListItem,
} from "../shared/contract";
import { interviewPresentation } from "../shared/interviews";
import { SignInLink } from "./chrome";
import { message, request, RequestError } from "./client";

const inviteResponse = z.object({ inviteUrl: z.url(), expiresAt: z.number() });

export function Reviewer() {
  const [sessions, setSessions] = useState<ReviewListItem[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [signin, setSignin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState<z.infer<typeof inviteResponse> | null>(
    null,
  );

  const load = useCallback(async () => {
    setLoadError("");
    try {
      setSessions(await request("/api/reviewer/sessions", reviewerListSchema));
    } catch (cause) {
      setSignin(
        cause instanceof RequestError && cause.code === "UNAUTHENTICATED",
      );
      setLoadError(message(cause));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const input = inviteRequest.safeParse({
      email: values.get("email"),
      templateId: values.get("templateId"),
    });
    if (!input.success) {
      setFormError("Check the email address and interview template.");
      return;
    }
    setBusy(true);
    setInvite(null);
    setFormError("");
    try {
      const result = await request("/api/invitations", inviteResponse, {
        method: "POST",
        body: input.data,
      });
      const inviteUrl = new URL(result.inviteUrl);
      if (
        inviteUrl.origin !== window.location.origin ||
        inviteUrl.pathname !== "/invite"
      ) {
        throw new RequestError(
          "UNAVAILABLE",
          "The invitation was issued for a different app origin.",
        );
      }
      setInvite(result);
      form.reset();
    } catch (cause) {
      setFormError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell stack" id="main" tabIndex={-1}>
      <Link href="/teams">Hiring teams</Link>
      <h1>Reviewer workspace</h1>
      {loadError ? (
        <p role="alert" className="notice">
          {loadError}
        </p>
      ) : null}
      {signin ? (
        <SignInLink source="reviewer" />
      ) : loadError ? (
        <button className="button secondary" onClick={load}>
          Retry workspace
        </button>
      ) : null}
      {sessions === null && !loadError ? (
        <p role="status">Loading assigned sessions…</p>
      ) : null}
      {sessions !== null ? (
        <div className="workspace">
          <section className="surface stack">
            <h2>Assigned sessions</h2>
            {sessions.length === 0 ? (
              <p className="note">
                Sessions appear when candidates redeem an invitation.
              </p>
            ) : (
              <ul className="timeline">
                {sessions.map((session) => (
                  <li className="tight" key={session.id}>
                    <p className="strong">
                      {
                        interviewPresentation[session.templateId ?? "checkout"]
                          .title
                      }
                    </p>
                    <p>
                      {
                        interviewPresentation[session.templateId ?? "checkout"]
                          .phaseNames[session.phase]
                      }
                    </p>
                    <p className="note">
                      Opened{" "}
                      <time
                        dateTime={new Date(session.createdAt).toISOString()}
                      >
                        {new Date(session.createdAt).toISOString().slice(0, 10)}
                      </time>
                      {" · "}
                      {session.id.slice(-8)}
                    </p>
                    {session.phase === "submitted" ? (
                      <Link
                        className="session-link"
                        href={`/reviewer/${session.id}`}
                      >
                        Open review{" "}
                        <span className="sr-only">
                          for session {session.id.slice(-8)}
                        </span>
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="button secondary" onClick={load}>
              Refresh sessions
            </button>
          </section>
          <section className="surface stack">
            <h2>Issue an invitation</h2>
            <form className="stack" onSubmit={issue}>
              <label className="tight">
                Interview template
                <select className="field" name="templateId">
                  {interviewTemplateIds.map((id) => (
                    <option key={id} value={id}>
                      {interviewPresentation[id].title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="tight">
                Candidate email
                <input
                  className="field"
                  type="email"
                  name="email"
                  required
                  maxLength={254}
                  autoComplete="off"
                />
              </label>
              <button className="button" type="submit" disabled={busy}>
                {busy ? "Issuing…" : "Create invitation"}
              </button>
            </form>
            {formError ? (
              <p className="notice" role="alert">
                {formError}
              </p>
            ) : null}
            {invite ? (
              <div className="tight">
                <p role="status">
                  Invitation ready. Share the link directly with the candidate.
                </p>
                <label className="tight">
                  Invitation link
                  <input
                    className="field"
                    readOnly
                    value={invite.inviteUrl}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </label>
                <p className="note">
                  Expires{" "}
                  <time dateTime={new Date(invite.expiresAt).toISOString()}>
                    {new Date(invite.expiresAt)
                      .toISOString()
                      .slice(0, 16)
                      .replace("T", " ")}{" "}
                    UTC
                  </time>
                  .
                </p>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </main>
  );
}
