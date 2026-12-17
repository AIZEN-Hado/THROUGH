import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  actionValue,
  branchValue,
  evidenceEventIdsValue,
  followUpValue,
  phaseValue,
  ratingsValue,
  receiptValue,
} from "./validators";

export default defineSchema({
  reviewers: defineTable({ identity: v.string() }).index("by_identity", [
    "identity",
  ]),
  teams: defineTable({ name: v.string(), owner: v.string() }).index(
    "by_owner",
    ["owner"],
  ),
  team_members: defineTable({
    teamId: v.id("teams"),
    email: v.string(),
    identity: v.optional(v.string()),
    enabled: v.boolean(),
  })
    .index("by_team_email", ["teamId", "email"])
    .index("by_team_identity", ["teamId", "identity"])
    .index("by_email", ["email"])
    .index("by_identity", ["identity"]),
  template_versions: defineTable({
    teamId: v.id("teams"),
    definition: v.string(),
    name: v.string(),
    previousVersion: v.optional(v.id("template_versions")),
    publishedBy: v.string(),
  }).index("by_team", ["teamId"]),
  invitations: defineTable({
    teamId: v.optional(v.id("teams")),
    digest: v.string(),
    email: v.string(),
    reviewer: v.string(),
    version: v.string(),
    expiresAt: v.number(),
    candidate: v.optional(v.string()),
    sessionId: v.optional(v.id("sessions")),
    revoked: v.optional(v.boolean()),
  })
    .index("by_digest", ["digest"])
    .index("by_team", ["teamId"])
    .index("by_team_reviewer", ["teamId", "reviewer"]),
  sessions: defineTable({
    teamId: v.optional(v.id("teams")),
    candidate: v.string(),
    reviewer: v.string(),
    version: v.string(),
    phase: phaseValue,
    revision: v.number(),
    branch: v.optional(branchValue),
    completedAt: v.optional(v.number()),
    lastReceipt: v.optional(receiptValue),
  })
    .index("by_reviewer", ["reviewer"])
    .index("by_team", ["teamId"])
    .index("by_reviewer_team", ["reviewer", "teamId"]),
  session_events: defineTable({
    sessionId: v.id("sessions"),
    sequence: v.number(),
    action: actionValue,
    committedAt: v.number(),
    releasedArtifactIds: v.array(v.string()),
  }).index("by_session_sequence", ["sessionId", "sequence"]),
  action_receipts: defineTable({
    sessionId: v.id("sessions"),
    actionId: v.string(),
    fingerprint: v.string(),
    receipt: receiptValue,
  }).index("by_action", ["sessionId", "actionId"]),
  reviews: defineTable({
    sessionId: v.id("sessions"),
    rubricVersion: v.string(),
    revision: v.number(),
    ratings: ratingsValue,
    evidenceEventIds: evidenceEventIdsValue,
    followUpOutcome: followUpValue,
  }).index("by_session", ["sessionId"]),
  write_budgets: defineTable({
    identity: v.string(),
    lane: v.string(),
    window: v.number(),
    count: v.number(),
  }).index("by_identity_lane", ["identity", "lane"]),
});
