# THROUGH

THROUGH is an interview platform for any role. The pilot includes an engineering checkout incident and a customer support escalation. A candidate commits a decision, adapts when new evidence arrives, and submits a JavaScript change or a written customer reply. The assigned reviewer cites committed work against the template’s rubric and records a separate follow-up.

The release scope is a synthetic pilot. See the [requirements](docs/PRD.md), [architecture](docs/ARCHITECTURE.md), [threat model](docs/THREAT_MODEL.md), and [implementation status](PLAN.md).

## Run locally

Install Node.js 24.21.0 from `.node-version` and pnpm 11.27.0 from `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm hooks
pnpm dev --hostname 127.0.0.1
```

The entry page is at `http://localhost:3000`. The endpoint `/api/health` reports process liveness. Configure an isolated Clerk development application and Convex deployment to exercise signed-in flows.

1. Copy `.env.example` to `.env.local`. Set the Clerk development publishable key, secret key, issuer origin, app origin, and Convex client URL. Grant the environment file owner-only access.
2. In Clerk, create the JWT template named `convex` with a 60-second lifetime and 5-second skew. Set claims to `{"aud":"convex","email":"{{user.primary_email_address}}","email_verified":"{{user.email_verified}}"}`. Require verified email and use the issuer without a trailing slash.
3. For a local deployment, run `CONVEX_AGENT_MODE=anonymous pnpm exec convex dev --once` to initialize the deployment. Initial schema upload may wait for the issuer setting. Run `pnpm exec convex env set CLERK_JWT_ISSUER_DOMAIN <issuer>`, then keep `pnpm exec convex dev` running. A maintainer with deployment access can also use an isolated Convex cloud development instance.
4. Create the synthetic identities in Clerk. Provision one reviewer with `pnpm exec convex run reviewer:setRole '{"subject":"user_REPLACE_ME","enabled":true}'` against the same deployment.
5. Open `/teams` and sign in as the provisioned reviewer. Create a team, start an assessment from a template, and publish it. Issue an invitation and share the generated link. Open it in a separate browser profile and sign in with the invited address.
6. After submission, refresh the team's invitations, open the review, save a rating linked to a candidate turn, and download the saved review. Existing pilot assignments remain available at `/reviewer`.

For an authenticated Worker preview, put the same runtime configuration in the ignored `.dev.vars` file. Keep the public Clerk key in the build environment and use the exact preview origin. Restart Wrangler after changing runtime bindings.

```sh
pnpm worker:build
pnpm preview --port 3000
```

## Verify

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
pnpm build
pnpm worker:build
node scripts/check-public-assets.mjs
pnpm audit
semgrep scan --config p/owasp-top-ten --config p/javascript --metrics off --error
gitleaks git --redact=100 --no-banner
```

The default browser suite uses the normal UI with intercepted application responses, and it checks health and anonymous requests against the running server. The authenticated browser suite uses Clerk sessions, sends real HTTP requests, and persists data in the configured Convex deployment. Supply `THROUGH_TEST_BASE_URL`, the three test-account email variables shown below, and the isolated Clerk instance keys through your local environment or CI secrets.

```sh
export THROUGH_TEST_BASE_URL=http://localhost:3000
export THROUGH_REVIEWER_EMAIL=reviewer@example.test
export THROUGH_CANDIDATE_EMAIL=candidate@example.test
export THROUGH_OUTSIDER_EMAIL=outsider@example.test
node --env-file=.env.local node_modules/@playwright/test/cli.js test
```

On systems with Chromium installed separately, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its executable path. Use synthetic accounts and an isolated database for authenticated browser tests.

## Deploy

The [deployment runbook](docs/DEPLOYMENT.md) covers GitHub environment configuration, staging, production readiness, verification, monitoring and rollback. The release workflow deploys Convex before the Worker. It runs from `main` using the selected protected environment. The staging run uses synthetic data.
