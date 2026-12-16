import { failure, success, type Action, type Phase } from "../shared/contract";
import { nextPhase, round } from "./scenario";

export type Branch = "rollback" | "pause";
export type State = { phase: Phase; branch?: Branch };

export function transition(state: State, action: Action) {
  const current = round(state.phase, state.branch);
  if (current.action !== action.kind) return failure("CONFLICT");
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
