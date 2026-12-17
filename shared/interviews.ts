import type { ActionKind, InterviewTemplateId, Phase } from "./contract";

type InterviewPresentation = {
  title: string;
  role: string;
  phaseNames: Record<Phase, string>;
  choices: { id: string; label: string }[];
  labels: Record<ActionKind, string>;
  outcomeLabel: string;
  decisionLabel: string;
  format: "code" | "text";
};

export const interviewPresentation: Record<
  InterviewTemplateId,
  InterviewPresentation
> = {
  checkout: {
    title: "Checkout incident",
    role: "Backend engineering",
    phaseNames: {
      theory: "Theory",
      triage: "Incident triage",
      consequence: "Consequence",
      coding: "Coding exercise",
      submitted: "Submitted",
    },
    choices: [
      { id: "rollback", label: "Roll back the gateway adapter" },
      { id: "pause", label: "Pause automatic retries" },
    ],
    labels: {
      answer: "Theory response",
      decide: "Prediction and decision threshold",
      revise: "Revised diagnosis and next check",
      submit: "JavaScript submission",
    },
    outcomeLabel: "Expected result and reasoning",
    decisionLabel: "Mitigation",
    format: "code",
  },
  support: {
    title: "Customer support escalation",
    role: "Customer support",
    phaseNames: {
      theory: "Initial response",
      triage: "Case decision",
      consequence: "New information",
      coding: "Customer reply",
      submitted: "Submitted",
    },
    choices: [
      {
        id: "request-receipt",
        label: "Request confirmation from the customer",
      },
      { id: "escalate-billing", label: "Escalate to billing operations" },
    ],
    labels: {
      answer: "Initial response",
      decide: "Expected outcome and when to reconsider",
      revise: "Revised plan and next check",
      submit: "Customer reply",
    },
    outcomeLabel: "Rationale and next step",
    decisionLabel: "Next action",
    format: "text",
  },
};
