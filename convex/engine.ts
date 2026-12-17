import {
  failure,
  success,
  type Action,
  type ActionKind,
  type Phase,
} from "../shared/contract";
import { round, type InterviewTemplate } from "./template";

export type State = { phase: Phase; branch?: string };
const nextPhase: Record<ActionKind, Phase> = {
  answer: "triage",
  decide: "consequence",
  revise: "coding",
  submit: "submitted",
};

export function transition(
  template: InterviewTemplate,
  state: State,
  action: Action,
) {
  const current = round(template, state.phase, state.branch);
  if (current.action !== action.kind) return failure("CONFLICT");
  if (
    action.kind === "decide" &&
    !Object.hasOwn(template.branchReports, action.payload.choiceId)
  ) {
    return failure("INVALID");
  }
  if (action.kind === "submit") {
    const format = "code" in action.payload ? "code" : "text";
    if (template.deliverableFormat !== format) return failure("INVALID");
  }
  if (action.kind !== "answer") {
    const released = new Set(current.artifacts.map((artifact) => artifact.id));
    const distinct = new Set(action.payload.evidenceIds);
    if (
      distinct.size !== action.payload.evidenceIds.length ||
      action.payload.evidenceIds.some((id) => !released.has(id))
    ) {
      return failure("INVALID");
    }
  }
  return success({
    phase: nextPhase[action.kind],
    branch: action.kind === "decide" ? action.payload.choiceId : state.branch,
  });
}
