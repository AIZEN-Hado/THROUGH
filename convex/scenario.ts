import type {
  ActionKind,
  Artifact,
  Phase,
  RubricItem,
} from "../shared/contract";

export const scenarioVersion = "checkout-2026-01";
type Choice = "rollback" | "pause";

const fixtures = {
  briefing: {
    id: "briefing",
    label: "Incident briefing",
    content:
      "Fernline Checkout uses a simulated payment provider, Alder. At 09:05 UTC the adapter changed its deadline from 1.4 s to 0.8 s. Operators can roll back the adapter or pause automatic retries. Include a condition that would change your decision.",
  },
  metrics: {
    id: "metrics",
    label: "Metrics · 5 minute windows",
    content:
      "Window       p95        Timeouts     Duplicate attempts\n08:55 UTC    460 ms     0.2%         0.02%\n09:10 UTC    790 ms     4.8%         0.46%\n09:15 UTC    785 ms     4.6%         0.51%",
  },
  trace: {
    id: "trace",
    label: "Trace · checkout F-124",
    content:
      "09:11:07.020 authorize attempt 1, deadline 800 ms\n09:11:07.820 client deadline exceeded\n09:11:07.929 authorize attempt 2, new request key\n09:11:08.270 attempt 2 returned approved",
  },
  rollback: {
    id: "rollback",
    label: "Change report · adapter rollback",
    content:
      "After rollback, p95 is 490 ms and timeouts are 0.7%. Duplicate attempts still appear after remaining timeouts. Compare retry behavior on the timed-out requests.",
  },
  pause: {
    id: "pause",
    label: "Change report · retries paused",
    content:
      "New duplicate attempts dropped to 0.04%. Twelve checkouts remain unresolved after client timeouts. Determine whether the provider already acted on an unresolved checkout.",
  },
  ledger: {
    id: "ledger",
    label: "Provider ledger · checkout F-124",
    content:
      "09:11:07.734 Alder committed authorization P-77 for key K-810. Its response arrived at 09:11:07.891, after the client deadline. Alder committed authorization P-78 for key K-811 on the retry.",
  },
  interface: {
    id: "interface",
    label: "Provider interface",
    content:
      "provider.authorize({ checkoutId, amount, key }) resolves to an authorization or throws. A TimeoutError has name 'TimeoutError'. The provider treats the same key and identical request as the same operation. Each checkout is a logical operation with a unique, stable checkout.id. Retry once on TimeoutError. Propagate all other errors.",
  },
  starter: {
    id: "starter",
    label: "JavaScript starter",
    content:
      "async function authorizeCheckout(checkout, provider) {\n  function attempt() {\n    return provider.authorize({\n      checkoutId: checkout.id,\n      amount: checkout.amount,\n      key: crypto.randomUUID(),\n    });\n  }\n  try {\n    return await attempt();\n  } catch (error) {\n    if (error.name !== 'TimeoutError') throw error;\n    return attempt();\n  }\n}",
  },
  examples: {
    id: "examples",
    label: "Prepared example traces",
    content:
      "Normal: checkout F-201 → attempt using key for F-201 → approved A-26.\nTimeout then success: checkout F-202 → key for F-202 → timeout → same key for F-202 → original approval A-27.\nNon-timeout: checkout F-203 → provider rejects the amount → error propagates with no retry.",
  },
} satisfies Record<string, Artifact>;

const rounds: Record<Phase, { prompt: string; action: ActionKind | null }> = {
  theory: {
    prompt:
      "A checkout caller times out after sending an authorization request. Explain when a retry is safe, one failure mode, and how you would check whether the provider acted.",
    action: "answer",
  },
  triage: {
    prompt:
      "Choose an immediate mitigation. Cite evidence, predict an observable effect, and include the condition that would change your decision.",
    action: "decide",
  },
  consequence: {
    prompt:
      "Use the released change report and provider ledger to revise your diagnosis. Describe the next check that would distinguish your explanation.",
    action: "revise",
  },
  coding: {
    prompt:
      "Modify the starter to preserve one idempotency key for each logical checkout across attempts. Explain the expected result and cite the trace that motivated your change.",
    action: "submit",
  },
  submitted: {
    prompt:
      "Your work has been submitted. The reviewer can now inspect your decisions and arrange the follow-up.",
    action: null,
  },
};

export const nextPhase: Record<ActionKind, Phase> = {
  answer: "triage",
  decide: "consequence",
  revise: "coding",
  submit: "submitted",
};

export function round(phase: Phase, branch?: Choice) {
  const artifacts: Artifact[] = [];
  if (phase !== "theory")
    artifacts.push(fixtures.briefing, fixtures.metrics, fixtures.trace);
  if (branch && phase !== "theory" && phase !== "triage") {
    artifacts.push(fixtures[branch], fixtures.ledger);
  }
  if (phase === "coding" || phase === "submitted") {
    artifacts.push(fixtures.interface, fixtures.starter, fixtures.examples);
  }
  return { ...rounds[phase], artifacts };
}

export const rubric: RubricItem[] = [
  {
    id: "theory",
    label: "Theory",
    anchors: [
      "Assumes timeout means no effect.",
      "Recognizes ambiguity with a vague mitigation.",
      "Explains ambiguity, stable keys, and a concrete verification.",
    ],
  },
  {
    id: "diagnosis",
    label: "Diagnosis",
    anchors: [
      "Ignores signals or asserts an unsupported cause.",
      "Cites evidence without a testable prediction.",
      "Cites relevant evidence and predicts an observable result.",
    ],
  },
  {
    id: "adaptation",
    label: "Adaptation",
    anchors: [
      "Repeats the explanation despite new evidence.",
      "Revises the explanation without a clear next check.",
      "Uses new evidence and proposes a discriminating check.",
    ],
  },
  {
    id: "implementation",
    label: "Implementation",
    anchors: [
      "Changes keys on retries or conflates checkouts.",
      "Preserves a key but misses a documented case.",
      "Preserves one key per checkout and explains example coverage.",
    ],
  },
  {
    id: "verification",
    label: "Verification",
    anchors: [
      "Repeats the earlier solution.",
      "Identifies the upstream issue without a plausible fix or check.",
      "Locates the changed assumption and proposes a grounded fix or check.",
    ],
  },
];

export const verificationPrompt =
  "Two callers use different keys for the same logical checkout. Explain where the stable operation identifier should be created and how you would verify that callers reuse it.";
export const reviewerExample: Artifact = {
  id: "reviewer-only-two-checkouts",
  label: "Reviewer example · distinct logical checkouts",
  content:
    "F-301 uses its own key and receives A-42. F-302 uses a different key and receives A-43. Sharing one global key would conflate two independent authorizations.",
};
