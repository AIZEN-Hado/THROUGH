import { v } from "convex/values";
import {
  actionRequest,
  failure,
  sessionIdSchema,
  success,
  type CandidateSession,
  type Receipt,
  type Result,
} from "../shared/contract";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { allowWrite, assignedSession } from "./access";
import { digest } from "./digest";
import { transition } from "./engine";
import { round, scenarioVersion } from "./scenario";
import { actionValue } from "./validators";

function candidateView(session: Doc<"sessions">): CandidateSession {
  const current = round(session.phase, session.branch);
  return {
    id: session._id,
    phase: session.phase,
    revision: session.revision,
    prompt: current.prompt,
    artifacts: current.artifacts,
    allowedActions: current.action ? [current.action] : [],
    ...(session.lastReceipt ? { receipt: session.lastReceipt } : {}),
    ...(session.completedAt === undefined
      ? {}
      : { completedAt: session.completedAt }),
  };
}

export const get = query({
  args: { id: v.string() },
  handler: async (ctx, { id }): Promise<Result<CandidateSession>> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    if (!sessionIdSchema.safeParse(id).success) return failure("NOT_FOUND");
    const session = await assignedSession(
      ctx.db,
      id,
      identity.tokenIdentifier,
      "candidate",
    );
    return session?.version === scenarioVersion
      ? success(candidateView(session))
      : failure("NOT_FOUND");
  },
});

export const act = mutation({
  args: { id: v.string(), action: actionValue },
  handler: async (
    ctx,
    input,
  ): Promise<Result<{ receipt: Receipt; session: CandidateSession }>> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    if (!sessionIdSchema.safeParse(input.id).success)
      return failure("NOT_FOUND");
    if (!(await allowWrite(ctx.db, identity.tokenIdentifier, "action")))
      return failure("RATE_LIMIT");
    const session = await assignedSession(
      ctx.db,
      input.id,
      identity.tokenIdentifier,
      "candidate",
    );
    if (session?.version !== scenarioVersion) return failure("NOT_FOUND");
    const parsed = actionRequest.safeParse(input.action);
    if (!parsed.success) return failure("INVALID");

    const action = parsed.data;
    const fingerprint = await digest(JSON.stringify(action));
    const prior = await ctx.db
      .query("action_receipts")
      .withIndex("by_action", (index) =>
        index.eq("sessionId", session._id).eq("actionId", action.actionId),
      )
      .unique();
    if (prior) {
      return prior.fingerprint === fingerprint
        ? success({ receipt: prior.receipt, session: candidateView(session) })
        : failure("CONFLICT");
    }
    if (session.revision !== action.expectedRevision)
      return failure("CONFLICT");
    const next = transition(session, action);
    if (!next.ok) return next;

    const receipt = {
      actionId: action.actionId,
      revision: session.revision + 1,
      committedAt: Date.now(),
    };
    const changes = {
      phase: next.value.phase,
      revision: receipt.revision,
      lastReceipt: receipt,
      ...(next.value.branch ? { branch: next.value.branch } : {}),
      ...(next.value.phase === "submitted"
        ? { completedAt: receipt.committedAt }
        : {}),
    };
    const currentArtifacts = new Set(
      round(session.phase, session.branch).artifacts.map(({ id }) => id),
    );
    const releasedArtifactIds = round(next.value.phase, next.value.branch)
      .artifacts.map(({ id }) => id)
      .filter((id) => !currentArtifacts.has(id));
    await ctx.db.insert("session_events", {
      sessionId: session._id,
      sequence: receipt.revision,
      action,
      committedAt: receipt.committedAt,
      releasedArtifactIds,
    });
    await ctx.db.insert("action_receipts", {
      sessionId: session._id,
      actionId: action.actionId,
      fingerprint,
      receipt,
    });
    await ctx.db.patch("sessions", session._id, changes);
    return success({
      receipt,
      session: candidateView({ ...session, ...changes }),
    });
  },
});
