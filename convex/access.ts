import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

export function reviewerRole(db: QueryCtx["db"], identity: string) {
  return db
    .query("reviewers")
    .withIndex("by_identity", (q) => q.eq("identity", identity))
    .unique();
}

export async function assignedSession(
  db: QueryCtx["db"],
  id: string,
  identity: string,
  role: "reviewer" | "candidate",
) {
  const sessionId = db.normalizeId("sessions", id);
  if (!sessionId) return null;
  const session = await db.get("sessions", sessionId);
  return session?.[role] === identity ? session : null;
}

const limits = {
  invite: [10, 60 * 60_000],
  redeem: [12, 10 * 60_000],
  action: [40, 60_000],
  review: [20, 60_000],
  publish: [10, 60_000],
} satisfies Record<string, [number, number]>;

export async function allowWrite(
  db: MutationCtx["db"],
  identity: string,
  lane: keyof typeof limits,
) {
  const [limit, duration] = limits[lane];
  const window = Math.floor(Date.now() / duration);
  const budget = await db
    .query("write_budgets")
    .withIndex("by_identity_lane", (index) =>
      index.eq("identity", identity).eq("lane", lane),
    )
    .unique();

  if (!budget) {
    await db.insert("write_budgets", { identity, lane, window, count: 1 });
  } else {
    const count = budget.window === window ? budget.count : 0;
    if (count >= limit) return false;
    await db.patch("write_budgets", budget._id, { window, count: count + 1 });
  }
  return true;
}

export function storedReview(review: Doc<"reviews">) {
  return {
    revision: review.revision,
    ratings: review.ratings,
    evidenceEventIds: review.evidenceEventIds,
    followUpOutcome: review.followUpOutcome,
  };
}
