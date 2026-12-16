# Security

## Reporting

Report suspected vulnerabilities privately to the repository owner or use GitHub's private vulnerability reporting when enabled. Include the affected version and impact. Redact account data and secrets. Public issues are appropriate for general product bugs.

## Design

- Clerk issues short-lived authentication tokens. Convex verifies issuer and audience before applying reviewer-role and session-assignment checks. Candidate writes use revision and action IDs. Convex authorizes direct calls independently of the Worker.
- Write handlers accept bounded JSON from the configured origin. Convex checks the operation schema, phase, evidence and write budget. Invite bearers are hashed in storage and carried in URL fragments.
- The browser receives released candidate views or the assigned review. The Worker uses a nonce-based script policy, cache prevention for private responses, and framing protection. Candidate code is stored and rendered as text. Camera frames stay on the device.
- The app supplies no first-party long-lived credential. In production Clerk uses an HttpOnly client or refresh cookie. Clerk's separate `__session` JWT cookie is deliberately JavaScript-readable and expires after about a minute. A requirement that every session cookie be HttpOnly needs a server-side session integration before production. [Clerk cookie design](https://clerk.com/docs/guides/how-clerk-works/overview)
- Deployment credentials are scoped and environment-specific. Workflows check the pinned dependency graph, source, and Git history. Worker errors log a generated ID and event code without request bodies or credentials.

## Residual risks

The pilot uses one hiring team, short-lived browser tokens, fixed-window write budgets and managed provider availability. Before real hiring, validate tenant isolation, peak capacity, recovery, audit retention and candidate-data governance. Synchronize revocation policy and test the production Clerk instance, custom domain, cookies, and alerts in that environment. Use separate synthetic identities in staging with non-bypassable sign-in and limit staging access to invited reviewers. [Production readiness gates](docs/DEPLOYMENT.md)

The script CSP requires a nonce. Clerk component styles require inline CSS, and its browser workers use blob URLs. The write budget checks authenticated identities and bounds expensive transactions. Account-wide traffic protection and anomaly alarms belong at the edge and provider layers before a real launch.
