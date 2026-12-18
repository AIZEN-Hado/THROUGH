# Cloudflare deployment and production path

## Deploy the four-day pilot

Run the Next.js application on Cloudflare Workers using the OpenNext Cloudflare adapter. The Worker passes a Clerk session token to Convex over HTTPS. Convex verifies the token and owns invitations, state transitions, and reviews. The core interview flow runs without GPU infrastructure.

1. On Day 1, pin compatible Next.js, OpenNext, Wrangler, Node.js, and package manager versions. Generate the adapter configuration, pin the compatibility date, and enable `nodejs_compat` per the adapter docs.
2. Add `preview` and `deploy` scripts using the OpenNext build and Wrangler workflow. Run the sign-in and one authenticated read in the Workers preview on Day 1. Run all major-path checks against that runtime before the hosted demo.
3. Use a staging Worker, isolated staging Convex deployment, and separate Clerk environment. Register the staging host and complete an invite redemption in the actual Worker runtime. Set the Convex deployment URL and Clerk publishable key for the target at build time where required. Keep the Clerk server key in a Worker secret and Convex deploy credentials in CI. Put only synthetic demo accounts and scenarios in staging.
4. Deploy backward-compatible Convex schema and function changes before deploying the Worker version that consumes them. Use a human-approved deployment from `main` or an authorized release workflow with a scoped Cloudflare deploy token. Record the Worker version and Convex deployment revision.
5. Verify the hosted flow from an invite through the saved evidence-linked review. Confirm refresh, timeout recovery, and access restrictions. Rehearse rolling back to a compatible Worker version in staging. Verify rollback against the deployed Convex schema and functions.

Deploy configuration and accounts are created during implementation. Keep separate secrets, hostnames, Convex deployments and Clerk environments, and logs for staging and production. Set the production hostname only when the owner selects a zone and has authorized the release.

- [Cloudflare Next.js deployment](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)
- [OpenNext Cloudflare setup and preview](https://opennext.js.org/cloudflare/get-started)
- [Cloudflare Worker rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

## Scale based on measured constraints

| Need                          | Default                                                                                                                                              | When to expand                                                                                                                                                                |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Concurrent interview sessions | Stateless Workers, indexed Convex reads, and one short Convex mutation per submitted action. Use bounded requests and pagination for reviewer lists. | Inspect Convex function latency, data scanned, optimistic-concurrency conflicts, and Worker errors. Fix unbounded reads or hot documents before increasing capacity.          |
| Burst processing              | Keep uploads, exports, and inference out of the candidate request path.                                                                              | Introduce Cloudflare Queues for asynchronous workloads. Assume duplicate delivery. Use job keys, bounded retries, and a dead-letter queue with alerting and a replay runbook. |
| Larger artifacts              | Store bounded text and metadata in Convex. Serve authored clips from a private R2 binding if narration is enabled.                                   | Add private R2 for large exports or explicitly approved media. Store access-checked references in Convex, use expiring links, and apply lifecycle deletion.                   |
| Live collaborative editing    | Keep the pilot on committed turns, a normal HTTP API, and an existing meeting tool.                                                                  | Evaluate Durable Objects and WebSockets if real-time shared state becomes a product requirement. Convex remains authoritative for committed assessment history.               |

- [Convex deployment environments](https://docs.convex.dev/production/multiple-deployments)
- [Convex backup and restore](https://docs.convex.dev/database/backup-restore)
- [Cloudflare Queues delivery guarantees](https://developers.cloudflare.com/queues/reference/delivery-guarantees/)
- [Cloudflare Queues dead-letter queues](https://developers.cloudflare.com/queues/configuration/dead-letter-queues/)

## Before real hiring traffic

- **Tenant isolation.** Add organizations and explicit memberships. Scope invitations, sessions, reviewers, job results, and artifacts to the organization. Verify cross-organization denial on every read and write, including exports and background jobs.
- **Capacity evidence.** Establish the expected peak and test at twice that peak. As an initial staging baseline, test 100 active sessions with staggered reads and writes plus a burst of simultaneous actions. Provisional targets are p95 under 500 ms for session reads and under 800 ms for commits from the target geography, fewer than 1% unexpected HTTP errors, and zero lost or duplicated committed actions. Record the test region, request mix, Convex deployment class, and actual results.
- **Operations.** Create dashboards and alerts for latency, unexpected error rate, database saturation, and stale jobs. Carry request IDs across services. Exclude answers, invite tokens, credentials, and camera data from logs. Test restoration from an approved database backup and agree on recovery and data-loss objectives. Document incident ownership and the rollback procedure.
- **Privacy and assessment.** Decide retention, access, deletion and export policies, and accommodations before collecting applicant data. Keep reviewer decisions tied to evidence. Validate the assessment under the actual hiring workflow before using it for selection.

These are release gates for production hiring. The four-day milestone is a hosted synthetic pilot.

## Runpod for optional inference

The first workload to evaluate is an offline benchmark on synthetic incident variants. Use a queue-based Runpod Serverless endpoint for bursty, asynchronous jobs. Add post-session transcription or draft reviewer summaries only when the workflow justifies the cost and the data policy permits the transfer. Keep deterministic session logic and scoring authority in the application. Camera preflight stays local.

When a workload is approved, write a durable job and outbox record in the same Convex mutation. A dispatcher publishes the outbox to Cloudflare Queues. The consumer claims the job using a lease and stable key, calls Runpod asynchronously, and persists the returned provider job ID. Reconcile through the authenticated status API with bounded polling and save validated results promptly. If a submission times out after it may have reached the provider, persist an uncertain state and reconcile or escalate before resubmitting. Queue retries and result writes must be idempotent. Surface failure explicitly while interviews and manual review continue.

Start with zero minimum workers for offline jobs and a worker cap and timeout matched to the measured workload. Store provider credentials in Worker secrets. Send only approved inputs, use short-lived access where needed, and keep Runpod away from database credentials and tenant-wide storage access. Benchmark quality, latency, and cost on representative synthetic fixtures before committing to an endpoint.

- [Runpod asynchronous requests, status, and result retention](https://docs.runpod.io/serverless/endpoints/send-requests)

## GitHub environments and release commands

1. In GitHub, create protected environments named `staging` and `production`. Restrict deployments to `main` and require owner approval for the production environment. In branch protection or a ruleset, require `CI / release-checks` before merging to `main`.
2. Set environment variables `APP_ORIGIN`, `CONVEX_URL`, `CLERK_JWT_ISSUER_DOMAIN`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, and `CLOUDFLARE_ACCOUNT_ID`. Use the exact HTTPS origin with no trailing slash. Use separate Convex projects and Clerk instances. Configure the `convex` JWT template as specified in the README.
3. Set environment secrets `CONVEX_DEPLOY_KEY`, `CLERK_SECRET_KEY`, and `CLOUDFLARE_API_TOKEN`. Generate a Convex deployment key for that target. Scope the Cloudflare token to the target account and Workers Scripts edit permission. Configure DNS separately if required.
4. Run **Deploy THROUGH** in GitHub Actions from `main`, with `staging` selected. Save the commit, Convex upload result and Worker version. Provision the synthetic reviewer through `reviewer:setRole`. Seed synthetic identities through the Clerk Backend API. Use reserved addresses that do not use Clerk's predictable test verification codes on a reachable shared host. Sign synthetic users in with one-time Clerk tickets.
5. Run the authenticated Playwright suite from the README with the staging origin. Rehearse a compatible Worker rollback. Check probe, error and latency metrics before asking the owner to authorize a production release.
6. After all production gates are satisfied, bind the selected hostname to `through-production` in the Cloudflare dashboard. Set production Clerk live credentials and verify the allowed host. Run the same workflow with `production` and approve the protected environment. Exercise the liveness check and a designated synthetic release smoke test.

## Monitoring and rollback

Configure an HTTPS uptime probe for `/api/health`. It reports process liveness. Pair this with a signed-in synthetic journey so a failing Clerk or Convex integration also alerts. In Cloudflare Workers observability, alert on sustained 5xx rates and abnormal latency. Review Convex error counts, mutation conflicts, bandwidth and data usage. Route notifications to the owner-approved operations channel. Invocation logging is disabled to avoid collecting unnecessary request details. Error logs use an event code and generated request ID.

Successful authenticated API responses include a `Server-Timing` header with `clerk_auth`, `clerk_token`, and `convex` elapsed durations in milliseconds. Record these durations together with total client latency. Staging enables [Cloudflare Smart Placement](https://developers.cloudflare.com/workers/configuration/placement/) to evaluate proximity to Clerk and Convex. Allow its traffic analysis period to complete before measuring the experiment, record placement status and the observed edge, and compare against the provisional capacity targets. Production placement remains at its default until the staging result informs a separate production decision.

For rollback, identify the preceding healthy Worker version in Cloudflare. Run `pnpm exec wrangler rollback <version-id>` for staging or add `--env production` for production. After rollback, check health and run the signed-in journey. If the preceding Worker cannot operate against the deployed Convex functions, restore the earlier compatible functions in a reviewed deployment. Treat data restoration as a separate, owner-approved recovery action.

When rolling back from the hiring-team release to the original checkout Worker, keep the newer Convex schema in place. Calls from the checkout Worker continue to serve legacy checkout attempts. Convex returns an unavailable response for newer attempts and invitations, preserving them for the next compatible Worker. Verify a signed-in checkout journey after rollback and verify the held attempts after restoring a template-aware Worker.
