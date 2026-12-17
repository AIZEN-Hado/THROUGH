import { expect, test } from "@playwright/test";
import type {
  Action,
  CandidateSession,
  Receipt,
  ReviewerSession,
  SavedReview,
} from "../../shared/contract";
import {
  actionRequest,
  inviteRequest,
  reviewRequest,
} from "../../shared/contract";
import { transition } from "../../convex/engine";
import { checkoutTemplate } from "../../convex/scenario";
import { supportTemplate } from "../../convex/support";
import { round, type InterviewTemplate } from "../../convex/template";
import {
  finishInterview,
  finishSupportInterview,
  keyboardFocus,
  syntheticCode,
  syntheticReply,
} from "./journey";

const id = "synthetic-session";
const testToken = "a".repeat(64);

function fixture(template: InterviewTemplate = checkoutTemplate) {
  let branch: string | undefined;
  let session: CandidateSession = {
    id,
    templateId: template.id,
    phase: "theory",
    revision: 0,
    ...view("theory"),
  };
  const timeline: ReviewerSession["timeline"] = [];
  let review: SavedReview | null = null;
  function view(phase: CandidateSession["phase"]) {
    const { action, artifacts, prompt } = round(template, phase, branch);
    return { artifacts, prompt, allowedActions: action ? [action] : [] };
  }
  return {
    get session() {
      return session;
    },
    act(action: Action) {
      const result = transition(
        template,
        { phase: session.phase, branch },
        action,
      );
      if (!result.ok) throw new Error(result.code);
      branch = result.value.branch;
      const receipt: Receipt = {
        actionId: action.actionId,
        revision: session.revision + 1,
        committedAt: Date.now(),
      };
      session = {
        ...session,
        phase: result.value.phase,
        revision: receipt.revision,
        receipt,
        ...view(result.value.phase),
      };
      timeline.push({
        id: "event-" + receipt.revision,
        action,
        committedAt: receipt.committedAt,
        releasedArtifactIds: [],
      });
      return { receipt, session };
    },
    detail() {
      return {
        id,
        templateId: template.id,
        timeline,
        artifacts: session.artifacts,
        rubric: template.rubric,
        verificationPrompt: template.verificationPrompt,
        reviewerExample: template.reviewerExample,
        review,
      };
    },
    save(body: unknown) {
      const { expectedReviewRevision, ...input } = reviewRequest.parse(body);
      review = { ...input, revision: expectedReviewRevision + 1 };
      return review;
    },
  };
}

test("candidate and reviewer complete the authored pilot using the shared transport contract", async ({
  page,
}) => {
  const mock = fixture();
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: () =>
        Promise.reject(new DOMException("Denied", "NotAllowedError")),
    });
  });
  await page.route("**/api/invitations/redeem", (route) =>
    route.fulfill({ json: { sessionId: id } }),
  );
  await page.route("**/api/sessions/" + id, (route) =>
    route.fulfill({ json: mock.session }),
  );
  await page.route("**/api/sessions/" + id + "/actions", (route) =>
    route.fulfill({
      json: mock.act(actionRequest.parse(route.request().postDataJSON())),
    }),
  );
  await page.route("**/api/reviewer/sessions/" + id, (route) =>
    route.fulfill({ json: mock.detail() }),
  );
  await page.route("**/api/reviewer/sessions/" + id + "/review", (route) =>
    route.fulfill({ json: mock.save(route.request().postDataJSON()) }),
  );

  await page.goto("/invite#" + testToken);
  const camera = page.getByRole("button", { name: "Check camera" });
  await keyboardFocus(page, camera);
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("Camera unavailable. You can continue with it off."),
  ).toBeVisible();
  await keyboardFocus(
    page,
    page.getByRole("button", { name: "Begin interview" }),
  );
  await page.keyboard.press("Enter");
  await finishInterview(page, "rollback");
  expect(
    await page.evaluate(() =>
      window.sessionStorage.getItem("through.invitation"),
    ),
  ).toBeNull();

  await page.goto("/reviewer/" + id);
  await expect(page.getByText(syntheticCode)).toBeVisible();
  await expect(page.locator(".code-display script")).toHaveCount(0);
  await page.getByLabel("Theory rating").selectOption("2");
  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Select an event for each numeric rating",
  );
  await page.getByLabel("Theory evidence").selectOption("event-1");
  await page.getByLabel("Follow-up outcome").selectOption("completed");
  await page
    .getByLabel("Follow-up notes")
    .fill("Candidate identified the upstream checkout key.");
  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Review revision 1 saved",
  );
  await page.reload();
  await expect(page.getByLabel("Theory rating")).toHaveValue("2");
  await expect(page.getByLabel("Theory evidence")).toHaveValue("event-1");
  await expect(page.getByLabel("Follow-up outcome")).toHaveValue("completed");
});

test("retries a committed action after a lost response using the same request", async ({
  page,
}) => {
  const mock = fixture();
  let first: Action | undefined;
  await page.route("**/api/sessions/" + id, (route) =>
    route.fulfill({ json: mock.session }),
  );
  await page.route("**/api/sessions/" + id + "/actions", async (route) => {
    const action = actionRequest.parse(route.request().postDataJSON());
    if (!first) {
      first = action;
      mock.act(action);
      await route.abort("internetdisconnected");
    } else {
      expect(action).toEqual(first);
      await route.fulfill({
        json: { receipt: mock.session.receipt, session: mock.session },
      });
    }
  });
  await page.goto("/session/" + id);
  await page.getByLabel("Theory response").fill("Inspect the provider ledger.");
  await page.getByRole("button", { name: "Commit response" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Please retry",
  );
  await expect(page.getByLabel("Theory response")).toHaveValue(
    "Inspect the provider ledger.",
  );
  await page.getByRole("button", { name: "Retry commit" }).click();
  await expect(
    page.getByRole("heading", { name: "Incident triage" }),
  ).toBeFocused();
  await expect(page.getByRole("status")).toContainText("Turn 1 committed");
});

test("camera preview releases local tracks when leaving the invitation", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        const canvas = document.createElement("canvas");
        const stream = canvas.captureStream();
        for (const track of stream.getTracks()) {
          const stop = track.stop;
          track.stop = function () {
            stop.call(this);
            document.documentElement.dataset.trackState = this.readyState;
          };
        }
        return stream;
      },
    });
  });
  await page.route("**/api/invitations/redeem", (route) =>
    route.fulfill({ json: { sessionId: id } }),
  );
  await page.route("**/api/sessions/" + id, (route) =>
    route.fulfill({ json: fixture().session }),
  );
  await page.goto("/invite#" + testToken);
  await page.getByRole("button", { name: "Check camera" }).click();
  await expect(page.locator("video")).toBeVisible();
  await page.getByRole("button", { name: "Begin interview" }).click();
  await expect(
    page.getByRole("heading", { name: "Theory", exact: true }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute(
    "data-track-state",
    "ended",
  );
});

test("the real HTTP entry points reject anonymous and cross-origin requests", async ({
  request,
}) => {
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(health.headers()["cache-control"]).toContain("no-store");
  expect(health.headers()["content-security-policy"]).toContain(
    "'strict-dynamic'",
  );
  expect((await request.get("/api/sessions/" + id)).status()).toBe(401);
  const rejected = await request.post("/api/invitations/redeem", {
    headers: { origin: "https://other.example.test" },
    data: { token: testToken },
  });
  expect(rejected.status()).toBe(403);
});

test("the reviewer invites a support candidate and reviews their written reply", async ({
  page,
}) => {
  const mock = fixture(supportTemplate);
  const invitedEmail = "support-candidate@example.test";
  await page.route("**/api/reviewer/sessions", (route) =>
    route.fulfill({
      json: [
        {
          id: "old-checkout",
          templateId: "checkout",
          phase: "submitted",
          createdAt: 0,
        },
        { id, templateId: "support", phase: mock.session.phase, createdAt: 0 },
      ],
    }),
  );
  await page.route("**/api/invitations", (route) => {
    expect(inviteRequest.parse(route.request().postDataJSON())).toEqual({
      email: invitedEmail,
      templateId: "support",
    });
    return route.fulfill({
      json: {
        inviteUrl: new URL("/invite#" + testToken, route.request().url()).href,
        expiresAt: Date.now() + 1000,
      },
    });
  });
  await page.route("**/api/invitations/redeem", (route) =>
    route.fulfill({ json: { sessionId: id } }),
  );
  await page.route("**/api/sessions/" + id, (route) =>
    route.fulfill({ json: mock.session }),
  );
  await page.route("**/api/sessions/" + id + "/actions", (route) =>
    route.fulfill({
      json: mock.act(actionRequest.parse(route.request().postDataJSON())),
    }),
  );
  await page.route("**/api/reviewer/sessions/" + id, (route) =>
    route.fulfill({ json: mock.detail() }),
  );
  await page.route("**/api/reviewer/sessions/" + id + "/review", (route) =>
    route.fulfill({ json: mock.save(route.request().postDataJSON()) }),
  );

  await page.goto("/reviewer");
  await expect(
    page.getByText("Checkout incident", { exact: true }).first(),
  ).toBeVisible();
  await page.getByLabel("Interview template").selectOption("support");
  await page.getByLabel("Candidate email").fill(invitedEmail);
  await page.getByRole("button", { name: "Create invitation" }).click();
  await page.goto(await page.getByLabel("Invitation link").inputValue());
  await page.getByRole("button", { name: "Begin interview" }).click();
  await finishSupportInterview(page);

  await page.goto("/reviewer");
  await page
    .getByRole("listitem")
    .filter({ hasText: "Customer support escalation" })
    .getByRole("link", { name: /Open review/ })
    .click();
  await expect(page.getByText(syntheticReply)).toBeVisible();
  await page.getByLabel("Customer reply rating").selectOption("2");
  await page.getByLabel("Customer reply evidence").selectOption("event-4");
  await page.getByRole("button", { name: "Save review" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Review revision 1 saved",
  );
});
