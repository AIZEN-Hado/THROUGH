# Architecture and integration contract

## Stack

Use a single Next.js App Router project with TypeScript, React, Tailwind, and Zod. Use Supabase Auth with an email sign-in flow and PostgreSQL for durable state. Use versioned SQL migrations and Postgres functions for operations that must commit together. Use Vitest for fixtures and logic and Playwright for browser checks. Develop against local Supabase or a shared development project containing synthetic data. Deploy the pilot on Cloudflare Workers via the OpenNext adapter, using a dedicated staging Supabase project. Use the Supabase HTTPS APIs from the Worker. Follow the [deployment and production plan](DEPLOYMENT.md).

A single web application keeps the team on one deployment and shared types. The incident engine uses a versioned decision table with deterministic transitions. Candidate and reviewer interfaces use a shared contract. Limit the first coding exercise to JavaScript with a disposable, sandboxed browser execution context.

- [Next.js route handlers](https://nextjs.org/docs/app/getting-started/route-handlers)
- [Supabase server-side authentication](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Playwright](https://playwright.dev/docs/intro)

## Data and authority

- `reviewers` grants reviewer access for the pilot. Provision it administratively. An authenticated candidate cannot grant a role.
- `invitations` stores a token hash, normalized invited email, issuer, scenario version, expiry, and redemption details. Return the random bearer token once. Redeem in a transaction against the verified email. A same-account retry returns the existing session.
- `sessions` stores candidate ID, reviewer ID, immutable scenario version, phase, revision, and completion time.
- `session_events` stores ordered decisions, predictions, artifact references, scenario consequences, submissions, and commit receipts. Unique keys protect event sequence and action idempotency. Enforce ownership server-side.
- `reviews` stores rubric version, criterion ratings, evidence event IDs, and follow-up outcome. The server checks evidence references belong to the reviewed session.

Keep transactional tables in a private schema. Expose a narrow set of RPC functions callable only by the Worker service role. Explicitly revoke function execution from public, anonymous, and authenticated client roles, use invoker privileges where possible, and fix the search path. Verify the authenticated user on each request, derive the actor ID from verified claims, and apply ownership and assigned-reviewer checks inside each RPC. Keep scenario source and future branches behind server-only module boundaries. Use non-cacheable authenticated responses, exact-origin checks for cookie-authenticated writes, input size bounds, and sanitized logs. Never log invite tokens or answer bodies. Disable third-party telemetry on invite landing pages and replace the token URL after redemption.

## State and endpoints

The authored path is `theory → triage → consequence → coding → submitted`. A GET always returns the committed current state. Candidate views use only released artifacts and display-friendly progress.

| Endpoint | Request and response |
| --- | --- |
| `POST /api/invitations` | Reviewer sends `{email}`. Returns `{inviteUrl, expiresAt}`. Scenario version comes from server configuration. |
| `POST /api/invitations/redeem` | Candidate sends `{token}`. Returns `{sessionId}`. |
| `GET /api/sessions/:id` | Candidate receives `{id, phase, revision, prompt, artifacts, allowedActions}`. Completed view includes receipt and completion time. |
| `POST /api/sessions/:id/actions` | Candidate sends `{actionId, expectedRevision, kind, payload}`. Returns `{receipt, session}` after commit. |
| `GET /api/reviewer/sessions` | Returns the reviewer's assigned sessions and stage. |
| `GET /api/reviewer/sessions/:id` | Returns timeline, rubric, and review draft for an assigned submitted session. |
| `PUT /api/reviewer/sessions/:id/review` | Reviewer sends `{expectedReviewRevision, ratings, evidenceEventIds, followUpOutcome}`. Returns the saved review. |

Action payloads are phase-specific. Theory sends `answer`. Triage sends `choiceId, prediction, evidenceIds`. Consequence sends `revisedDiagnosis, evidenceIds`. Coding sends `code, expectedResult, evidenceIds`. Return a consistent `{error:{code,message}}` body for errors. Use 401 for unauthenticated calls, 404 for unavailable or unowned sessions, 422 for invalid input, and 409 for stale revisions or conflicting idempotency keys.

In the transition transaction, check ownership first, lock the session row, and look up the action ID before comparing revisions. A repeat with the same request returns the original receipt and current state. A reused ID with changed content returns 409. Validate the phase and references, append decision and consequence, and update the session atomically. Deterministic transition selection must use the stored version and state. A losing concurrent request returns 409 and the UI reloads committed state. Refresh and network retry preserve the current phase.

## Coding preview and review

Create a disposable iframe with only `allow-scripts`, a restrictive Content Security Policy, and an embedded dedicated worker for the public examples. Require a hard worker deadline, bounded inputs and output, verify the iframe message source and a per-run nonce, and dispose of the context at completion or timeout. Keep ambient network, credentials, origin storage access, and all review data outside the execution context. If isolation is incomplete on Day 3, use an editor with prepared example traces and human review. The browser's example status is self-reported feedback. The authoritative review artifacts are the submitted code and recorded reasoning.

Camera preflight uses local preview only, releases tracks on exit, and offers a camera-free path. The reviewer can verify the candidate's reasoning in an existing call while using the replay and recording notes in THROUGH.
