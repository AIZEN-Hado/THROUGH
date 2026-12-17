import { clerk, clerkSetup } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { z } from "zod";
import {
  finishInterview,
  finishSupportInterview,
  keyboardFocus,
  syntheticCode,
  syntheticReply,
} from "./journey";

const accounts = z.object({
  THROUGH_REVIEWER_EMAIL: z.email(),
  THROUGH_CANDIDATE_EMAIL: z.email(),
  THROUGH_OUTSIDER_EMAIL: z.email(),
});

test.beforeAll(async () => {
  await clerkSetup();
});

async function navigate(page: Page, path: string) {
  const destination = process.env.THROUGH_TEST_BASE_URL
    ? new URL(path, process.env.THROUGH_TEST_BASE_URL).href
    : path;
  for (let attempt = 1; ; attempt += 1) {
    try {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      return;
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      const sameDestination = error.message.includes(
        `interrupted by another navigation to "${destination}"`,
      );
      if (sameDestination) {
        try {
          await page.waitForURL(destination, {
            waitUntil: "domcontentloaded",
            timeout: 5_000,
          });
          return;
        } catch {
          // The Clerk redirect chain may still be in flight.
        }
      }
      if (
        attempt === 3 ||
        (!sameDestination &&
          !/ERR_NETWORK_CHANGED|interrupted by another navigation to "chrome-error:\/\/chromewebdata\//.test(
            error.message,
          ))
      )
        throw error;
    }
  }
}

async function signIn(page: Page, emailAddress: string) {
  await navigate(page, "/");
  await clerk.signIn({ page, emailAddress });
  await clerk.loaded({ page });
}

for (const choice of ["rollback", "pause", "support"] as const) {
  test(`signed-in synthetic accounts complete and review the ${choice} branch`, async ({
    browser,
    baseURL,
  }) => {
    const emails = accounts.parse(process.env);
    const support = choice === "support";
    const criterion = support ? "Customer reply" : "Theory";
    const reviewer = await browser.newPage({ baseURL });
    const candidate = await browser.newPage({ baseURL });
    const outsider = await browser.newPage({ baseURL });

    try {
      await signIn(reviewer, emails.THROUGH_REVIEWER_EMAIL);
      await navigate(reviewer, "/reviewer");
      const email = reviewer.getByLabel("Candidate email");
      await expect(email).toBeVisible({ timeout: 20_000 });
      if (support)
        await reviewer.getByLabel("Interview template").selectOption("support");
      await email.fill(emails.THROUGH_CANDIDATE_EMAIL);
      await reviewer.getByRole("button", { name: "Create invitation" }).click();
      const link = reviewer.getByLabel("Invitation link");
      await expect(link).toBeVisible();
      const inviteUrl = await link.inputValue();
      expect(new URL(inviteUrl).hash).toMatch(/^#[a-f0-9]{64}$/);

      await signIn(outsider, emails.THROUGH_OUTSIDER_EMAIL);
      await navigate(outsider, inviteUrl);
      await outsider.getByRole("button", { name: "Begin interview" }).click();
      await expect(outsider.getByRole("main").getByRole("alert")).toContainText(
        "This resource is unavailable",
      );

      await signIn(candidate, emails.THROUGH_CANDIDATE_EMAIL);
      await navigate(candidate, inviteUrl);
      await keyboardFocus(
        candidate,
        candidate.getByRole("button", { name: "Begin interview" }),
      );
      const entered = candidate.waitForResponse(
        (response) =>
          response.request().method() === "GET" &&
          /^\/api\/sessions\/[^/]+$/.test(new URL(response.url()).pathname),
      );
      await candidate.keyboard.press("Enter");
      expect((await entered).status()).toBe(200);
      if (support) {
        await finishSupportInterview(candidate);
        await candidate.reload();
        await expect(candidate.getByRole("status")).toContainText(
          "Turn 4 committed",
        );
      } else {
        await finishInterview(candidate, choice);
      }

      const session = new URL(candidate.url()).pathname.split("/").at(-1);
      expect(session).toBeTruthy();
      const outsiderResult = await outsider.evaluate(
        async (id) => (await fetch("/api/sessions/" + id)).status,
        session,
      );
      expect(outsiderResult).toBe(404);
      const noAudio = await candidate.evaluate(
        async (id) =>
          (await fetch("/api/sessions/" + id + "/audio/fixture")).status,
        session,
      );
      expect(noAudio).toBe(404);
      expect(
        (await reviewer.request.get("/api/health")).headers()[
          "content-security-policy"
        ],
      ).toContain("'strict-dynamic'");

      const detailPath = "/api/reviewer/sessions/" + session;
      const readsDetail = (response: import("@playwright/test").Response) =>
        response.request().method() === "GET" &&
        new URL(response.url()).pathname === detailPath;
      const opened = reviewer.waitForResponse(readsDetail);
      await navigate(reviewer, "/reviewer/" + session);
      expect((await opened).status()).toBe(200);
      await expect(
        reviewer.getByText(support ? syntheticReply : syntheticCode),
      ).toBeVisible();
      await expect(reviewer.locator(".code-display script")).toHaveCount(0);
      await reviewer.getByLabel(criterion + " rating").selectOption("2");
      await reviewer
        .getByLabel(criterion + " evidence")
        .selectOption({ index: 1 });
      await reviewer.getByLabel("Follow-up outcome").selectOption("completed");
      const notes = support
        ? "Explained how to confirm a duplicate settlement."
        : "Located the upstream duplicate operation.";
      await reviewer
        .getByRole("textbox", { name: "Follow-up notes" })
        .fill(notes);
      const saved = reviewer.waitForResponse(
        (response) =>
          response.request().method() === "PUT" &&
          new URL(response.url()).pathname === detailPath + "/review",
      );
      await reviewer.getByRole("button", { name: "Save review" }).click();
      expect((await saved).status()).toBe(200);
      await expect(reviewer.getByRole("status")).toContainText(
        "Review revision 1 saved",
      );
      const restored = reviewer.waitForResponse(readsDetail);
      await reviewer.reload();
      expect((await restored).status()).toBe(200);
      await expect(reviewer.getByLabel(criterion + " rating")).toHaveValue("2");
      await expect(
        reviewer.getByRole("textbox", { name: "Follow-up notes" }),
      ).toHaveValue(notes);
    } finally {
      await Promise.all([
        reviewer.close(),
        candidate.close(),
        outsider.close(),
      ]);
    }
  });
}

test("a hiring team publishes an assessment and exports a saved review", async ({
  browser,
  baseURL,
}) => {
  const emails = accounts.parse(process.env);
  const owner = await browser.newPage({ baseURL });
  const candidate = await browser.newPage({ baseURL });
  const outsider = await browser.newPage({ baseURL });
  try {
    await signIn(owner, emails.THROUGH_REVIEWER_EMAIL);
    await navigate(owner, "/teams");
    const name = "Synthetic hiring team " + Date.now();
    await owner.getByLabel("Team name").fill(name);
    await owner.getByRole("button", { name: "Create team" }).click();
    await expect(
      owner.getByRole("heading", { name, exact: true }),
    ).toBeVisible();

    await owner
      .getByRole("button", { name: "Start from customer support" })
      .click();
    await owner.getByLabel("Assessment name").fill("Customer billing exercise");
    await owner
      .getByLabel("Initial response prompt")
      .fill("Write the first reply you would send about a disputed payment.");
    await owner
      .getByRole("button", { name: "Preview candidate rounds" })
      .click();
    await expect(
      owner.getByRole("region", { name: "Candidate preview" }),
    ).toContainText("Write the first reply");
    await owner.getByRole("button", { name: "Publish version" }).click();
    await expect(owner.getByRole("status")).toContainText(
      "Assessment version published",
    );

    await owner
      .getByLabel("Candidate email")
      .fill(emails.THROUGH_CANDIDATE_EMAIL);
    await owner.getByRole("button", { name: "Create invitation" }).click();
    const link = owner.getByLabel("Invitation link");
    await expect(link).toBeVisible();
    const invitation = await link.inputValue();

    await signIn(outsider, emails.THROUGH_OUTSIDER_EMAIL);
    const teamPath = new URL(owner.url()).pathname;
    expect((await outsider.request.get("/api" + teamPath)).status()).toBe(404);

    await signIn(candidate, emails.THROUGH_CANDIDATE_EMAIL);
    await navigate(candidate, invitation);
    await candidate.getByRole("button", { name: "Begin interview" }).click();
    await expect(
      candidate.getByText(
        "Write the first reply you would send about a disputed payment.",
        { exact: true },
      ),
    ).toBeVisible();
    await finishSupportInterview(candidate);
    await candidate.reload();
    await expect(candidate.getByRole("status")).toContainText(
      "Turn 4 committed",
    );

    await owner.getByRole("button", { name: "Refresh invitations" }).click();
    await owner
      .getByRole("link", {
        name: "Open review for " + emails.THROUGH_CANDIDATE_EMAIL,
      })
      .click();
    await expect(owner.getByText(syntheticReply)).toBeVisible();
    await owner.getByLabel("Customer reply rating").selectOption("2");
    await owner
      .getByLabel("Customer reply evidence")
      .selectOption({ index: 1 });
    await owner.getByRole("button", { name: "Save review" }).click();
    await expect(owner.getByRole("status")).toContainText(
      "Review revision 1 saved",
    );
    const downloading = owner.waitForEvent("download");
    await owner.getByRole("button", { name: "Download saved review" }).click();
    const download = await downloading;
    const stream = await download.createReadStream();
    let body = "";
    for await (const chunk of stream) body += chunk;
    expect(JSON.parse(body)).toMatchObject({
      templateName: "Customer billing exercise",
      review: { ratings: { implementation: 2 } },
    });
  } finally {
    await Promise.all([owner.close(), candidate.close(), outsider.close()]);
  }
});
