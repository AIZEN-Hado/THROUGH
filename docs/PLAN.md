# Four-day build plan

Two human owners work in parallel, each with one coding agent. Swap Claude and Codex assignments if that better matches the team. Use one shared contract and one daily integrated demo.

| Day | Owner A with Codex | Owner B with Claude | Integrated exit check |
| --- | --- | --- | --- |
| 1 | Bootstrap and pin dependencies. Set up Convex schema, Clerk, and the OpenNext Workers preview. Freeze TypeScript request and response schemas and seed the incident decision table. | Build the invitation entrance, theory and incident screens against mock fixtures. Establish keyboard navigation, responsive layout, and error states. | Both agents run the same app scaffold. Sign-in and one authenticated read work through the Workers preview. Mock flow reaches the coding screen. |
| 2 | Implement invitation creation and redemption, ownership, transitions, transactional idempotency, and session reads. Test cross-account access and concurrency. | Wire the candidate screens to the shared contract. Add decision receipt, artifact viewer, local camera preflight, coding editor, and refresh recovery. Add optional playback for authored theory prompts if the private audio binding and licensed voice are ready. | A candidate can redeem a real invite and get a persisted consequence after committing a decision. |
| 3 | Implement reviewer queries, event-linked ratings, prepared verification prompts, and rubric persistence. Check server bundles and responses for future artifacts. | Build reviewer timeline and ratings, finish the browser coding preview if isolated, and add the full-path Playwright test. Use the prepared-example fallback if the runner is incomplete. | Both consequence branches finish. Reviewer saves a rating anchored to a candidate event and records a verification outcome. |
| 4 | Run security, concurrency, replay, and deployment checks. Deploy to the authorized Cloudflare staging environment. Rehearse rollback, reset, and data cleanup. | Run keyboard, camera-off, offline retry, and desktop presentation checks. Rehearse both candidate and reviewer paths with synthetic data. | A second person can reproduce the demo from a fresh checkout and exercise the hosted path on Cloudflare. All required release checks have a recorded result. |

## Coordination

- Day 1 starts with both owners agreeing on schemas, endpoint names, and which release checks are mandatory. Owner A merges the scaffold. Owner B pulls the scaffold before opening feature branches.
- Owner B uses mock transport with the same runtime schemas until Owner A lands the real endpoints. Keep mock fixtures synthetic and limited to test mode.
- Merge small pull requests each day. Escalate contract disagreements between the two human owners in the next integration checkpoint.
- Preserve the theory round, authored branch, coding submission, replay, and ownership checks if time runs short. Defer optional narration if licensing, keys, or playback authorization are incomplete. Drop code execution before reducing authorization or accessibility. Use an existing call for the live check.
- Day 4 completion means an invited pilot demo on Cloudflare with synthetic data. The [deployment runbook](DEPLOYMENT.md) defines readiness gates for hiring traffic and when to add Runpod. Hiring validation and managed-device deployment are later milestones.

## Kickoff prompts

**Codex** — Read AGENTS.md and ARCHITECTURE.md. Own the server and data track from PLAN.md. Start by publishing the shared schemas, deterministic fixture contract, and setup commands. Verify session ownership and concurrent action semantics in integration tests.

**Claude** — Read AGENTS.md, PRODUCT.md, and ASSESSMENT.md. Own candidate and reviewer UI from PLAN.md. Use contract fixtures until endpoints land. Prioritize a keyboard-accessible candidate flow and a reviewer who can cite an exact event for each rating.
