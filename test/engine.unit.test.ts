import { describe, expect, it } from "vitest";
import { actionRequest, inviteRequest } from "../shared/contract";
import { transition } from "../convex/engine";
import { checkoutTemplate } from "../convex/scenario";
import { round } from "../convex/template";

const header = {
  actionId: "d4c8aab8-b481-4b95-8446-2bf49221fb76",
  expectedRevision: 1,
};
const decision = (choiceId: "rollback" | "pause", evidenceIds: string[]) =>
  actionRequest.parse({
    ...header,
    kind: "decide",
    payload: {
      choiceId,
      prediction: "Timeouts change before the duplicate rate.",
      evidenceIds,
    },
  });

describe("checkout rules", () => {
  it.each(["rollback", "pause"] as const)(
    "releases only the chosen %s branch",
    (branch) => {
      const changed = transition(
        checkoutTemplate,
        { phase: "triage" },
        decision(branch, ["metrics"]),
      );
      expect(changed).toEqual({
        ok: true,
        value: { phase: "consequence", branch },
      });
      const ids = round(checkoutTemplate, "consequence", branch).artifacts.map(
        ({ id }) => id,
      );
      expect(ids).toContain(branch);
      expect(ids).toContain("ledger");
      expect(ids).not.toContain(branch === "pause" ? "rollback" : "pause");
      expect(ids).not.toContain("starter");
    },
  );

  it("rejects unreleased evidence, duplicate citations and out-of-order commits", () => {
    expect(
      transition(
        checkoutTemplate,
        { phase: "triage" },
        decision("pause", ["ledger"]),
      ),
    ).toEqual({ ok: false, code: "INVALID" });
    expect(
      transition(
        checkoutTemplate,
        { phase: "triage" },
        decision("pause", ["metrics", "metrics"]),
      ),
    ).toEqual({ ok: false, code: "INVALID" });
    expect(
      transition(
        checkoutTemplate,
        { phase: "theory" },
        decision("pause", ["metrics"]),
      ),
    ).toEqual({ ok: false, code: "CONFLICT" });
  });

  it("rejects unexpected fields and normalizes a valid invite address", () => {
    expect(inviteRequest.parse({ email: " Candidate@Example.Test " })).toEqual({
      email: "candidate@example.test",
    });
    expect(
      inviteRequest.safeParse({
        email: "candidate@example.test",
        role: "reviewer",
      }).success,
    ).toBe(false);
    expect(
      actionRequest.safeParse({
        ...header,
        kind: "answer",
        payload: { answer: " " },
      }).success,
    ).toBe(false);
  });
});
