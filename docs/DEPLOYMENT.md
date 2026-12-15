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
