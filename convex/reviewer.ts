import { v } from "convex/values";
import {
  criteria,
  failure,
  phases,
  reviewRequest,
  sessionIdSchema,
  success,
  type ActionKind,
  type Criterion,
  type Result,
  type ReviewerSession,
  type ReviewListItem,
  type SavedReview,
} from "../shared/contract";
import { internalMutation, mutation, query } from "./_generated/server";
import { allowWrite, reviewerRole, storedReview } from "./access";
import { round } from "./template";
import { resolveTemplate, supportsInterview } from "./templates";
import { teamRole } from "./teamAccess";
import type { QueryCtx } from "./_generated/server";
import {
  evidenceEventIdsValue,
  followUpValue,
  ratingsValue,
} from "./validators";

export const setRole = internalMutation({
  args: { subject: v.string(), enabled: v.boolean() },
  handler: async (ctx, { subject, enabled }) => {
    const issuer = process.env.CLERK_JWT_ISSUER_DOMAIN;
    if (!issuer || !/^user_[A-Za-z0-9]{1,100}$/.test(subject))
      throw new Error("Invalid reviewer provisioning configuration");
    const identity = `${issuer}|${subject}`;
    const role = await reviewerRole(ctx.db, identity);
    if (enabled && !role) await ctx.db.insert("reviewers", { identity });
    if (!enabled && role) await ctx.db.delete("reviewers", role._id);
  },
});

export const list = query({
  args: { templateAware: v.optional(v.boolean()) },
  handler: async (
    ctx,
    { templateAware },
  ): Promise<Result<ReviewListItem[]>> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    if (!(await reviewerRole(ctx.db, identity.tokenIdentifier)))
      return failure("NOT_FOUND");
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_reviewer_team", (index) =>
        index.eq("reviewer", identity.tokenIdentifier).eq("teamId", undefined),
      )
      .order("desc")
      .take(50);
    return success(
      (
        await Promise.all(
          sessions
            .filter((session) => supportsInterview(session, templateAware))
            .map(async (session) => {
              const template = await resolveTemplate(ctx.db, session.version);
              return template
                ? {
                    id: session._id,
                    templateId: template.id,
                    phase: session.phase,
                    createdAt: session._creationTime,
                  }
                : null;
            }),
        )
      ).filter((session) => session !== null),
    );
  },
});

async function reviewableSession(
  db: QueryCtx["db"],
  rawId: string,
  identity: string,
) {
  if (!sessionIdSchema.safeParse(rawId).success) return;
  const id = db.normalizeId("sessions", rawId);
  const session = id && (await db.get("sessions", id));
  if (!session) return;
  if (!session.teamId)
    return session.reviewer === identity && (await reviewerRole(db, identity))
      ? session
      : undefined;
  const access = await teamRole(db, session.teamId, identity);
  if (access && (access.role === "owner" || session.reviewer === identity))
    return session;
}

export const detail = query({
  args: { id: v.string(), templateAware: v.optional(v.boolean()) },
  handler: async (
    ctx,
    { id, templateAware },
  ): Promise<Result<ReviewerSession>> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    const session = await reviewableSession(
      ctx.db,
      id,
      identity.tokenIdentifier,
    );
    if (
      !session ||
      !supportsInterview(session, templateAware) ||
      session.phase !== "submitted"
    )
      return failure("NOT_FOUND");
    const template = await resolveTemplate(
      ctx.db,
      session.version,
      session.teamId,
    );
    if (!template) return failure("NOT_FOUND");

    const [events, review] = await Promise.all([
      ctx.db
        .query("session_events")
        .withIndex("by_session_sequence", (index) =>
          index.eq("sessionId", session._id),
        )
        .take(4),
      ctx.db
        .query("reviews")
        .withIndex("by_session", (index) => index.eq("sessionId", session._id))
        .unique(),
    ]);
    return success({
      id: session._id,
      templateId: template.id,
      templateVersion: template.version,
      ...(session.teamId ? { teamId: session.teamId } : {}),
      ...(template.name ? { templateName: template.name } : {}),
      ...(template.choices ? { choices: template.choices } : {}),
      timeline: events.map(
        ({ _id, action, committedAt, releasedArtifactIds, sequence }) => {
          const phase = phases[sequence - 1];
          const before = phase && round(template, phase, session.branch);
          return {
            id: _id,
            action,
            committedAt,
            releasedArtifactIds,
            ...(before
              ? {
                  prompt: before.prompt,
                  visibleArtifactIds: before.artifacts.map(({ id }) => id),
                }
              : {}),
          };
        },
      ),
      artifacts: round(template, session.phase, session.branch).artifacts,
      rubric: template.rubric,
      verificationPrompt: template.verificationPrompt,
      reviewerExample: template.reviewerExample,
      review: review ? storedReview(review) : null,
    });
  },
});

const evidenceKind: Record<Criterion, ActionKind> = {
  theory: "answer",
  diagnosis: "decide",
  adaptation: "revise",
  implementation: "submit",
  verification: "submit",
};

export const save = mutation({
  args: {
    id: v.string(),
    templateAware: v.optional(v.boolean()),
    review: v.object({
      expectedReviewRevision: v.number(),
      ratings: ratingsValue,
      evidenceEventIds: evidenceEventIdsValue,
      followUpOutcome: followUpValue,
    }),
  },
  handler: async (ctx, input): Promise<Result<SavedReview>> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    const session = await reviewableSession(
      ctx.db,
      input.id,
      identity.tokenIdentifier,
    );
    if (!session || !supportsInterview(session, input.templateAware))
      return failure("NOT_FOUND");
    if (!(await allowWrite(ctx.db, identity.tokenIdentifier, "review")))
      return failure("RATE_LIMIT");
    const template = await resolveTemplate(
      ctx.db,
      session.version,
      session.teamId,
    );
    if (!template || session.phase !== "submitted") return failure("NOT_FOUND");
    const parsed = reviewRequest.safeParse(input.review);
    if (!parsed.success) return failure("INVALID");

    const {
      expectedReviewRevision,
      ratings,
      evidenceEventIds,
      followUpOutcome,
    } = parsed.data;
    const [events, existing] = await Promise.all([
      ctx.db
        .query("session_events")
        .withIndex("by_session_sequence", (index) =>
          index.eq("sessionId", session._id),
        )
        .take(4),
      ctx.db
        .query("reviews")
        .withIndex("by_session", (index) => index.eq("sessionId", session._id))
        .unique(),
    ]);
    if (expectedReviewRevision !== (existing?.revision ?? 0))
      return failure("CONFLICT");
    const eventsById = new Map<string, ActionKind>(
      events.map((event) => [event._id, event.action.kind]),
    );
    const invalidEvidence = criteria.some((criterion) => {
      const eventId = evidenceEventIds[criterion];
      return eventId
        ? eventsById.get(eventId) !== evidenceKind[criterion]
        : ratings[criterion] !== "insufficient";
    });
    if (
      invalidEvidence ||
      (followUpOutcome.status !== "pending" && !followUpOutcome.notes) ||
      (ratings.verification !== "insufficient" &&
        followUpOutcome.status !== "completed")
    )
      return failure("INVALID");

    const review = {
      revision: expectedReviewRevision + 1,
      ratings,
      evidenceEventIds,
      followUpOutcome,
    };
    if (existing) {
      await ctx.db.patch("reviews", existing._id, review);
    } else {
      await ctx.db.insert("reviews", {
        ...review,
        sessionId: session._id,
        rubricVersion: template.version,
      });
    }
    return success(review);
  },
});
