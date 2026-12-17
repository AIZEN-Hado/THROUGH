import {
  phases,
  type ActionKind,
  type Artifact,
  type InterviewTemplateId,
  type Phase,
  type RubricItem,
} from "../shared/contract";

export type InterviewTemplate = {
  id: InterviewTemplateId;
  version: string;
  name?: string;
  choices?: { id: string; label: string }[];
  deliverableFormat: "code" | "text";
  prompts: Record<Phase, string>;
  releases: Partial<Record<Phase, Artifact[]>>;
  branchReports: Record<string, Artifact>;
  rubric: RubricItem[];
  verificationPrompt: string;
  reviewerExample: Artifact;
};

const roundActions: Record<Phase, ActionKind | null> = {
  theory: "answer",
  triage: "decide",
  consequence: "revise",
  coding: "submit",
  submitted: null,
};

export function round(
  template: InterviewTemplate,
  phase: Phase,
  branch?: string,
) {
  const artifacts: Artifact[] = [];
  for (const step of phases) {
    const branchReport =
      step === "consequence" && branch
        ? Object.hasOwn(template.branchReports, branch) &&
          template.branchReports[branch]
        : undefined;
    if (branchReport) artifacts.push(branchReport);
    artifacts.push(...(template.releases[step] ?? []));
    if (step === phase) break;
  }
  return {
    prompt: template.prompts[phase],
    action: roundActions[phase],
    artifacts,
  };
}
