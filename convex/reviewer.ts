import { v } from "convex/values";
import {
  criteria,
  failure,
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
import {
  allowWrite,
  assignedSession,
  reviewerRole,
  storedReview,
} from "./access";
import {
  reviewerExample,
  round,
  rubric,
  scenarioVersion,
  verificationPrompt,
} from "./scenario";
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
  args: {},
  handler: async (ctx): Promise<Result<ReviewListItem[]>> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    if (!(await reviewerRole(ctx.db, identity.tokenIdentifier)))
      return failure("NOT_FOUND");
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_reviewer", (index) =>
        index.eq("reviewer", identity.tokenIdentifier),
      )
      .order("desc")
      .take(50);
    return success(
      sessions.map((session) => ({
        id: session._id,
        phase: session.phase,
        createdAt: session._creationTime,
      })),
    );
  },
});

export const detail = query({
  args: { id: v.string() },
  handler: async (ctx, { id }): Promise<Result<ReviewerSession>> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    if (
      !sessionIdSchema.safeParse(id).success ||
      !(await reviewerRole(ctx.db, identity.tokenIdentifier))
    )
      return failure("NOT_FOUND");
    const session = await assignedSession(
      ctx.db,
      id,
      identity.tokenIdentifier,
      "reviewer",
    );
    if (session?.version !== scenarioVersion || session.phase !== "submitted")
      return failure("NOT_FOUND");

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
      timeline: events.map(
        ({ _id, action, committedAt, releasedArtifactIds }) => ({
          id: _id,
          action,
          committedAt,
          releasedArtifactIds,
        }),
      ),
      artifacts: round(session.phase, session.branch).artifacts,
      rubric,
      verificationPrompt,
      reviewerExample,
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
    if (
      !sessionIdSchema.safeParse(input.id).success ||
      !(await reviewerRole(ctx.db, identity.tokenIdentifier))
    )
      return failure("NOT_FOUND");
    if (!(await allowWrite(ctx.db, identity.tokenIdentifier, "review")))
      return failure("RATE_LIMIT");
    const session = await assignedSession(
      ctx.db,
      input.id,
      identity.tokenIdentifier,
      "reviewer",
    );
    if (session?.version !== scenarioVersion || session.phase !== "submitted")
      return failure("NOT_FOUND");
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
        rubricVersion: scenarioVersion,
      });
    }
    return success(review);
  },
});
