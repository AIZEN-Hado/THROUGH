import { v } from "convex/values";

export const phaseValue = v.union(
  v.literal("theory"),
  v.literal("triage"),
  v.literal("consequence"),
  v.literal("coding"),
  v.literal("submitted"),
);
export const branchValue = v.string();
const header = { actionId: v.string(), expectedRevision: v.number() };
const evidence = v.array(v.string());

export const actionValue = v.union(
  v.object({
    ...header,
    kind: v.literal("answer"),
    payload: v.object({ answer: v.string() }),
  }),
  v.object({
    ...header,
    kind: v.literal("decide"),
    payload: v.object({
      choiceId: branchValue,
      prediction: v.string(),
      evidenceIds: evidence,
    }),
  }),
  v.object({
    ...header,
    kind: v.literal("revise"),
    payload: v.object({ revisedDiagnosis: v.string(), evidenceIds: evidence }),
  }),
  v.object({
    ...header,
    kind: v.literal("submit"),
    payload: v.union(
      v.object({
        code: v.string(),
        expectedResult: v.string(),
        evidenceIds: evidence,
      }),
      v.object({
        deliverable: v.string(),
        expectedResult: v.string(),
        evidenceIds: evidence,
      }),
    ),
  }),
);

export const receiptValue = v.object({
  actionId: v.string(),
  revision: v.number(),
  committedAt: v.number(),
});
const rating = v.union(
  v.literal(0),
  v.literal(1),
  v.literal(2),
  v.literal("insufficient"),
);
export const ratingsValue = v.object({
  theory: rating,
  diagnosis: rating,
  adaptation: rating,
  implementation: rating,
  verification: rating,
});
export const evidenceEventIdsValue = v.object({
  theory: v.optional(v.string()),
  diagnosis: v.optional(v.string()),
  adaptation: v.optional(v.string()),
  implementation: v.optional(v.string()),
  verification: v.optional(v.string()),
});
export const followUpValue = v.object({
  status: v.union(
    v.literal("pending"),
    v.literal("completed"),
    v.literal("insufficient"),
  ),
  notes: v.string(),
});
