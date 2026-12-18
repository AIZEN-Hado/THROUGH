# THROUGH implementation plan

The first release is the synthetic four-day pilot in [docs/PLAN.md](docs/PLAN.md). The [architecture](docs/ARCHITECTURE.md) is the shared contract. Use stacked backend and product branches, with one lockfile. Keep merges with the repository owner.

| Order | Status           | Deliverable and verification                                                                                                              |
| ----- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Complete         | Inventory, setup report, PRD, threat model, architecture and ADRs.                                                                        |
| 2     | Complete         | Pin stack. Build shared DTOs, original fixture, pure state machine, and domain tests.                                                     |
| 3     | Complete locally | Implement Convex schema, authorization, invites, actions and reviews. Exercise negative, replay and concurrent cases.                     |
| 4     | Complete locally | Implement authenticated routes, request limits, security headers, and OpenNext health. Verify transport boundaries and Worker preview.    |
| 5     | Complete locally | Implement candidate and reviewer UI, keyboard and retry behavior, and Playwright journeys.                                                |
| 6     | Complete locally | Add CI, reporting, security and deployment runbooks. Review correctness and security at each milestone.                                   |
| 7     | Staging verified | Run all local release checks. Deploy and verify isolated staging when credentials permit. Record production approval and readiness gates. |

The documented design is the starting point. The owner delegated implementation decisions and requested autonomous execution. The prepared coding example fallback and text-only prompts are the launch baseline.

## Multi-role release

See the [product roadmap](docs/PRODUCT-ROADMAP.md) for the proposed feature scope, delivery gates, competitor comparison, and pilot benchmarks.

The first increment adds versioned checkout and support templates, invitation-time selection, and one reviewer workspace for both. The next increment can use the same contract for operations and structured Q&A before authoring and tenant workflows expand.

The first increment passed local release checks and all three authenticated OpenNext journeys. Hosted staging verification is pending. See the [verification record](docs/VERIFICATION.md#local-multi-role-template-verification).

## Hiring-team workflow

Teams can grant reviewer access, publish immutable assessment versions, issue and replace candidate links, follow submissions, and download evidence-linked reviews. The authenticated Worker journey passed from team creation to export both locally and on Cloudflare staging. The production readiness gates remain open. See the [hosted verification record](docs/VERIFICATION.md#hosted-hiring-team-release). Invitation links are shared by the issuer.

The five-session staging baseline preserved all 20 commits and five reviews. Candidate read and commit latency exceeded the provisional p95 targets. The 100-active-session capacity test remains open. See the [latency measurements](docs/VERIFICATION.md#staging-latency-baseline).

The subsequent phase profile measured the Clerk token exchange at 589 ms median from the runner, with a hosted Worker read p95 of 824 ms. Request timing and staging Smart Placement are prepared for the next measured release; the deployment and production latency gate remain open. See the [phase profile](docs/VERIFICATION.md#staging-request-phase-profile).

## Release checkpoint

The local Next.js and OpenNext builds passed. The local suite passed 16 domain, Convex and HTTP tests and four Chromium browser tests. Both authenticated pilot branches passed against the local Worker and Convex with isolated Clerk identities, verified across separate runs. The candidate and reviewer paths saved and reloaded committed data.

The pinned dependency audit, workflow lint, and public bundle check passed. The synthetic pilot is live on [Cloudflare staging](https://through-staging.zoe199878.workers.dev) with the isolated Convex deployment `quiet-ibis-582`. [Pull request #1](https://github.com/AIZEN-Hado/THROUGH/pull/1) is merged and the `release-checks` ruleset is active on `main`. Both hosted browser journeys passed. GitHub's staging environment restricts deployments to `main` and holds the Convex, Clerk, and Cloudflare credentials. Production also requires owner approval and the gates documented in [the deployment runbook](docs/DEPLOYMENT.md). The local Worker is available on port 3000 while the preview process is running.
