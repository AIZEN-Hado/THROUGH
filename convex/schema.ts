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
  invitations: defineTable({
    digest: v.string(),
    email: v.string(),
    reviewer: v.string(),
    version: v.string(),
    expiresAt: v.number(),
    candidate: v.optional(v.string()),
    sessionId: v.optional(v.id("sessions")),
    revoked: v.optional(v.boolean()),
  }).index("by_digest", ["digest"]),
  sessions: defineTable({
    candidate: v.string(),
    reviewer: v.string(),
    version: v.string(),
    phase: phaseValue,
    revision: v.number(),
    branch: v.optional(branchValue),
    completedAt: v.optional(v.number()),
    lastReceipt: v.optional(receiptValue),
  }).index("by_reviewer", ["reviewer"]),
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
