# Prompt narration and semantic search

## ElevenLabs for authored narration

Offer optional audio playback for the theory prompt and incident briefing. The written prompt remains the canonical content. The candidate can start, stop, or replay audio, and can complete the interview if the audio is unavailable.

- Generate audio ahead of time from original prompt text with a licensed stock voice and a plan that permits the intended commercial use. Use a maintainer-only generation step. Keep the API key outside the browser and outside committed files. The authoring request contains only synthetic scenario text and selected voice settings.
- Key each clip by the immutable scenario version, prompt ID, locale, model, voice, and hash of the script. Regenerate when any of those inputs change. Both the spoken and written prompt must come from the same versioned source.
- Put generated clips in private Cloudflare R2. The browser requests playback from the Worker. Before streaming the object, check the authenticated candidate, session, and whether the prompt has been released through a Convex query. Keep clips and request URLs out of shared caches. A missing clip offers immediate text fallback.
- The pilot handles no candidate microphone audio, transcripts, identity biometrics, or voice cloning through ElevenLabs. Use an existing meeting tool for the human verification conversation.
- A realtime voice agent would be a separate opt-in initiative. Evaluate accessibility, interruption and failure recovery, consent, provider retention, cost, and whether it improves the interview. Preserve the server's authority over prompt choice and turn progression.

[ElevenLabs text-to-speech and commercial-use information](https://elevenlabs.io/docs/overview/capabilities/text-to-speech) · [Cloudflare R2 Workers integration](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/)

## Convex vector search when the scenario library grows

Use ordinary indexed queries for identities, tenant scope, invitations, exact rubric IDs, scenario release, and ordered events. These operations need factual matches and durable transactions. Vector search answers similarity questions, such as finding scenarios with related competencies when an author writes a new exercise in natural language.

Start with versioned scenario IDs, tags, and competency filters. One authored scenario does not justify an embedding pipeline. When the library has enough content to compare retrieval quality, use Convex's built-in vector index first. Keep embeddings as derived data. Store the embedding model and version, source revision, locale, and authorized corpus ID with each indexed entry. Validate dimensions and use a backfill for model changes.

The first search feature is author-facing. An authenticated Convex action resolves the caller's allowed corpus in an internal query, computes the query embedding, searches with an index-compatible corpus filter, and rechecks permissions and source status before returning documents. The caller cannot supply an arbitrary corpus scope. Keep embeddings, retrieval logs, and search results free of candidate resumes, answers, and recordings during the pilot. A candidate-facing search feature, if ever added, must use only released public or session-authorized material.

Compare tag or keyword search with vector retrieval on labeled author queries. Measure recall in the top five, latency, operating cost, and zero unauthorized results before enabling it. Keep hiring evidence linked to exact event IDs. Vector similarity never issues a grade, determines misconduct, or chooses what a session reveals. Consider a dedicated vector service only if the measured corpus, throughput, or retrieval requirements exceed the Convex integration.

[Convex vector search and action API](https://docs.convex.dev/search/vector-search)
