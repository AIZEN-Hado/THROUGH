# THROUGH

![THROUGH — Coming soon](assets/coming-soon.svg)

THROUGH is a work-sample interview platform. Candidates explain a technical decision, work through a simulated incident, and respond when new evidence changes the situation. Reviewers see the exact work behind each rubric rating.

The first release is a four-day, two-person build for an invited demo or research pilot with synthetic data. The demo includes a theory question, a browser-based coding exercise, an evidence-linked review, and an interviewer-led verification on a fresh example.

## Start here

1. Read the [product and demo scope](docs/PRODUCT.md).
2. Agree on the [technical contract](docs/ARCHITECTURE.md) before splitting work.
3. Build the [checkout incident and rubric](docs/ASSESSMENT.md).
4. Follow the [four-day plan](docs/PLAN.md) and [release checks](docs/VERIFICATION.md).
5. Set up [Cloudflare deployment and production readiness](docs/DEPLOYMENT.md). Review the [voice and semantic search plan](docs/VOICE-AND-SEARCH.md).
6. Give both coding agents [AGENTS.md](AGENTS.md) as their shared repository instructions.

Cloudflare Workers hosts the app. Convex owns backend state and functions. Clerk provides sign-in. ElevenLabs narrates opt-in prompts, with text available throughout. Convex vector search can support an expanded scenario library. Runpod remains available for optional asynchronous GPU work.

## Provenance

THROUGH is a new implementation. Create original source, scenario materials, UI, copy, and fixtures. Keep prior project files, assets, and data out of this repository. Record third-party dependencies and asset licenses before distribution. The repository owner chooses the license for THROUGH.

This handoff documents a design and implementation plan. It contains no application code.
