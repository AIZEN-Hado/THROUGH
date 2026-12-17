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

Teams can grant reviewer access, publish immutable assessment versions, issue and replace candidate links, follow submissions, and download evidence-linked reviews. The local authenticated Worker journey passed from team creation to export. Hosted verification and the production readiness gates remain open. Invitation links are shared by the issuer.

## Release checkpoint

The local Next.js and OpenNext builds passed. The local suite passed 16 domain, Convex and HTTP tests and four Chromium browser tests. Both authenticated pilot branches passed against the local Worker and Convex with isolated Clerk identities, verified across separate runs. The candidate and reviewer paths saved and reloaded committed data.

The pinned dependency audit, workflow lint, and public bundle check passed. The synthetic pilot is live on [Cloudflare staging](https://through-staging.zoe199878.workers.dev) with the isolated Convex deployment `quiet-ibis-582`. [Pull request #1](https://github.com/AIZEN-Hado/THROUGH/pull/1) is merged and the `release-checks` ruleset is active on `main`. Both hosted browser journeys passed. GitHub's staging environment restricts deployments to `main` and holds the Convex, Clerk, and Cloudflare credentials. Production also requires owner approval and the gates documented in [the deployment runbook](docs/DEPLOYMENT.md). The local Worker is available on port 3000 while the preview process is running.
