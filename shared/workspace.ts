import { z } from "zod";
import {
  criteria,
  emailSchema,
  interviewTemplateId,
  phases,
  sessionIdSchema,
} from "./contract";

const label = z.string().trim().min(1).max(160);
const content = z.string().trim().min(1).max(3000);
const artifact = z.strictObject({
  id: sessionIdSchema,
  label,
  content,
});

export const workspaceRequest = z.strictObject({ name: label });
export const memberRequest = z.strictObject({
  email: emailSchema,
  enabled: z.boolean(),
});
export const workspaceInviteRequest = z.strictObject({
  email: emailSchema,
  version: sessionIdSchema,
  reviewer: z.string().min(1).max(256).optional(),
});
export const invitationUpdate = z.strictObject({
  action: z.enum(["revoke", "replace"]),
});
export const templateDefinition = z
  .strictObject({
    name: label,
    base: interviewTemplateId,
    prompts: z.record(z.enum(phases), content),
    releases: z.partialRecord(
      z.enum(["theory", "triage", "consequence", "coding"]),
      z.array(artifact).max(6),
    ),
    branches: z
      .array(z.strictObject({ id: sessionIdSchema, label, report: artifact }))
      .min(2)
      .max(4),
    rubric: z
      .array(
        z.strictObject({
          id: z.enum(criteria),
          label,
          anchors: z.tuple([content, content, content]),
        }),
      )
      .length(criteria.length),
    verificationPrompt: content,
    reviewerExample: artifact,
  })
  .superRefine((value, ctx) => {
    const artifacts = [
      ...Object.values(value.releases).flat(),
      ...value.branches.map(({ report }) => report),
      value.reviewerExample,
    ];
    const unique = (ids: string[]) => new Set(ids).size === ids.length;
    if (!value.releases.triage?.length)
      ctx.addIssue({
        code: "custom",
        path: ["releases", "triage"],
        message: "The decision round needs evidence.",
      });
    if (!unique(artifacts.map(({ id }) => id)))
      ctx.addIssue({
        code: "custom",
        path: ["releases"],
        message: "Artifact IDs must be distinct.",
      });
    if (!unique(value.branches.map(({ id }) => id)))
      ctx.addIssue({
        code: "custom",
        path: ["branches"],
        message: "Choice IDs must be distinct.",
      });
    if (!unique(value.rubric.map(({ id }) => id)))
      ctx.addIssue({
        code: "custom",
        path: ["rubric"],
        message: "Include each rubric criterion once.",
      });
  });
export type TemplateDefinition = z.infer<typeof templateDefinition>;

export const publishRequest = z.strictObject({
  previousVersion: sessionIdSchema.optional(),
  template: templateDefinition,
});

export const workspaceSummary = z.object({
  id: sessionIdSchema,
  name: label,
  role: z.enum(["owner", "reviewer"]),
});
export const workspaceList = z.object({
  canCreate: z.boolean(),
  teams: z.array(workspaceSummary),
  pending: z.array(z.object({ id: sessionIdSchema, name: label })),
});
export const workspaceView = workspaceSummary.extend({
  templates: z.array(
    z.object({ version: sessionIdSchema, name: label, createdAt: z.number() }),
  ),
  members: z.array(
    z.object({
      email: emailSchema,
      status: z.enum(["pending", "active", "revoked"]),
      id: z.string().optional(),
    }),
  ),
  invitations: z.array(
    z.object({
      id: sessionIdSchema,
      email: emailSchema,
      name: label,
      status: z.enum(["pending", "expired", "redeemed", "revoked"]),
      expiresAt: z.number(),
      sessionId: sessionIdSchema.optional(),
      submitted: z.boolean(),
    }),
  ),
});
export const invitationLink = z.object({
  inviteUrl: z.url(),
  expiresAt: z.number(),
});
