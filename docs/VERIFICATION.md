# Verification and pilot runbook

## Required demo checks

- Follow the [Cloudflare deployment runbook](DEPLOYMENT.md). Run the browser flow against both the OpenNext preview and the hosted staging Worker with the configured staging Clerk redirects and isolated Convex deployment.
- Run a clean install from the lockfile, lint, typecheck, unit and integration tests, a production build, and the Playwright demo test. Add exact commands and setup prerequisites to the README when the scaffold lands.
- Start the application with synthetic seed data, one reviewer and two candidate accounts. Reviewer creates an invite. The invited candidate completes theory, triage, consequence, and coding, then refreshes after a submission.
- Test each mitigation path and its shared coding checkpoint. Confirm future prompts and reviewer material are absent from candidate responses and client bundles.
- Verify expired invitations, wrong-email redemption, repeated redemption, stale revisions, duplicate submissions, altered duplicate payloads, and two in-flight actions at the same revision. Check that the wrong candidate and a different reviewer cannot read or mutate the session. Verify a reviewer cannot cite evidence from another session.
- Complete the whole candidate path keyboard-only with camera permission denied. Validate tab order, focus after transitions, artifact labels, error announcements, and text equivalents for charts.
- If browser code preview ships, verify network denial, storage isolation, restricted iframe messaging, bounded output, and termination of a non-ending example. Review browser output only as self-reported practice feedback.
- Exercise prompt audio with autoplay off, with missing audio, and while requesting an unreleased clip or a clip from another session. Verify the interview completes with text and without an ElevenLabs credential. Inspect the authoring payload to confirm it contains only authored prompts.
- Review one session, cite evidence against the rubric, and record a live or rehearsed follow-up. Reload and verify saved ratings and evidence links.
- Verify test links, demo secrets, candidate responses, and camera media are absent from logs and source control. Use synthetic data during hosted demos.

## Release and reset

Use the same schema and fixture versions locally and on the demo deployment. Record the commit, Worker version, Convex deployment revision, target, verification date, and known limitations. Seed the demo before rehearsal. Revoke unused invites and reset only the explicitly designated demo data between events. Make the repository owner responsible for the retention window and destruction approval before enrolling real participants.

## Research after the four-day build

Use consenting participants and independently anchored skill estimates. Randomize between unassisted, authorized test assistance via desktop and phone, and an agent given the same public evidence. Compare static questions, the branching simulator, and the simulator plus verification. Use held-out forms, counterbalance task order where applicable, blind raters to assistance conditions, and predefine the advancement threshold and study size.

Report advancement-rate lift due to assistance, misses among independently qualified participants, reviewer agreement, branch difficulty, completion and accommodation outcomes, and reviewer time. Report uncertainty. If the live step adds time without meaningful improvement, revise it. If a fully informed agent performs near the top, limit claims to the conditions supported by the evidence.

For real hiring, first establish job relevance and accessibility with the hiring team and review applicable rules for candidate notices, retention, review, and accommodations.

- [Selection validity meta-analysis](https://pubmed.ncbi.nlm.nih.gov/34968080/)
- [Controlled study of AI assistance in recorded interviews](https://onlinelibrary.wiley.com/doi/10.1111/ijsa.12491)
- [Structured interview guidance](https://www.opm.gov/policy-data-oversight/assessment-and-selection/other-assessment-methods/structured-interviews/)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Local Worker measurements

On December 16, 2026, a synthetic browser rehearsal used the OpenNext preview, the isolated Clerk development instance, and a local Convex deployment. Wrangler reported the following successful request times.

| Operation               | Samples |      p95 |
| ----------------------- | ------: | -------: |
| Candidate session read  |       4 |   634 ms |
| Candidate action commit |       8 |   913 ms |
| Reviewer save           |       2 | 7,007 ms |

These samples include the Clerk network round trip. The review saves took 504 ms and 7,007 ms. The rehearsal contained no production load and is too small to establish capacity. The observed read and commit times exceeded the provisional production targets on this run. Measure authenticated traffic again in isolated staging before applying the [production readiness gates](DEPLOYMENT.md#before-real-hiring-traffic).

## Hosted staging release

On December 16, 2026, [staging](https://through-staging.zoe199878.workers.dev) ran merged commit `235c7acb019e8423a8ebc86daba82cab7322c52f`. Both authenticated Chromium journeys completed against the Cloudflare Worker and isolated hosted Convex deployment `quiet-ibis-582`. Each covered invitation creation, wrong-account denial, keyboard candidate completion, submission refresh, and reviewer save and reload.

- Liveness returned HTTP 200 with HSTS, nonce CSP and private cache headers. HTTP redirected to HTTPS with 308.
- Anonymous reviewer access returned 401. A foreign-origin write returned 403 and an oversized write returned 413.
- Worker observability logs were enabled with invocation logs disabled.
- The original staging deployment and the identical second version used the same merged revision. Wrangler successfully rolled staging back from `bc2cbea9-b1e7-4537-8e24-402d3578c437` to `bcb060b3-dfb1-435c-a463-a7279e1d11bb`. [Original deploy](https://github.com/AIZEN-Hado/THROUGH/actions/runs/49772538534) · [Rehearsal deploy](https://github.com/AIZEN-Hado/THROUGH/actions/runs/49774478447)
- After rollback, the health probe and all 14 invitation-page assets returned 200. An authenticated reviewer could list sessions and reload a saved four-turn review. Chromium interrupted the full post-rollback browser reruns during invitation loading or sign-in navigation.

## Local multi-role template verification

The checkout and customer support increment passed the frozen-lockfile install, formatting, lint, type checking, and all 18 domain, Convex, and HTTP tests. The Convex suite exercised both support branches, rejected evidence before release and an invalid submission format, replayed a committed decision, and reloaded an evidence-linked review.

All five default browser checks passed with system Chrome. They exercised the checkout keyboard journey, lost-response retry, camera track cleanup, HTTP request guards, and the support invitation through review. The OpenNext production build and local Worker health probe passed. The public bundle scan checked 27 scripts for private fixture material. Dependency audit, Semgrep, workflow lint, and the Git history secret scan passed.

On December 17, 2026, all three authenticated journeys passed against the local OpenNext Worker, isolated local Convex, and synthetic Clerk identities. The run covered checkout rollback, checkout retry pause, and support billing escalation. Each journey denied a wrong-account attempt, reloaded the candidate submission, and saved and reloaded an evidence-linked review. An earlier support attempt encountered a Clerk session-refresh redirect loop before the reviewer workspace loaded. The complete rerun passed. Hosted staging verification is pending for this increment.

## Local hiring-team workflow verification

The authenticated browser test used the local OpenNext Worker, local Convex, and three synthetic Clerk identities. It created a team, edited and previewed a support assessment, published it, denied workspace access to an outsider, and issued a candidate link. The candidate submitted and reloaded their work. The owner saved an evidence-linked rating and downloaded a JSON export containing the saved rating and assessment name.

The 19 domain, Convex, and HTTP tests include a two-team isolation case. It covers verified reviewer enrollment, membership revocation, cross-team template and review requests, invalidation of a replaced link, and preservation of the version on an older invitation. The five default browser checks, format, lint, type checking, OpenNext build, 31-script public bundle scan, and source scan passed. See the [hosted hiring-team release](#hosted-hiring-team-release) for staging verification.

The three existing authenticated checkout and support journeys passed against the updated Worker. The checkout pause journey passed on a separate rerun after the harness was updated to wait for Clerk's same-URL redirects. Dependency audit, workflow lint, and the Git history secret scan also passed.

The Convex suite also exercises requests from the original checkout Worker. It verifies that legacy checkout attempts stay available and that a checkout-only caller cannot redeem a newer invitation, open its review, or commit a turn to a newer attempt.

## Hosted hiring-team release

On December 17, 2026, the protected staging workflow deployed main commit `4efc33b739c3ea5d962bedfd234cc57f53063fe7` to Convex `quiet-ibis-582` and Cloudflare Worker version `d302ff6b-3b85-4f44-a2d5-880942e9262e`. The hosted health probe passed. The authenticated Chromium journey passed from team creation and assessment publishing through candidate submission, evidence-linked review, and JSON export. It also denied an outside account access to the workspace. The first run timed out while loading the newly created team. The rerun used a longer browser assertion window. [Staging deployment](https://github.com/AIZEN-Hado/THROUGH/actions/runs/50093739466)

A second team with a different synthetic owner completed the same hosted journey. The second account's original reviewer access was restored after the check. The hosted API returned HTTP 401 for anonymous workspace access and HTTP 403 for a cross-origin write. The health response included the private cache and nonce CSP headers.

The rollback rehearsal switched staging to the previous checkout Worker, `bcb060b3-dfb1-435c-a463-a7279e1d11bb`, while keeping the new Convex deployment. Health and a signed-in checkout review returned HTTP 200. The checkout Worker returned HTTP 404 for the team review. Restoring `d302ff6b-3b85-4f44-a2d5-880942e9262e` returned both health and the team review to HTTP 200. The saved review matched its pre-rollback value, and the restored Worker serves 100% of staging traffic.

## Staging latency baseline

On December 17, 2026, a bounded run against the hosted Worker and isolated Convex deployment `quiet-ibis-582` used one synthetic reviewer and one synthetic candidate across five support assessments. The staging health probe from the same runner reached Cloudflare edge `MRS`. The run issued and redeemed five invitations, submitted 20 turns in groups of up to three simultaneous requests, and saved and reloaded five evidence-linked reviews. Measurements are elapsed client request times including the response body. Percentiles use the nearest rank.

| Operation                        | Samples |     p50 |     p95 | Provisional p95 target |
| -------------------------------- | ------: | ------: | ------: | ---------------------: |
| Worker candidate session read    |      40 | 1033 ms | 2148 ms |                 500 ms |
| Worker candidate action commit   |      20 |  697 ms | 2054 ms |                 800 ms |
| Worker reviewer detail read      |      10 | 1025 ms | 6764 ms |                        |
| Worker review save               |       5 | 1429 ms | 1845 ms |                        |
| Direct authenticated Convex read |      25 |  401 ms |  530 ms |                        |

The run recorded zero unexpected HTTP results across 89 Worker requests and 25 direct Convex requests. Replaying the final action returned its existing receipt, a stale action returned HTTP 409, and all five reviewer timelines matched the four distinct receipts committed for their session. The five sessions shared one candidate's write budget. This baseline leaves the 100-active-session test and the target-geography test open. The Worker read and commit times exceeded both provisional targets. The direct reads used a previously minted Convex JWT, while Worker requests included per-request Clerk authentication, token exchange, and the Worker-to-Convex request. Measure those phases separately before attributing the difference to one service.

## Staging request phase profile

On December 18, 2026, a synthetic candidate authenticated in Chromium and read a completed staging assessment 12 times. The same runner separately executed the installed Clerk SDK authentication and token exchange and the authenticated Convex SDK query with fresh clients. The first setup attempt failed to obtain a Clerk testing token. A successful provider probe preceded the completed rerun.

| Operation                    | Samples |    p50 |     p95 |
| ---------------------------- | ------: | -----: | ------: |
| Clerk session authentication |      12 |   3 ms | 1021 ms |
| Clerk Convex JWT exchange    |      12 | 589 ms |  664 ms |
| Authenticated Convex query   |      12 | 410 ms | 1227 ms |
| Hosted Worker candidate read |      12 | 614 ms |  824 ms |

The separate SDK calls measure the runner's network path. The hosted Worker read measures the deployed network path, so the SDK phases cannot be added to attribute the Worker's delay. The token exchange is a material cost in the runner measurements. Worker read latency remained above the 500 ms provisional target. The next staging release adds phase timings to successful authenticated API responses and enables a Smart Placement experiment to measure the Worker-to-provider path. The 100-active-session gate remains open.
