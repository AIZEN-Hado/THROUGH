import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import { actionRequest, reviewRequest, type Result } from "../shared/contract";

const modules = {
  "../convex/_generated/server.js": () =>
    import("../convex/_generated/server.js"),
  "../convex/invitations.ts": () => import("../convex/invitations"),
  "../convex/reviewer.ts": () => import("../convex/reviewer"),
  "../convex/sessions.ts": () => import("../convex/sessions"),
};
const issuer = "https://through.example.test";
const reviewerId = `${issuer}|reviewer`;
const wrongReviewerId = `${issuer}|other-reviewer`;
const candidateEmail = "candidate@example.test";

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.code);
  return result.value;
}

async function setup() {
  const test = convexTest(schema, modules);
  const reviewer = test.withIdentity({ tokenIdentifier: reviewerId, issuer });
  const otherReviewer = test.withIdentity({
    tokenIdentifier: wrongReviewerId,
    issuer,
  });
  const candidate = test.withIdentity({
    tokenIdentifier: `${issuer}|candidate`,
    issuer,
    email: candidateEmail,
    emailVerified: true,
  });
  const otherCandidate = test.withIdentity({
    tokenIdentifier: `${issuer}|other-candidate`,
    issuer,
    email: "other@example.test",
    emailVerified: true,
  });
  await test.run(async ({ db }) => {
    await db.insert("reviewers", { identity: reviewerId });
    await db.insert("reviewers", { identity: wrongReviewerId });
  });
  return { test, reviewer, candidate, otherCandidate, otherReviewer };
}

async function invite(accounts: Awaited<ReturnType<typeof setup>>) {
  return unwrap(
    await accounts.reviewer.mutation(api.invitations.create, {
      email: candidateEmail,
    }),
  );
}

async function open(accounts: Awaited<ReturnType<typeof setup>>) {
  const { token } = await invite(accounts);
  return unwrap(
    await accounts.candidate.mutation(api.invitations.redeem, { token }),
  ).sessionId;
}

function action(revision: number, kind: string, payload: unknown) {
  return actionRequest.parse({
    actionId: crypto.randomUUID(),
    expectedRevision: revision,
    kind,
    payload,
  });
}

async function finish(
  accounts: Awaited<ReturnType<typeof setup>>,
  choiceId: "pause" | "rollback",
) {
  const id = await open(accounts);
  const steps = [
    action(0, "answer", {
      answer: "A timeout does not establish whether authorization committed.",
    }),
    action(1, "decide", {
      choiceId,
      prediction: "Duplicate attempts fall when retry behavior changes.",
      evidenceIds: ["metrics"],
    }),
    action(2, "revise", {
      revisedDiagnosis: "Check the provider ledger for the original key.",
      evidenceIds: ["ledger"],
    }),
    action(3, "submit", {
      code: "<script>synthetic fixture</script>",
      expectedResult: "The original authorization is returned.",
      evidenceIds: ["ledger"],
    }),
  ];
  for (const move of steps)
    unwrap(
      await accounts.candidate.mutation(api.sessions.act, { id, action: move }),
    );
  return id;
}

const noAccess = { ok: false, code: "NOT_FOUND" };

describe("Convex authority", () => {
  it("requires auth and a privileged reviewer to issue invitations", async () => {
    const a = await setup();
    expect(
      await a.test.mutation(api.invitations.create, { email: candidateEmail }),
    ).toEqual({ ok: false, code: "UNAUTHENTICATED" });
    expect(
      await a.candidate.mutation(api.invitations.create, {
        email: candidateEmail,
      }),
    ).toEqual(noAccess);
    expect(
      await a.reviewer.mutation(api.invitations.create, { email: "malformed" }),
    ).toEqual({ ok: false, code: "INVALID" });
  });

  it("binds invitations to verified email and returns one session across concurrent retries", async () => {
    const a = await setup();
    const { token } = await invite(a);
    const unverified = a.test.withIdentity({
      issuer,
      email: candidateEmail,
      emailVerified: false,
    });
    expect(
      await unverified.mutation(api.invitations.redeem, { token }),
    ).toEqual(noAccess);
    expect(
      await a.otherCandidate.mutation(api.invitations.redeem, { token }),
    ).toEqual(noAccess);
    const [first, second] = await Promise.all([
      a.candidate.mutation(api.invitations.redeem, { token }),
      a.candidate.mutation(api.invitations.redeem, { token }),
    ]);
    expect(first).toEqual(second);
    expect(unwrap(first).sessionId).toBeTruthy();
    expect(
      await a.test.run(({ db }) => db.query("sessions").collect()),
    ).toHaveLength(1);
    const invites = await a.test.run(({ db }) =>
      db.query("invitations").collect(),
    );
    expect(JSON.stringify(invites)).not.toContain(token);
  });

  it("rejects expired and revoked invites", async () => {
    const a = await setup();
    const expired = await invite(a);
    await a.test.run(async ({ db }) => {
      const record = await db.query("invitations").first();
      if (!record) throw new Error("Missing synthetic invite");
      await db.patch("invitations", record._id, { expiresAt: 0 });
    });
    expect(
      await a.candidate.mutation(api.invitations.redeem, {
        token: expired.token,
      }),
    ).toEqual(noAccess);
    const revoked = await invite(a);
    await a.test.run(async ({ db }) => {
      const records = await db.query("invitations").collect();
      for (const record of records)
        await db.patch("invitations", record._id, { revoked: true });
    });
    expect(
      await a.candidate.mutation(api.invitations.redeem, {
        token: revoked.token,
      }),
    ).toEqual(noAccess);
  });

  it("denies unassigned owners and hides future content on protected reads", async () => {
    const a = await setup();
    const id = await open(a);
    const candidateView = unwrap(
      await a.candidate.query(api.sessions.get, { id }),
    );
    expect(candidateView).toMatchObject({ phase: "theory", artifacts: [] });
    expect(JSON.stringify(candidateView)).not.toMatch(
      /ledger|reviewer-only|starter|candidate@/,
    );
    expect(await a.test.query(api.sessions.get, { id })).toEqual({
      ok: false,
      code: "UNAUTHENTICATED",
    });
    expect(await a.otherCandidate.query(api.sessions.get, { id })).toEqual(
      noAccess,
    );
    expect(await a.reviewer.query(api.sessions.get, { id })).toEqual(noAccess);
    expect(await a.otherReviewer.query(api.reviewer.detail, { id })).toEqual(
      noAccess,
    );
    expect(await a.reviewer.query(api.reviewer.detail, { id })).toEqual(
      noAccess,
    );
    expect(unwrap(await a.otherReviewer.query(api.reviewer.list, {}))).toEqual(
      [],
    );
    expect(
      await a.otherCandidate.mutation(api.sessions.act, {
        id,
        action: action(0, "answer", { answer: "Other user" }),
      }),
    ).toEqual(noAccess);
  });

  it("commits once under contention and rejects altered or stale duplicates", async () => {
    const a = await setup();
    const id = await open(a);
    const first = action(0, "answer", { answer: "Ambiguous outcome." });
    const second = action(0, "answer", { answer: "Check the provider." });
    const requests = [first, second];
    const raced = await Promise.all(
      requests.map((move) =>
        a.candidate.mutation(api.sessions.act, { id, action: move }),
      ),
    );
    expect(raced.filter((result) => result.ok)).toHaveLength(1);
    expect(raced.filter((result) => !result.ok)).toEqual([
      { ok: false, code: "CONFLICT" },
    ]);
    const winner = raced[0]?.ok ? first : second;
    const replay = unwrap(
      await a.candidate.mutation(api.sessions.act, { id, action: winner }),
    );
    expect(replay.receipt.actionId).toBe(winner.actionId);
    const changed = actionRequest.parse({
      ...winner,
      payload: { answer: "Changed answer." },
    });
    expect(
      await a.candidate.mutation(api.sessions.act, { id, action: changed }),
    ).toEqual({ ok: false, code: "CONFLICT" });
    const future = action(1, "decide", {
      choiceId: "pause",
      prediction: "Future clue.",
      evidenceIds: ["ledger"],
    });
    expect(
      await a.candidate.mutation(api.sessions.act, { id, action: future }),
    ).toEqual({ ok: false, code: "INVALID" });
    const decision = action(1, "decide", {
      choiceId: "pause",
      prediction: "Duplicates fall.",
      evidenceIds: ["trace"],
    });
    const consequence = unwrap(
      await a.candidate.mutation(api.sessions.act, { id, action: decision }),
    );
    expect(consequence.session.phase).toBe("consequence");
    expect(consequence.session.artifacts.map(({ id }) => id)).toContain(
      "ledger",
    );
    const oldReplay = unwrap(
      await a.candidate.mutation(api.sessions.act, { id, action: winner }),
    );
    expect(oldReplay.receipt).toEqual(replay.receipt);
    expect(oldReplay.session.revision).toBe(2);
    expect(
      await a.test.run(({ db }) => db.query("session_events").collect()),
    ).toHaveLength(2);
  });

  it.each(["pause", "rollback"] as const)(
    "finishes the %s path and persists an evidence-linked review",
    async (branch) => {
      const a = await setup();
      const id = await finish(a, branch);
      const completed = unwrap(
        await a.candidate.query(api.sessions.get, { id }),
      );
      expect(completed.phase).toBe("submitted");
      expect(completed.receipt?.revision).toBe(4);
      expect(completed.completedAt).toBeGreaterThan(0);
      expect(JSON.stringify(completed)).not.toContain("reviewer-only");
      const submitted = unwrap(
        await a.reviewer.query(api.reviewer.detail, { id }),
      );
      expect(submitted.timeline.map(({ action: move }) => move.kind)).toEqual([
        "answer",
        "decide",
        "revise",
        "submit",
      ]);
      expect(submitted.timeline[3]?.action.payload).toMatchObject({
        code: "<script>synthetic fixture</script>",
      });
      const eventId = submitted.timeline[0]?.id;
      expect(eventId).toBeTruthy();
      const review = reviewRequest.parse({
        expectedReviewRevision: 0,
        ratings: {
          theory: 2,
          diagnosis: "insufficient",
          adaptation: "insufficient",
          implementation: "insufficient",
          verification: "insufficient",
        },
        evidenceEventIds: { theory: eventId },
        followUpOutcome: {
          status: "completed",
          notes: "Located the stable checkout identifier.",
        },
      });
      expect(
        await a.otherReviewer.mutation(api.reviewer.save, { id, review }),
      ).toEqual(noAccess);
      const otherId = await finish(a, branch);
      expect(
        await a.reviewer.mutation(api.reviewer.save, { id: otherId, review }),
      ).toEqual({ ok: false, code: "INVALID" });
      const saved = unwrap(
        await a.reviewer.mutation(api.reviewer.save, { id, review }),
      );
      expect(saved.revision).toBe(1);
      expect(
        unwrap(await a.reviewer.query(api.reviewer.detail, { id })).review,
      ).toEqual(saved);
      expect(
        await a.reviewer.mutation(api.reviewer.save, { id, review }),
      ).toEqual({ ok: false, code: "CONFLICT" });
    },
  );

  it("limits authenticated writes, including rejected attempts", async () => {
    const a = await setup();
    for (let attempt = 0; attempt < 12; attempt += 1) {
      expect(
        await a.candidate.mutation(api.invitations.redeem, {
          token: "malformed",
        }),
      ).toEqual({ ok: false, code: "INVALID" });
    }
    const { token } = await invite(a);
    expect(
      await a.candidate.mutation(api.invitations.redeem, { token }),
    ).toEqual({ ok: false, code: "RATE_LIMIT" });
  });
});
