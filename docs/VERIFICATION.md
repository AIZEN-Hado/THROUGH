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
