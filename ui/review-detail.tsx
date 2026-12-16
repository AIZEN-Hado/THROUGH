"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  criteria,
  reviewerSessionSchema,
  reviewRequest,
  savedReviewSchema,
  type Action,
  type ActionKind,
  type Criterion,
  type ReviewerSession,
  type RubricItem,
  type SavedReview,
} from "../shared/contract";
import { Evidence, SignInLink } from "./chrome";
import { message, request, RequestError } from "./client";

const eventLabels: Record<ActionKind, string> = {
  answer: "Theory response",
  decide: "Mitigation and prediction",
  revise: "Revised diagnosis",
  submit: "Code and expected result",
};

const criterionEvidence: Record<Criterion, ActionKind> = {
  theory: "answer",
  diagnosis: "decide",
  adaptation: "revise",
  implementation: "submit",
  verification: "submit",
};

function ResponseText({ action }: { action: Action }) {
  switch (action.kind) {
    case "answer":
      return <p>{action.payload.answer}</p>;
    case "decide":
      return (
        <>
          <p className="strong">
            {action.payload.choiceId === "pause"
              ? "Pause automatic retries"
              : "Roll back the gateway adapter"}
          </p>
          <p>{action.payload.prediction}</p>
        </>
      );
    case "revise":
      return <p>{action.payload.revisedDiagnosis}</p>;
    case "submit":
      return (
        <>
          <pre className="code-display">{action.payload.code}</pre>
          <p>{action.payload.expectedResult}</p>
        </>
      );
  }
}

function RatingFields({
  item,
  detail,
}: {
  item: RubricItem;
  detail: ReviewerSession;
}) {
  const events = detail.timeline.filter(
    ({ action }) => action.kind === criterionEvidence[item.id],
  );
  return (
    <fieldset className="stack artifact pt-4">
      <legend className="strong">{item.label}</legend>
      <label className="tight">
        {item.label} rating
        <select
          className="field"
          name={`rating-${item.id}`}
          defaultValue={detail.review?.ratings[item.id] ?? "insufficient"}
        >
          <option value="insufficient">Insufficient evidence</option>
          {item.anchors.map((description, rating) => (
            <option value={rating} key={description}>
              {rating} · {description}
            </option>
          ))}
        </select>
      </label>
      <label className="tight">
        {item.label} evidence
        <select
          className="field"
          name={`evidence-${item.id}`}
          defaultValue={detail.review?.evidenceEventIds[item.id] ?? ""}
        >
          <option value="">Select an event</option>
          {events.map((event) => (
            <option value={event.id} key={event.id}>
              Turn {event.action.expectedRevision + 1} ·{" "}
              {eventLabels[event.action.kind]}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}

function payload(form: FormData, revision: number) {
  const ratings = Object.fromEntries(
    criteria.map((criterion) => {
      const value = form.get(`rating-${criterion}`);
      return [criterion, value === "insufficient" ? value : Number(value)];
    }),
  );
  const evidenceEventIds = Object.fromEntries(
    criteria.flatMap((criterion) => {
      const value = form.get(`evidence-${criterion}`);
      return value ? [[criterion, value]] : [];
    }),
  );
  return reviewRequest.safeParse({
    expectedReviewRevision: revision,
    ratings,
    evidenceEventIds,
    followUpOutcome: { status: form.get("followup"), notes: form.get("notes") },
  });
}

export function ReviewDetail({ id }: { id: string }) {
  const endpoint = `/api/reviewer/sessions/${encodeURIComponent(id)}`;
  const [detail, setDetail] = useState<ReviewerSession | null>(null);
  const [error, setError] = useState("");
  const [needsReload, setNeedsReload] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedReview | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setDetail(await request(endpoint, reviewerSessionSchema));
      setNeedsReload(false);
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

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || busy || needsReload) return;
    setError("");
    const input = payload(
      new FormData(event.currentTarget),
      detail.review?.revision ?? 0,
    );
    if (!input.success) {
      setError("Check the ratings, evidence references, and follow-up notes.");
      return;
    }
    if (
      criteria.some(
        (criterion) =>
          input.data.ratings[criterion] !== "insufficient" &&
          !input.data.evidenceEventIds[criterion],
      )
    ) {
      setError("Select an event for each numeric rating.");
      return;
    }
    if (
      input.data.followUpOutcome.status !== "pending" &&
      !input.data.followUpOutcome.notes
    ) {
      setError("Add a note for the recorded follow-up outcome.");
      return;
    }
    setBusy(true);
    try {
      const review = await request(endpoint + "/review", savedReviewSchema, {
        method: "PUT",
        body: input.data,
      });
      setSaved(review);
      setDetail({ ...detail, review });
    } catch (cause) {
      setNeedsReload(
        cause instanceof RequestError && cause.code === "CONFLICT",
      );
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell stack" id="main" tabIndex={-1}>
      <Link className="text-link w-fit" href="/reviewer">
        Back to assigned sessions
      </Link>
      <h1>Session review</h1>
      {!detail ? (
        <>
          {error ? (
            <p className="notice" role="alert">
              {error}
            </p>
          ) : (
            <p role="status">Loading review…</p>
          )}
          {signIn ? (
            <SignInLink source="reviewer" />
          ) : error ? (
            <button className="button secondary" onClick={load}>
              Retry review
            </button>
          ) : null}
        </>
      ) : (
        <div className="workspace">
          <div className="stack">
            <section className="surface stack" aria-label="Candidate timeline">
              <h2>Candidate timeline</h2>
              <ol className="timeline">
                {detail.timeline.map((event) => (
                  <li key={event.id} className="tight">
                    <h3>
                      Turn {event.action.expectedRevision + 1} ·{" "}
                      {eventLabels[event.action.kind]}
                    </h3>
                    <ResponseText action={event.action} />
                    {"evidenceIds" in event.action.payload ? (
                      <p className="note">
                        Cited evidence ·{" "}
                        {event.action.payload.evidenceIds
                          .map(
                            (item) =>
                              detail.artifacts.find(
                                ({ id: artifactId }) => artifactId === item,
                              )?.label ?? item,
                          )
                          .join(", ")}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
            <Evidence artifacts={detail.artifacts} />
          </div>
          <form
            className="surface stack"
            onSubmit={save}
            key={detail.review?.revision ?? 0}
          >
            <h2>Evidence-linked rubric</h2>
            <p className="note">
              Use insufficient evidence when the work did not give a fair
              opportunity to observe the skill.
            </p>
            {detail.rubric.map((item) => (
              <RatingFields key={item.id} item={item} detail={detail} />
            ))}
            <section className="stack artifact pt-4">
              <h2>Follow-up verification</h2>
              <p>{detail.verificationPrompt}</p>
              <details className="artifact">
                <summary>{detail.reviewerExample.label}</summary>
                <pre>{detail.reviewerExample.content}</pre>
              </details>
              <label className="tight">
                Follow-up outcome
                <select
                  className="field"
                  name="followup"
                  defaultValue={
                    detail.review?.followUpOutcome.status ?? "pending"
                  }
                >
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="insufficient">Insufficient evidence</option>
                </select>
              </label>
              <label className="tight">
                Follow-up notes
                <textarea
                  className="field"
                  name="notes"
                  maxLength={3000}
                  defaultValue={detail.review?.followUpOutcome.notes}
                />
              </label>
            </section>
            {saved ? (
              <p className="receipt" role="status">
                Review revision {saved.revision} saved.
              </p>
            ) : detail.review ? (
              <p className="note">Saved revision {detail.review.revision}</p>
            ) : null}
            {error ? (
              <p className="notice" role="alert">
                {error}
              </p>
            ) : null}
            {needsReload ? (
              <button className="button secondary" type="button" onClick={load}>
                Load latest review
              </button>
            ) : null}
            <button
              className="button"
              disabled={busy || needsReload}
              type="submit"
            >
              {busy ? "Saving…" : "Save review"}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
