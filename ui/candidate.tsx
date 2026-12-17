"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { z } from "zod";
import {
  actionRequest,
  candidateSessionSchema,
  phases,
  receiptSchema,
  type Action,
  type CandidateSession,
} from "../shared/contract";
import { interviewPresentation } from "../shared/interviews";
import { Evidence, SignInLink } from "./chrome";
import { message, request, RequestError } from "./client";

const commitResponse = z.object({
  receipt: receiptSchema,
  session: candidateSessionSchema,
});

function draftFrom(session: CandidateSession, form: FormData) {
  const [kind] = session.allowedActions;
  const evidenceIds = form.getAll("evidence");
  const { format } = interviewPresentation[session.templateId ?? "checkout"];
  const payloads = {
    answer: { answer: form.get("answer") },
    decide: {
      choiceId: form.get("choice"),
      prediction: form.get("prediction"),
      evidenceIds,
    },
    revise: { revisedDiagnosis: form.get("diagnosis"), evidenceIds },
    submit: {
      [format === "code" ? "code" : "deliverable"]: form.get("deliverable"),
      expectedResult: form.get("expected"),
      evidenceIds,
    },
  };
  return kind
    ? actionRequest.safeParse({
        actionId: crypto.randomUUID(),
        expectedRevision: session.revision,
        kind,
        payload: payloads[kind],
      })
    : null;
}

function WorkFields({ session }: { session: CandidateSession }) {
  const presentation = interviewPresentation[session.templateId ?? "checkout"];
  if (session.phase === "theory") {
    return (
      <label className="tight">
        {presentation.labels.answer}
        <textarea className="field" name="answer" required maxLength={3000} />
      </label>
    );
  }
  if (session.phase === "triage") {
    return (
      <div className="stack">
        <fieldset className="tight">
          <legend>{presentation.decisionLabel}</legend>
          {(session.choices ?? presentation.choices).map(({ id, label }) => (
            <label className="check" key={id}>
              <input type="radio" name="choice" value={id} required /> {label}
            </label>
          ))}
        </fieldset>
        <label className="tight">
          {presentation.labels.decide}
          <textarea
            className="field"
            name="prediction"
            required
            maxLength={3000}
          />
        </label>
      </div>
    );
  }
  if (session.phase === "consequence") {
    return (
      <label className="tight">
        {presentation.labels.revise}
        <textarea
          className="field"
          name="diagnosis"
          required
          maxLength={3000}
        />
      </label>
    );
  }
  const code = presentation.format === "code";
  const starter = code
    ? session.artifacts.find(({ id }) => id === "starter")
    : undefined;
  return (
    <div className="stack">
      <label className="tight">
        {presentation.labels.submit}
        <textarea
          className={code ? "field code-field" : "field"}
          name="deliverable"
          defaultValue={starter?.content}
          spellCheck={!code}
          required
          maxLength={8000}
        />
      </label>
      <label className="tight">
        {presentation.outcomeLabel}
        <textarea className="field" name="expected" required maxLength={3000} />
      </label>
    </div>
  );
}

function Citations({ session }: { session: CandidateSession }) {
  return (
    <fieldset className="tight">
      <legend>Cite available evidence</legend>
      {session.artifacts.map((artifact) => (
        <label className="check" key={artifact.id}>
          <input type="checkbox" name="evidence" value={artifact.id} />
          {artifact.label}
        </label>
      ))}
    </fieldset>
  );
}

export function Candidate({ id }: { id: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [session, setSession] = useState<CandidateSession | null>(null);
  const [error, setError] = useState("");
  const [signIn, setSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Action | null>(null);
  const endpoint = `/api/sessions/${encodeURIComponent(id)}`;

  const load = useCallback(async () => {
    setError("");
    setSignIn(false);
    try {
      setSession(await request(endpoint, candidateSessionSchema));
    } catch (cause) {
      setSignIn(
        cause instanceof RequestError && cause.code === "UNAUTHENTICATED",
      );
      setError(message(cause));
    }
  }, [endpoint]);

  useEffect(() => {
    void load();
  }, [load]);
  const revision = session?.revision;
  useEffect(() => {
    if (revision !== undefined) heading.current?.focus();
  }, [revision]);

  async function commit(move: Action) {
    setPending(move);
    setBusy(true);
    setError("");
    try {
      const committed = await request(endpoint + "/actions", commitResponse, {
        method: "POST",
        body: move,
      });
      setSession(committed.session);
      setPending(null);
    } catch (cause) {
      if (cause instanceof RequestError && cause.code === "CONFLICT") {
        setPending(null);
        await load();
        setError("The interview changed. The current committed step is shown.");
      } else {
        if (
          cause instanceof RequestError &&
          (cause.code === "INVALID" || cause.code === "NOT_FOUND")
        )
          setPending(null);
        setError(message(cause));
      }
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || pending || busy) return;
    const move = draftFrom(session, new FormData(event.currentTarget));
    if (!move?.success) {
      setError(
        "Complete the response and cite at least one artifact where requested.",
      );
      return;
    }
    void commit(move.data);
  }

  if (!session)
    return (
      <main className="shell reading stack" id="main" tabIndex={-1}>
        <h1>Interview</h1>
        {error ? (
          <p role="alert" className="notice">
            {error}
          </p>
        ) : (
          <p role="status">Loading interview…</p>
        )}
        {signIn ? (
          <SignInLink session={id} />
        ) : error ? (
          <button className="button secondary" onClick={load}>
            Try again
          </button>
        ) : null}
      </main>
    );

  const { title, phaseNames } =
    interviewPresentation[session.templateId ?? "checkout"];
  return (
    <main className="shell stack" id="main" tabIndex={-1}>
      <ol className="step-list" aria-label="Interview progress">
        {phases.map((phase) => (
          <li
            key={phase}
            aria-current={session.phase === phase ? "step" : undefined}
          >
            {phaseNames[phase]}
          </li>
        ))}
      </ol>
      <p className="kicker">{session.templateName ?? title}</p>
      <h1 ref={heading} tabIndex={-1}>
        {phaseNames[session.phase]}
      </h1>
      {session.receipt ? (
        <p className="receipt" role="status">
          Turn {session.receipt.revision} committed ·{" "}
          <time dateTime={new Date(session.receipt.committedAt).toISOString()}>
            {new Date(session.receipt.committedAt).toISOString().slice(11, 19)}{" "}
            UTC
          </time>
        </p>
      ) : null}
      <div className="workspace">
        <div className="surface stack">
          <p className="strong" id="round-prompt">
            {session.prompt}
          </p>
          {session.phase !== "submitted" ? (
            <form
              className="stack"
              key={session.revision}
              onSubmit={submit}
              aria-describedby="round-prompt"
            >
              <fieldset className="stack" disabled={Boolean(pending)}>
                <WorkFields session={session} />
                {session.phase === "theory" ? null : (
                  <Citations session={session} />
                )}
              </fieldset>
              {error ? (
                <p className="notice" role="alert">
                  {error}
                </p>
              ) : null}
              {pending ? (
                <button
                  className="button"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void commit(pending);
                  }}
                >
                  {busy ? "Committing…" : "Retry commit"}
                </button>
              ) : (
                <button className="button" type="submit" disabled={busy}>
                  {session.phase === "coding"
                    ? "Submit work"
                    : "Commit response"}
                </button>
              )}
            </form>
          ) : null}
        </div>
        {session.artifacts.length ? (
          <Evidence artifacts={session.artifacts} />
        ) : null}
      </div>
    </main>
  );
}
