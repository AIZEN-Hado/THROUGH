# THROUGH pilot requirements

THROUGH is an interview platform for any role. The product goal is to capture candidate work and let assigned reviewers rate observable evidence. The first release is a single-team pilot with one synthetic checkout incident for backend engineering and synthetic identities. Additional interview types and role-specific exercises require a later release.

## Users and scope

- Reviewers issue and share expiring invitations, inspect submitted work, and record evidence-linked rubric ratings and a live follow-up outcome.
- Candidates complete a theory question, an incident decision and consequence, and a JavaScript submission using a starter and prepared example traces. Optional local camera preflight is available before the interview.
- Maintainers provision reviewer roles, operate isolated environments, and verify the release.
- The pilot excludes server-side or browser execution of candidate code, media capture or upload, automatic scoring, narration, search, tenant management, messaging, payments, and real hiring. A human does the follow-up using an existing meeting tool.

## Acceptance criteria

| ID  | The release passes when                                                                                                                                                                | Test                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| P01 | Only a provisioned reviewer can issue an invitation. It expires and can be redeemed only by its verified invited account. Same-account retry returns the same session.                 | Backend integration                      |
| P02 | A candidate can complete all four steps on either authored branch. A refreshed session returns the committed phase and receipt.                                                        | Backend integration and browser          |
| P03 | Invalid actions, unreleased references, stale revisions, and changed replays fail. An exact replay returns its original receipt. Competing commits at one revision produce one winner. | Backend integration                      |
| P04 | Candidate responses contain only released material. Other candidates and unassigned reviewers receive no session data or write access.                                                 | Backend integration                      |
| P05 | A reviewer can save revision-checked ratings and a prepared follow-up for a submission. Each numeric rating cites a valid event from that session. Reload shows the saved review.      | Backend integration and browser          |
| P06 | The candidate can finish using a keyboard with camera off. A failed commit keeps the draft and retries with the same action ID. Camera tracks are stopped when leaving preflight.      | Browser                                  |
| P07 | The client provides prepared coding examples, submits text, and renders submitted content as text. The reviewer sees the original work and no automatic score.                         | Backend integration and browser          |
| P08 | Requests with invalid schemas, origin, media type, or size are rejected. Protected responses are private, and write rate limits are enforced.                                          | HTTP boundary and backend integration    |
| P09 | The production build runs on OpenNext Workers and serves a successful health check. The invited path works in isolated staging when service access is provisioned.                     | Local Worker smoke and hosted Playwright |
