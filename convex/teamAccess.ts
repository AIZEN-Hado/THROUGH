import type { Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";

export async function teamRole(
  db: QueryCtx["db"],
  teamId: Id<"teams">,
  identity: string,
) {
  const team = await db.get("teams", teamId);
  if (!team) return;
  if (team.owner === identity) return { team, role: "owner" as const };
  const membership = await db
    .query("team_members")
    .withIndex("by_team_identity", (q) =>
      q.eq("teamId", teamId).eq("identity", identity),
    )
    .unique();
  if (membership?.enabled) return { team, role: "reviewer" as const };
}
