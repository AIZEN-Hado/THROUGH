# Instructions for contributors and coding agents

Claude and Codex should both read this file and the four-day plan first. Keep human owners responsible for merges and shared contract changes.

- Treat the architecture document as the integration contract. Update it in the same pull request as an agreed contract change.
- Use separate branches. The backend owner owns Convex schema, authorization, backend functions, routes, engine, scenario fixtures, and the frozen API contracts. The product owner owns candidate and reviewer screens, mock transport, browser runner, camera preflight, and browser tests.
- Implement the reference scenario before adding infrastructure or generalizing it. Add only dependencies needed for the four-day slice. Commit the lockfile once for both tracks.
- Keep all fixtures synthetic and original. Use placeholders in example environment files. Keep secrets, credentials, camera media, production logs, and real candidate data outside Git.
- Treat browser results as practice feedback. Persist predictions and decisions on the server before revealing consequences. Only the server evaluates authorization, accepted steps, and review references.
- Hiring rubric items use observable work. Camera preflight stays local and optional. Keep applications and metrics free of gaze, emotion, confidence-from-video, and automated misconduct scores.
- Treat Cloudflare Workers as the deployment runtime. Test the app with the OpenNext preview early. Follow [the deployment runbook](docs/DEPLOYMENT.md) and keep staging isolated from production.
- Keep Convex authoritative for turns and reviews. Keep vector retrieval out of scoring and scenario progression. Send only authored prompt text to ElevenLabs and check playback authorization before serving a private clip.
- Run the release checks before merging. Report what ran and what was exercised with fixtures.
