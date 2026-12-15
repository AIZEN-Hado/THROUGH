# Product scope

## Audience and outcome

Start with backend engineering interviews for a single hiring team. The candidate completes a 25–35 minute exercise with a short follow-up scheduled separately. The reviewer gets a trace showing what evidence the candidate had at each decision and how the candidate responded when the situation changed.

## Demo flow

1. A reviewer signs in and issues an expiring invitation for the checkout incident. They share the link manually.
2. The candidate signs in using the invited email, checks the rules, and can preview their local camera setup. A keyboard-only, camera-free session is supported.
3. The theory round asks the candidate to explain retries and predict the effect of a retry after an ambiguous timeout. Optional ElevenLabs playback reads the authored prompt. The same text is always available.
4. In the incident workspace, the candidate reads traces and metrics, commits an action and prediction, and receives the simulated consequence.
5. The candidate modifies a small JavaScript function and runs public examples in the browser. Their final submission records the code, their expected result, and cited evidence.
6. The reviewer opens a timeline, rates rubric items with evidence references, and selects a prepared verification prompt. The interviewer runs the follow-up in person or over an existing meeting tool and records a short outcome.
7. The pilot shows completed reviews and insufficient evidence explicitly. A hiring decision remains with the reviewer.

## Product boundaries

The first build targets synthetic pilot sessions. It ships one original scenario, both rounds, two consequence paths, a shared verification task, and a reviewer workflow. Built-in video calls, media storage, production identity proofing, OS lockdown, AI scoring, and execution of candidate code on the server are future work.

The first release demonstrates whether the workflow is usable. Claims about hiring validity or cheating resistance require the study in [verification](VERIFICATION.md).
