# THROUGH implementation plan

The first release is the synthetic four-day pilot in [docs/PLAN.md](docs/PLAN.md). The [architecture](docs/ARCHITECTURE.md) is the shared contract. Use stacked backend and product branches, with one lockfile. Keep merges with the repository owner.

| Order | Status      | Deliverable and verification                                                                                                              |
| ----- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Complete    | Inventory, setup report, PRD, threat model, architecture and ADRs.                                                                        |
| 2     | In progress | Pin stack. Build shared DTOs, original fixture, pure state machine, and domain tests.                                                     |
| 3     | In progress | Implement Convex schema, authorization, invites, actions and reviews. Exercise negative, replay and concurrent cases.                     |
| 4     | In progress | Implement authenticated routes, request limits, security headers, and OpenNext health. Verify transport boundaries and Worker preview.    |
| 5     | Pending     | Implement candidate and reviewer UI, keyboard and retry behavior, and Playwright journeys.                                                |
| 6     | Pending     | Add CI, reporting, security and deployment runbooks. Review correctness and security at each milestone.                                   |
| 7     | Pending     | Run all local release checks. Deploy and verify isolated staging when credentials permit. Record production approval and readiness gates. |

The documented design is the starting point. The owner delegated implementation decisions and requested autonomous execution. The prepared coding example fallback and text-only prompts are the launch baseline.
