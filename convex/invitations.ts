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
import {
  publishedTemplate,
  resolveTemplate,
  supportsInterview,
} from "./templates";
import { teamRole } from "./teamAccess";
import { invitationUpdate, workspaceInviteRequest } from "../shared/workspace";
import { digest, hex } from "./digest";

export const create = mutation({
  args: { email: v.string(), templateId: v.optional(v.string()) },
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
      version: publishedTemplate(parsed.data.templateId ?? "checkout").version,
      expiresAt,
    });
    return success({ token, expiresAt });
  },
});

export const redeem = mutation({
  args: { token: v.string(), templateAware: v.optional(v.boolean()) },
  handler: async (ctx, input): Promise<Result<{ sessionId: string }>> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    if (!(await allowWrite(ctx.db, identity.tokenIdentifier, "redeem")))
      return failure("RATE_LIMIT");
    const parsed = redemptionRequest.safeParse({ token: input.token });
    if (!parsed.success) return failure("INVALID");
    const email = emailSchema.safeParse(identity.email);
    if (!email.success || identity.emailVerified !== true)
      return failure("NOT_FOUND");
    const tokenDigest = await digest(parsed.data.token);
    const invite = await ctx.db
      .query("invitations")
      .withIndex("by_digest", (index) => index.eq("digest", tokenDigest))
      .unique();
    if (
      !invite ||
      !supportsInterview(invite, input.templateAware) ||
      invite.revoked ||
      invite.email !== email.data ||
      (invite.teamId && invite.reviewer === identity.tokenIdentifier)
    )
      return failure("NOT_FOUND");
    if (invite.candidate) {
      return invite.candidate === identity.tokenIdentifier && invite.sessionId
        ? success({ sessionId: invite.sessionId })
        : failure("NOT_FOUND");
    }
    if (
      invite.expiresAt <= Date.now() ||
      !(await resolveTemplate(ctx.db, invite.version, invite.teamId)) ||
      !(invite.teamId
        ? await teamRole(ctx.db, invite.teamId, invite.reviewer)
        : await reviewerRole(ctx.db, invite.reviewer))
    )
      return failure("NOT_FOUND");
    const sessionId = await ctx.db.insert("sessions", {
      ...(invite.teamId ? { teamId: invite.teamId } : {}),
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

export const issueForTeam = mutation({
  args: {
    id: v.string(),
    email: v.string(),
    version: v.string(),
    reviewer: v.optional(v.string()),
  },
  handler: async (ctx, { id, ...input }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    const teamId = ctx.db.normalizeId("teams", id);
    const access =
      teamId && (await teamRole(ctx.db, teamId, identity.tokenIdentifier));
    if (!teamId || !access) return failure("NOT_FOUND");
    const parsed = workspaceInviteRequest.safeParse(input);
    if (!parsed.success) return failure("INVALID");
    const { email, version, reviewer = identity.tokenIdentifier } = parsed.data;
    if (
      reviewer !== identity.tokenIdentifier &&
      (access.role !== "owner" || !(await teamRole(ctx.db, teamId, reviewer)))
    )
      return failure("NOT_FOUND");
    if (!(await allowWrite(ctx.db, identity.tokenIdentifier, "invite")))
      return failure("RATE_LIMIT");
    if (
      !ctx.db.normalizeId("template_versions", version) ||
      !(await resolveTemplate(ctx.db, version, teamId))
    )
      return failure("NOT_FOUND");
    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    const expiresAt = Date.now() + 72 * 60 * 60_000;
    await ctx.db.insert("invitations", {
      digest: await digest(token),
      teamId,
      email,
      reviewer,
      version,
      expiresAt,
    });
    return success({ token, expiresAt });
  },
});

export const updateForTeam = mutation({
  args: { id: v.string(), invitation: v.string(), action: v.string() },
  handler: async (ctx, { id, invitation, action }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    const teamId = ctx.db.normalizeId("teams", id);
    const access =
      teamId && (await teamRole(ctx.db, teamId, identity.tokenIdentifier));
    const inviteId = ctx.db.normalizeId("invitations", invitation);
    if (!teamId || !access || !inviteId) return failure("NOT_FOUND");
    const invite = await ctx.db.get("invitations", inviteId);
    if (
      !invite ||
      invite.teamId !== teamId ||
      (access.role !== "owner" && invite.reviewer !== identity.tokenIdentifier)
    )
      return failure("NOT_FOUND");
    if (!invitationUpdate.safeParse({ action }).success)
      return failure("INVALID");
    if (invite.sessionId) return failure("CONFLICT");
    if (action === "revoke") {
      await ctx.db.patch("invitations", inviteId, { revoked: true });
      return success({ revoked: true as const });
    }
    if (!(await teamRole(ctx.db, teamId, invite.reviewer)))
      return failure("CONFLICT");
    if (!(await allowWrite(ctx.db, identity.tokenIdentifier, "invite")))
      return failure("RATE_LIMIT");
    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    const expiresAt = Date.now() + 72 * 60 * 60_000;
    await ctx.db.patch("invitations", inviteId, {
      digest: await digest(token),
      revoked: false,
      expiresAt,
    });
    return success({ token, expiresAt });
  },
});
