# Pilot threat model

Baseline controls follow [OWASP ASVS 5.0](https://asvs.owasp.org/) and [OWASP Top 10:2025](https://top10.owasp.org/2025/). The verification evidence applies to this synthetic pilot.

## Assets and boundaries

Invite bearer tokens, verified account identities, candidate work, unreleased scenario evidence, reviews, deployment credentials, and availability are protected. Boundaries separate browser from Worker, Worker from Clerk and Convex, public Convex functions from internal provisioning and storage, and GitHub Actions from isolated deployment environments. Camera frames remain on the device.

| Boundary and entry | Threat | Mitigation |
| --- | --- | --- |
| Browser to Clerk sign-in | Account takeover or forged identity | Clerk owns sign-in, token lifetime, abuse controls and revocation. Convex validates issuer, audience and signed token claims. Require verified email at redemption. |
| Browser to landing and invites | Invite theft, replay or referrer leaks | Use a high-entropy random bearer and a SHA-256 digest in storage, exact verified email binding, expiry, same-account idempotency, a URL fragment, and no-referrer policy. |
| Browser to write routes | CSRF, malformed or oversized requests, flooding | Exact configured Origin, JSON-only streaming size checks, strict schema validation, and atomic per-identity write limits. Clerk rate-limits authentication. |
| Public Convex functions | Direct access, role escalation, forged reviewer evidence | Check identity and row ownership in each protected function. Role provisioning is internal. Validate all arguments again and check evidence against ordered events from the assigned submission. |
| Concurrent writes | Replayed or tampered action, lost update | Session-scoped action IDs and canonical payload comparison before revision validation. Commit receipt, event and state in one transaction. |
| Server responses and browser DOM | Unreleased evidence, HTML injection, private cache leaks | Shape release-specific DTOs, render candidate strings as React text, use nonce CSP and no-store, and prohibit framing. |
| Candidate coding workspace | Script execution or outbound requests | Provide authored text examples and treat code as inert submission data. |
| Browser camera | Frame disclosure or tracks left active | Ask after an explicit action, show local preview, stop tracks on exit or unmount, use no microphone and no uploads. |
| Worker, DB and CI | Secrets in logs, dependency compromise, stolen deploy key | Ignore local environment files, scope credentials to one service and target, pin versions, scan with Gitleaks and Semgrep, audit the lockfile, and log generic error codes with request IDs. |
| Availability and data access | Invite floods, expensive requests, privileged insider | Bound inputs, reads and write budgets, restrict administrative provisioning, enable service observability, isolate data, and require production retention and incident ownership decisions. |
