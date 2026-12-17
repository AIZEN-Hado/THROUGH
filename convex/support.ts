import type { InterviewTemplate } from "./template";

export const supportTemplate: InterviewTemplate = {
  id: "support",
  version: "support-2026-01",
  deliverableFormat: "text",
  prompts: {
    theory:
      "A customer says they were charged twice and need the money back today. Write a short first response and identify what you would verify before promising a refund.",
    triage:
      "Choose your next action using the ticket and policy. Cite the evidence and explain what result would make you change course.",
    consequence:
      "New case information has arrived. Revise your plan and explain your next check using the released evidence.",
    coding:
      "Write the customer-facing reply you would send now. Describe your reasoning and follow-up separately. Cite at least one artifact.",
    submitted:
      "Your work has been submitted. The reviewer can now inspect your decisions and arrange the follow-up.",
  },
  releases: {
    triage: [
      {
        id: "support-ticket",
        label: "Customer ticket · double charge",
        content:
          "Larkline customer Mira says two card entries of $38 appeared for order LL-418. The order page shows one sale. She needs to know when the money will return.",
      },
      {
        id: "support-refund-policy",
        label: "Billing support policy",
        content:
          "Refund a duplicate only after billing verifies two settled charges for the order. A pending authorization is handled differently. Never request a full card number. If status is unclear, give a time for the next update and contact billing.",
      },
    ],
    consequence: [
      {
        id: "support-payment-status",
        label: "Verified billing record",
        content:
          "Billing confirms one settled $38 sale and one pending authorization. The merchant cannot guarantee when a card issuer will release a pending hold. Billing can provide a reference if the hold remains after five business days.",
      },
    ],
    coding: [
      {
        id: "support-next-update",
        label: "Customer update checklist",
        content:
          "Acknowledge the impact. Explain the verified difference in plain language. State the next step, when support will follow up, and what the customer can do if the hold remains.",
      },
    ],
  },
  branchReports: {
    "request-receipt": {
      id: "support-customer-confirmation",
      label: "Customer follow-up",
      content:
        "Mira confirms one line is marked pending and the other posted. She asks whether support can remove the pending line now.",
    },
    "escalate-billing": {
      id: "support-billing-reply",
      label: "Billing escalation update",
      content:
        "Billing found both entries and clarified which one settled. Mira is waiting for a clear explanation and a follow-up commitment.",
    },
  },
  rubric: [
    {
      id: "theory",
      label: "Initial response",
      anchors: [
        "Promises an unverified refund or asks for full card details.",
        "Acknowledges the concern with a vague check.",
        "Acknowledges the impact and identifies what must be verified.",
      ],
    },
    {
      id: "diagnosis",
      label: "Policy judgment",
      anchors: [
        "Disregards the refund policy.",
        "Cites the policy with an unclear plan.",
        "Uses the ticket and policy to choose a defensible next step.",
      ],
    },
    {
      id: "adaptation",
      label: "Response to new information",
      anchors: [
        "Treats both entries as settled after the update.",
        "Recognizes the distinction but omits the next check.",
        "Updates the plan using verified status and names a follow-up.",
      ],
    },
    {
      id: "implementation",
      label: "Customer reply",
      anchors: [
        "Provides misleading timing or promises a refund.",
        "Explains the status with an incomplete next step.",
        "Explains the status plainly, acknowledges the impact, and sets a follow-up.",
      ],
    },
    {
      id: "verification",
      label: "Follow-up judgment",
      anchors: [
        "Repeats the original plan despite a changed fact.",
        "Recognizes the changed fact but omits escalation.",
        "Explains what would change and gives a concrete escalation plan.",
      ],
    },
  ],
  verificationPrompt:
    "The customer returns five business days later with two entries now marked posted. Explain what you would verify, who should act, and what you would tell the customer.",
  reviewerExample: {
    id: "reviewer-only-support-follow-up",
    label: "Reviewer example · changed settlement",
    content:
      "Look for a plan that reconciles order and payment references with billing, confirms a duplicate before refunding, and sets an honest expectation for the next update.",
  },
};
