import { z } from "zod";

const text = (max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => value.trim().length > 0);
const reference = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
const revision = z.number().int().min(0).max(1_000_000);
const references = z.array(reference).min(1).max(8);
export const emailSchema = z
  .string()
  .max(254)
  .trim()
  .toLowerCase()
  .pipe(z.email());
export const interviewTemplateIds = ["checkout", "support"] as const;
export const interviewTemplateId = z.enum(interviewTemplateIds);
export type InterviewTemplateId = (typeof interviewTemplateIds)[number];
export const inviteRequest = z.strictObject({
  email: emailSchema,
  templateId: interviewTemplateId.optional(),
});
export const redemptionRequest = z.strictObject({
  token: z.string().regex(/^[a-f0-9]{64}$/),
});
export const sessionIdSchema = reference;

export const phases = [
  "theory",
  "triage",
  "consequence",
  "coding",
  "submitted",
] as const;
export const actionKinds = ["answer", "decide", "revise", "submit"] as const;
export const actionKind = z.enum(actionKinds);
const actionHeader = {
  actionId: z.uuid({ version: "v4" }),
  expectedRevision: revision,
};

export const actionRequest = z.discriminatedUnion("kind", [
  z.strictObject({
    ...actionHeader,
    kind: z.literal("answer"),
    payload: z.strictObject({ answer: text(3000) }),
  }),
  z.strictObject({
    ...actionHeader,
    kind: z.literal("decide"),
    payload: z.strictObject({
      choiceId: reference,
      prediction: text(3000),
      evidenceIds: references,
    }),
  }),
  z.strictObject({
    ...actionHeader,
    kind: z.literal("revise"),
    payload: z.strictObject({
      revisedDiagnosis: text(3000),
      evidenceIds: references,
    }),
  }),
  z.strictObject({
    ...actionHeader,
    kind: z.literal("submit"),
    payload: z.union([
      z.strictObject({
        code: text(8000),
        expectedResult: text(3000),
        evidenceIds: references,
      }),
      z.strictObject({
        deliverable: text(8000),
        expectedResult: text(3000),
        evidenceIds: references,
      }),
    ]),
  }),
]);

export const criteria = [
  "theory",
  "diagnosis",
  "adaptation",
  "implementation",
  "verification",
] as const;
const rating = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal("insufficient"),
]);
export const ratingValues = z.strictObject({
  theory: rating,
  diagnosis: rating,
  adaptation: rating,
  implementation: rating,
  verification: rating,
});
export const reviewRequest = z.strictObject({
  expectedReviewRevision: revision,
  ratings: ratingValues,
  evidenceEventIds: z.strictObject({
    theory: reference.optional(),
    diagnosis: reference.optional(),
    adaptation: reference.optional(),
    implementation: reference.optional(),
    verification: reference.optional(),
  }),
  followUpOutcome: z.strictObject({
    status: z.enum(["pending", "completed", "insufficient"]),
    notes: z.string().max(3000).trim(),
  }),
});

export type Phase = (typeof phases)[number];
export type Action = z.infer<typeof actionRequest>;
export type ActionKind = Action["kind"];
export type Review = z.infer<typeof reviewRequest>;
export type Criterion = (typeof criteria)[number];
export type Artifact = { id: string; label: string; content: string };
export type Receipt = {
  actionId: string;
  revision: number;
  committedAt: number;
};
export type TemplateChoice = { id: string; label: string };
export type CandidateSession = {
  choices?: TemplateChoice[];
  id: string;
  templateId?: InterviewTemplateId;
  templateName?: string;
  phase: Phase;
  revision: number;
  prompt: string;
  artifacts: Artifact[];
  allowedActions: ActionKind[];
  receipt?: Receipt;
  completedAt?: number;
};
export type ReviewListItem = {
  id: string;
  templateId?: InterviewTemplateId;
  templateName?: string;
  phase: Phase;
  createdAt: number;
};
export type TimelineEvent = {
  id: string;
  action: Action;
  committedAt: number;
  releasedArtifactIds: string[];
  prompt?: string;
  visibleArtifactIds?: string[];
};
export type SavedReview = Omit<Review, "expectedReviewRevision"> & {
  revision: number;
};
export type RubricItem = {
  id: Criterion;
  label: string;
  anchors: [string, string, string];
};
export type ReviewerSession = {
  teamId?: string;
  choices?: TemplateChoice[];
  templateVersion?: string;
  id: string;
  templateId?: InterviewTemplateId;
  templateName?: string;
  timeline: TimelineEvent[];
  artifacts: Artifact[];
  rubric: RubricItem[];
  verificationPrompt: string;
  reviewerExample: Artifact;
  review: SavedReview | null;
};

export const errorCodes = [
  "UNAUTHENTICATED",
  "NOT_FOUND",
  "INVALID",
  "CONFLICT",
  "ORIGIN",
  "TOO_LARGE",
  "MEDIA_TYPE",
  "RATE_LIMIT",
  "UNAVAILABLE",
] as const;
export type ErrorCode = (typeof errorCodes)[number];
export type Result<T> = { ok: true; value: T } | { ok: false; code: ErrorCode };
export const success = <T>(value: T): Result<T> => ({ ok: true, value });
export const failure = (code: ErrorCode): Result<never> => ({
  ok: false,
  code,
});

const artifactSchema = z.object({
  id: reference,
  label: z.string(),
  content: z.string(),
});
export const receiptSchema = z.object({
  actionId: z.uuid(),
  revision,
  committedAt: z.number(),
});
const choiceSchema = z.object({ id: reference, label: z.string() });
export const candidateSessionSchema = z.object({
  choices: z.array(choiceSchema).optional(),
  id: reference,
  templateId: interviewTemplateId.optional(),
  templateName: z.string().optional(),
  phase: z.enum(phases),
  revision,
  prompt: z.string(),
  artifacts: z.array(artifactSchema),
  allowedActions: z.array(actionKind),
  receipt: receiptSchema.optional(),
  completedAt: z.number().optional(),
});
export const reviewerListSchema = z.array(
  z.object({
    id: reference,
    templateId: interviewTemplateId.optional(),
    templateName: z.string().optional(),
    phase: z.enum(phases),
    createdAt: z.number(),
  }),
);
export const savedReviewSchema = reviewRequest
  .omit({ expectedReviewRevision: true })
  .extend({ revision });
export const reviewerSessionSchema = z.object({
  teamId: reference.optional(),
  choices: z.array(choiceSchema).optional(),
  templateVersion: reference.optional(),
  templateName: z.string().optional(),
  id: reference,
  templateId: interviewTemplateId.optional(),
  timeline: z.array(
    z.object({
      id: reference,
      action: actionRequest,
      committedAt: z.number(),
      releasedArtifactIds: z.array(reference),
      prompt: z.string().optional(),
      visibleArtifactIds: z.array(reference).optional(),
    }),
  ),
  artifacts: z.array(artifactSchema),
  rubric: z.array(
    z.object({
      id: z.enum(criteria),
      label: z.string(),
      anchors: z.tuple([z.string(), z.string(), z.string()]),
    }),
  ),
  verificationPrompt: z.string(),
  reviewerExample: artifactSchema,
  review: savedReviewSchema.nullable(),
});
export const errorResponse = z.object({
  error: z.object({ code: z.enum(errorCodes), message: z.string() }),
});
