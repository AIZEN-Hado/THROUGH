# Architecture and integration contract

## Stack

Use a single Next.js App Router project with TypeScript, React, Tailwind, and Zod. Clerk supplies authenticated identities. Convex supplies typed queries, transactional mutations, schema, and indexes. Use one Convex deployment per environment and personal development deployments for each builder. Cloudflare Workers runs Next.js via OpenNext. Next.js routes pass short-lived Clerk tokens to Convex over HTTPS. Use Vitest and convex-test for logic and integration checks and Playwright for the hosted flow. Follow the [deployment plan](DEPLOYMENT.md).

A single web application keeps the team on one deployment and shared types. The incident engine uses a versioned decision table with deterministic transitions. Candidate and reviewer interfaces use a shared contract. Limit the first coding exercise to JavaScript with a disposable, sandboxed browser execution context.

- [Next.js route handlers](https://nextjs.org/docs/app/getting-started/route-handlers)
- [Convex App Router integration](https://docs.convex.dev/client/nextjs/app-router)
- [Clerk with Convex](https://docs.convex.dev/auth/clerk)
- [Convex mutation transaction semantics](https://docs.convex.dev/database/advanced/occ)
- [Playwright](https://playwright.dev/docs/intro)

## Data and authority

- `reviewers` grants reviewer access for the pilot. Provision it administratively. An authenticated candidate cannot grant a role.
- `invitations` stores a token hash, normalized invited email, issuer, scenario version, expiry, and redemption details. Return the random bearer token once. Redeem in a mutation against an email with verified status from Clerk. A same-account retry returns the existing session.
- `sessions` stores candidate ID, reviewer ID, immutable scenario version, phase, revision, and completion time.
- `session_events` stores ordered decisions, predictions, artifact references, scenario consequences, submissions, and commit receipts. Index by session and sequence. Store action receipts indexed by session and action ID. Enforce logical uniqueness through indexed reads and writes in the same mutation. Enforce ownership server-side.
- `reviews` stores rubric version, criterion ratings, evidence event IDs, and follow-up outcome. The server checks evidence references belong to the reviewed session.

Every public Convex function validates arguments, reads the verified identity with the auth API, and checks candidate ownership or reviewer assignment. Validate those rules even for direct calls that bypass the Next.js routes. Store users by stable provider identity. Configure and verify the trusted email and email verification claims for invite redemption. Mark helpers and privileged jobs internal. Keep scenario definitions and unreleased branches in Convex-only modules and return explicitly shaped views. Use non-cacheable authenticated responses, exact-origin checks for cookie-authenticated writes, input size bounds, and sanitized logs. Never log invite tokens or answer bodies. Disable third-party telemetry on invite landing pages and replace the token URL after redemption.

## State and endpoints

The authored path is `theory → triage → consequence → coding → submitted`. A GET always returns the committed current state. Candidate views use only released artifacts and display-friendly progress.

| Endpoint                                | Request and response                                                                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/invitations`                 | Reviewer sends `{email}`. Returns `{inviteUrl, expiresAt}`. Scenario version comes from server configuration.                                           |
| `POST /api/invitations/redeem`          | Candidate sends `{token}`. Returns `{sessionId}`.                                                                                                       |
| `GET /api/sessions/:id`                 | Candidate receives `{id, phase, revision, prompt, artifacts, allowedActions}`. Completed view includes receipt and completion time.                     |
| `POST /api/sessions/:id/actions`        | Candidate sends `{actionId, expectedRevision, kind, payload}`. Returns `{receipt, session}` after commit.                                               |
| `GET /api/sessions/:id/audio/:clipId`   | Streams a private clip only after Convex confirms candidate ownership and that the clip belongs to a released prompt. Missing audio falls back to text. |
| `GET /api/reviewer/sessions`            | Returns the reviewer's assigned sessions and stage.                                                                                                     |
| `GET /api/reviewer/sessions/:id`        | Returns timeline, rubric, and review draft for an assigned submitted session.                                                                           |
| `PUT /api/reviewer/sessions/:id/review` | Reviewer sends `{expectedReviewRevision, ratings, evidenceEventIds, followUpOutcome}`. Returns the saved review.                                        |

Action payloads are phase-specific. Theory sends `answer`. Triage sends `choiceId, prediction, evidenceIds`. Consequence sends `revisedDiagnosis, evidenceIds`. Coding sends `code, expectedResult, evidenceIds`. Return a consistent `{error:{code,message}}` body for errors. Use 401 for unauthenticated calls, 404 for unavailable or unowned sessions, 422 for invalid input, and 409 for stale revisions or conflicting idempotency keys.

In one Convex mutation, check ownership, read the session document, and look up the action ID before comparing revisions. Concurrent writes to the session document are resolved by Convex optimistic concurrency control. A repeat with the same request returns the original receipt and current state. A reused ID with changed content returns 409. Validate the phase and references, append decision and consequence, and update the session atomically. Deterministic transition selection must use the stored version and state. A losing concurrent request returns 409 and the UI reloads committed state. Refresh and network retry preserve the current phase.

## Coding preview and review

Create a disposable iframe with only `allow-scripts`, a restrictive Content Security Policy, and an embedded dedicated worker for the public examples. Require a hard worker deadline, bounded inputs and output, verify the iframe message source and a per-run nonce, and dispose of the context at completion or timeout. Keep ambient network, credentials, origin storage access, and all review data outside the execution context. If isolation is incomplete on Day 3, use an editor with prepared example traces and human review. The browser's example status is self-reported feedback. The authoritative review artifacts are the submitted code and recorded reasoning.

Camera preflight uses local preview only, releases tracks on exit, and offers a camera-free path. The reviewer can verify the candidate's reasoning in an existing call while using the replay and recording notes in THROUGH.

## Module boundaries

```mermaid
flowchart LR
    Browser["Candidate and reviewer UI"] --> Worker["Next.js routes on Cloudflare"]
    Browser --> Clerk["Clerk hosted sign-in"]
    Worker --> Clerk
    Worker --> Convex["Convex public functions"]
    Browser --> Contract["Shared validation and view types"]
    Worker --> Contract
    Convex --> Contract
    Convex --> Engine["Server-only scenario and rules"]
    Convex --> Storage["Indexed Convex tables"]
    Engine --> Contract
```

The shared contract imports only Zod. The scenario and transition rules are pure. Convex adapters own storage, authorization, rate limits and transactional commits. The HTTP adapter authenticates the incoming request with Clerk, obtains a Convex JWT, streams bounded JSON, and maps safe errors. UI calls HTTP using shared view types. Inner layers have no imports from HTTP or UI.

The pilot uses prepared authored examples in place of code execution. Verification and reviewer-only fixtures stay server-side. The audio route returns a private, generic 404 while narration is disabled. An invite URL uses a fragment so the initial request carries no token. The browser keeps it in same-tab session storage across sign-in and clears it after redemption.

Failed writes use 403 for rejected origins, 413 for body size, 415 for content type, and 429 for exhausted write budgets. Transport failures use 503. Reviewer lists are bounded to 50 recent assignments for the pilot. Action and review evidence sets are bounded by the single fixture and its committed events.
