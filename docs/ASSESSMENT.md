# Checkout incident and scoring

## Materials to author

Create synthetic fixtures for a checkout service and payment gateway with an ambiguous authorization timeout. Use fictional identifiers and a mock provider. Store the authored fixture on the server and release only the named artifacts for each phase. Give candidates a preflight practice example unrelated to the hiring task.

| Step         | Candidate sees                                                                                                                                              | Candidate submits                                                                                                                                  |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Theory       | A caller times out after sending an authorization request.                                                                                                  | When retrying can be safe, one failure mode, and one way to check it.                                                                              |
| Triage       | A deploy timeline, p95 latency, timeout rate, duplicate rate, and selected traces.                                                                          | Roll back the gateway adapter or pause automatic retries. Cite evidence, predict an observable effect, and name a condition for changing course.   |
| Consequence  | Rollback improves latency but duplicates persist on timeout retries. Pausing retries reduces new duplicate attempts but leaves unresolved checkout records. | Revised hypothesis and the next check. Both paths converge on a trace where the first provider call committed but the client timed out.            |
| Coding       | A starter JavaScript function and documented provider interface.                                                                                            | A change that preserves each logical operation's idempotency key across retry attempts, plus a predicted result and explanation tied to the trace. |
| Verification | A fresh example in which a caller creates different keys for the same logical checkout.                                                                     | Explain why retry-level key reuse cannot fix the upstream duplication and show where to preserve a stable logical-operation identifier.            |

Public examples demonstrate a normal result and retries using a stable key. Supply a reviewer-only trace showing two distinct logical checkouts to catch candidates who hard-code or globally reuse a single key. The provider interface states that a repeated key and identical request represent the same operation. Score reasoning within that contract. Both mitigation choices can earn full credit when supported by the available evidence.

## Rubric

For each criterion use 0 for demonstrated misunderstanding, 1 for partial evidence, 2 for the target behavior, or `insufficient evidence` when the exercise did not provide a fair opportunity to observe the skill. Require an event reference for each numeric rating. No automatic composite ranking during the pilot.

| Criterion      | 0                                                               | 1                                                                       | 2                                                                                   |
| -------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Theory         | Treats timeout as proof the provider did nothing.               | Recognizes ambiguity, gives a vague mitigation.                         | Explains ambiguous outcome, stable keys, and a concrete verification.               |
| Diagnosis      | Ignores available signals or asserts an unsupported cause.      | Cites evidence without a testable prediction.                           | Cites relevant artifacts and predicts an observable result.                         |
| Adaptation     | Repeats the original explanation after contradictory evidence.  | Revises the explanation but leaves the next check unclear.              | Uses the new evidence, revises the hypothesis, and proposes a discriminating check. |
| Implementation | Retries with changing keys or conflates independent operations. | Preserves a key in the normal path but misses a documented retry case.  | Preserves one key per logical operation and explains what the example covers.       |
| Verification   | Repeats the original solution despite the changed premise.      | Identifies the upstream issue without locating a plausible fix or test. | Locates the changed assumption and proposes a check or fix tied to the fresh trace. |

Boundary conditions and accommodations are stated before the interview. Candidate time, eye contact, facial movement, camera state, accent, and browser telemetry contribute zero rubric points. The review records the work and the evidence available when it was performed.
