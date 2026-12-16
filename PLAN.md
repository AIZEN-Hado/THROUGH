# THROUGH implementation plan

The first release is the synthetic four-day pilot in [docs/PLAN.md](docs/PLAN.md). The [architecture](docs/ARCHITECTURE.md) is the shared contract. Use stacked backend and product branches, with one lockfile. Keep merges with the repository owner.

| Order | Status                      | Deliverable and verification                                                                                                              |
| ----- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Complete                    | Inventory, setup report, PRD, threat model, architecture and ADRs.                                                                        |
| 2     | Complete                    | Pin stack. Build shared DTOs, original fixture, pure state machine, and domain tests.                                                     |
| 3     | Complete locally            | Implement Convex schema, authorization, invites, actions and reviews. Exercise negative, replay and concurrent cases.                     |
| 4     | Complete locally            | Implement authenticated routes, request limits, security headers, and OpenNext health. Verify transport boundaries and Worker preview.    |
| 5     | Complete locally            | Implement candidate and reviewer UI, keyboard and retry behavior, and Playwright journeys.                                                |
| 6     | Complete locally            | Add CI, reporting, security and deployment runbooks. Review correctness and security at each milestone.                                   |
| 7     | Backend deployed to staging | Run all local release checks. Deploy and verify isolated staging when credentials permit. Record production approval and readiness gates. |

The documented design is the starting point. The owner delegated implementation decisions and requested autonomous execution. The prepared coding example fallback and text-only prompts are the launch baseline.

## Release checkpoint

The local Next.js and OpenNext builds passed. The local suite passed 16 domain, Convex and HTTP tests and four Chromium browser tests. Both authenticated pilot branches passed against the local Worker and Convex with isolated Clerk identities, verified across separate runs. The candidate and reviewer paths saved and reloaded committed data.

The pinned dependency audit, workflow lint, and public bundle check passed. The isolated Convex staging backend is deployed at `quiet-ibis-582.convex.cloud`. The product is published for the owner merge in [pull request #1](https://github.com/AIZEN-Hado/THROUGH/pull/1). GitHub's staging environment restricts deployments to `main` and holds the staging Convex and Clerk credentials. The Worker and hosted browser verification follow the owner merge. Production also requires owner approval and the gates documented in [the deployment runbook](docs/DEPLOYMENT.md). The local Worker is available on port 3000 while the preview process is running.
