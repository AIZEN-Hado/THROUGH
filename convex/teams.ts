import { v } from "convex/values";
import {
  emailSchema,
  failure,
  interviewTemplateId,
  success,
} from "../shared/contract";
import {
  memberRequest,
  publishRequest,
  workspaceRequest,
} from "../shared/workspace";
import { mutation, query } from "./_generated/server";
import { allowWrite, reviewerRole } from "./access";
import { teamRole } from "./teamAccess";
import { resolveTemplate, seedDefinition, templateTitle } from "./templates";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    const owned = await ctx.db
      .query("teams")
      .withIndex("by_owner", (q) => q.eq("owner", identity.tokenIdentifier))
      .take(50);
    const memberships = await ctx.db
      .query("team_members")
      .withIndex("by_identity", (q) =>
        q.eq("identity", identity.tokenIdentifier),
      )
      .take(50);
    const memberTeams = await Promise.all(
      memberships
        .filter(({ enabled }) => enabled)
        .map(({ teamId }) => ctx.db.get("teams", teamId)),
    );
    const email = emailSchema.safeParse(identity.email);
    const pendingMemberships =
      identity.emailVerified && email.success
        ? await ctx.db
            .query("team_members")
            .withIndex("by_email", (q) => q.eq("email", email.data))
            .take(50)
        : [];
    const pending = await Promise.all(
      pendingMemberships
        .filter(({ enabled, identity }) => enabled && !identity)
        .map(({ teamId }) => ctx.db.get("teams", teamId)),
    );
    return success({
      canCreate: Boolean(await reviewerRole(ctx.db, identity.tokenIdentifier)),
      teams: [
        ...owned.map(({ _id, name }) => ({
          id: _id,
          name,
          role: "owner" as const,
        })),
        ...memberTeams.flatMap((team) =>
          team
            ? [{ id: team._id, name: team.name, role: "reviewer" as const }]
            : [],
        ),
      ],
      pending: pending.flatMap((team) =>
        team ? [{ id: team._id, name: team.name }] : [],
      ),
    });
  },
});

export const create = mutation({
  args: { name: v.string() },
  handler: async (ctx, input) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    if (!(await reviewerRole(ctx.db, identity.tokenIdentifier)))
      return failure("NOT_FOUND");
    const parsed = workspaceRequest.safeParse(input);
    if (!parsed.success) return failure("INVALID");
    const teams = await ctx.db
      .query("teams")
      .withIndex("by_owner", (q) => q.eq("owner", identity.tokenIdentifier))
      .take(50);
    if (teams.length >= 50) return failure("RATE_LIMIT");
    return success({
      id: await ctx.db.insert("teams", {
        name: parsed.data.name,
        owner: identity.tokenIdentifier,
      }),
    });
  },
});

export const accept = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    const teamId = ctx.db.normalizeId("teams", id);
    const email = emailSchema.safeParse(identity.email);
    if (!teamId || !email.success || !identity.emailVerified)
      return failure("NOT_FOUND");
    const member = await ctx.db
      .query("team_members")
      .withIndex("by_team_email", (q) =>
        q.eq("teamId", teamId).eq("email", email.data),
      )
      .unique();
    if (
      !member?.enabled ||
      (member.identity && member.identity !== identity.tokenIdentifier)
    )
      return failure("NOT_FOUND");
    const role = await teamRole(ctx.db, teamId, identity.tokenIdentifier);
    if (role) return success({ id: teamId });
    const prior = await ctx.db
      .query("team_members")
      .withIndex("by_team_identity", (q) =>
        q.eq("teamId", teamId).eq("identity", identity.tokenIdentifier),
      )
      .unique();
    if (prior) return failure("CONFLICT");
    await ctx.db.patch("team_members", member._id, {
      identity: identity.tokenIdentifier,
    });
    return success({ id: teamId });
  },
});

export const member = mutation({
  args: { id: v.string(), email: v.string(), enabled: v.boolean() },
  handler: async (ctx, { id, ...input }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    const teamId = ctx.db.normalizeId("teams", id);
    const access =
      teamId && (await teamRole(ctx.db, teamId, identity.tokenIdentifier));
    if (!teamId || access?.role !== "owner") return failure("NOT_FOUND");
    const parsed = memberRequest.safeParse(input);
    if (
      !parsed.success ||
      parsed.data.email === emailSchema.safeParse(identity.email).data
    )
      return failure("INVALID");
    const { email, enabled } = parsed.data;
    const previous = await ctx.db
      .query("team_members")
      .withIndex("by_team_email", (q) =>
        q.eq("teamId", teamId).eq("email", email),
      )
      .unique();
    if (previous) await ctx.db.patch("team_members", previous._id, { enabled });
    else if (enabled) {
      const members = await ctx.db
        .query("team_members")
        .withIndex("by_team_email", (q) => q.eq("teamId", teamId))
        .take(50);
      if (members.length >= 50) return failure("RATE_LIMIT");
      await ctx.db.insert("team_members", { teamId, email, enabled });
    }
    return success({ id: teamId });
  },
});

export const detail = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    const teamId = ctx.db.normalizeId("teams", id);
    const access =
      teamId && (await teamRole(ctx.db, teamId, identity.tokenIdentifier));
    if (!teamId || !access) return failure("NOT_FOUND");
    const { team, role } = access;
    const [versions, members, invites] = await Promise.all([
      ctx.db
        .query("template_versions")
        .withIndex("by_team", (q) => q.eq("teamId", teamId))
        .order("desc")
        .take(50),
      role === "owner"
        ? ctx.db
            .query("team_members")
            .withIndex("by_team_email", (q) => q.eq("teamId", teamId))
            .take(50)
        : [],
      role === "owner"
        ? ctx.db
            .query("invitations")
            .withIndex("by_team", (q) => q.eq("teamId", teamId))
            .order("desc")
            .take(50)
        : ctx.db
            .query("invitations")
            .withIndex("by_team_reviewer", (q) =>
              q.eq("teamId", teamId).eq("reviewer", identity.tokenIdentifier),
            )
            .order("desc")
            .take(50),
    ]);
    return success({
      id: teamId,
      name: team.name,
      role,
      templates: versions.map(({ _id, _creationTime, name }) => ({
        version: _id,
        createdAt: _creationTime,
        name,
      })),
      members: members.map(({ email, enabled, identity }) => ({
        email,
        status: !enabled
          ? ("revoked" as const)
          : identity
            ? ("active" as const)
            : ("pending" as const),
        ...(enabled && identity ? { id: identity } : {}),
      })),
      invitations: await Promise.all(
        invites.map(
          async ({ _id, email, version, revoked, expiresAt, sessionId }) => {
            const template = await resolveTemplate(ctx.db, version, teamId);
            const session = sessionId
              ? await ctx.db.get("sessions", sessionId)
              : null;
            return {
              submitted: session?.phase === "submitted",
              id: _id,
              email,
              name: template ? templateTitle(template) : "Interview",
              expiresAt,
              status: revoked
                ? ("revoked" as const)
                : sessionId
                  ? ("redeemed" as const)
                  : expiresAt <= Date.now()
                    ? ("expired" as const)
                    : ("pending" as const),
              ...(sessionId ? { sessionId } : {}),
            };
          },
        ),
      ),
    });
  },
});

export const template = query({
  args: { id: v.string(), version: v.string() },
  handler: async (ctx, { id, version }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    const teamId = ctx.db.normalizeId("teams", id);
    const access =
      teamId && (await teamRole(ctx.db, teamId, identity.tokenIdentifier));
    if (!teamId || access?.role !== "owner") return failure("NOT_FOUND");
    const seed = interviewTemplateId.safeParse(version);
    if (seed.success)
      return success({ definition: JSON.stringify(seedDefinition(seed.data)) });
    const versionId = ctx.db.normalizeId("template_versions", version);
    const stored =
      versionId && (await ctx.db.get("template_versions", versionId));
    return stored && stored.teamId === teamId
      ? success({ definition: stored.definition })
      : failure("NOT_FOUND");
  },
});

export const publish = mutation({
  args: {
    id: v.string(),
    definition: v.string(),
    previousVersion: v.optional(v.string()),
  },
  handler: async (ctx, { id, definition, previousVersion }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return failure("UNAUTHENTICATED");
    const teamId = ctx.db.normalizeId("teams", id);
    const access =
      teamId && (await teamRole(ctx.db, teamId, identity.tokenIdentifier));
    if (!teamId || access?.role !== "owner") return failure("NOT_FOUND");
    if (!(await allowWrite(ctx.db, identity.tokenIdentifier, "publish")))
      return failure("RATE_LIMIT");
    if (new TextEncoder().encode(definition).length > 30 * 1024)
      return failure("TOO_LARGE");
    let decoded: unknown;
    try {
      decoded = JSON.parse(definition);
    } catch {
      return failure("INVALID");
    }
    const parsed = publishRequest.safeParse({
      template: decoded,
      previousVersion,
    });
    if (!parsed.success) return failure("INVALID");
    const previousId = previousVersion
      ? ctx.db.normalizeId("template_versions", previousVersion)
      : null;
    if (previousVersion) {
      const previous =
        previousId && (await ctx.db.get("template_versions", previousId));
      if (!previous || previous.teamId !== teamId) return failure("NOT_FOUND");
    }
    const version = await ctx.db.insert("template_versions", {
      teamId,
      name: parsed.data.template.name,
      definition: JSON.stringify(parsed.data.template),
      publishedBy: identity.tokenIdentifier,
      ...(previousId ? { previousVersion: previousId } : {}),
    });
    return success({ id: version });
  },
});
