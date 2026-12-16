import { v } from "convex/values";
import {
  emailSchema,
  failure,
  inviteRequest,
  redemptionRequest,
  success,
  type Result,
} from "../shared/contract";
import { internalMutation, mutation } from "./_generated/server";
import { allowWrite, reviewerRole } from "./access";
import { scenarioVersion } from "./scenario";
import { digest, hex } from "./digest";

export const create = mutation({
  args: { email: v.string() },
  handler: async (
    ctx,
    input,
  ): Promise<Result<{ token: string; expiresAt: number }>> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    if (!(await reviewerRole(ctx.db, identity.tokenIdentifier)))
      return failure("NOT_FOUND");
    if (!(await allowWrite(ctx.db, identity.tokenIdentifier, "invite")))
      return failure("RATE_LIMIT");
    const parsed = inviteRequest.safeParse(input);
    if (!parsed.success) return failure("INVALID");

    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    const expiresAt = Date.now() + 72 * 60 * 60_000;
    await ctx.db.insert("invitations", {
      digest: await digest(token),
      email: parsed.data.email,
      reviewer: identity.tokenIdentifier,
      version: scenarioVersion,
      expiresAt,
    });
    return success({ token, expiresAt });
  },
});

export const redeem = mutation({
  args: { token: v.string() },
  handler: async (ctx, input): Promise<Result<{ sessionId: string }>> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    if (!(await allowWrite(ctx.db, identity.tokenIdentifier, "redeem")))
      return failure("RATE_LIMIT");
    const parsed = redemptionRequest.safeParse(input);
    if (!parsed.success) return failure("INVALID");
    const email = emailSchema.safeParse(identity.email);
    if (!email.success || identity.emailVerified !== true)
      return failure("NOT_FOUND");
    const tokenDigest = await digest(parsed.data.token);
    const invite = await ctx.db
      .query("invitations")
      .withIndex("by_digest", (index) => index.eq("digest", tokenDigest))
      .unique();
    if (!invite || invite.revoked || invite.email !== email.data)
      return failure("NOT_FOUND");
    if (invite.candidate) {
      return invite.candidate === identity.tokenIdentifier && invite.sessionId
        ? success({ sessionId: invite.sessionId })
        : failure("NOT_FOUND");
    }
    if (
      invite.expiresAt <= Date.now() ||
      invite.version !== scenarioVersion ||
      !(await reviewerRole(ctx.db, invite.reviewer))
    )
      return failure("NOT_FOUND");
    const sessionId = await ctx.db.insert("sessions", {
      candidate: identity.tokenIdentifier,
      reviewer: invite.reviewer,
      version: invite.version,
      phase: "theory",
      revision: 0,
    });
    await ctx.db.patch("invitations", invite._id, {
      candidate: identity.tokenIdentifier,
      sessionId,
    });
    return success({ sessionId });
  },
});

export const revoke = internalMutation({
  args: { id: v.id("invitations") },
  handler: async (ctx, { id }) => {
    const invite = await ctx.db.get("invitations", id);
    if (invite && !invite.candidate)
      await ctx.db.patch("invitations", id, { revoked: true });
  },
});
