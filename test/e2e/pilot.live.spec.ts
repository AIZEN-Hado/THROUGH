import { clerk, clerkSetup } from "@clerk/testing/playwright";
import { expect, test, type Page } from "@playwright/test";
import { z } from "zod";
import { finishInterview, keyboardFocus, syntheticCode } from "./journey";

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
      if (
        attempt === 3 ||
        !(error instanceof Error) ||
        !(
          /ERR_NETWORK_CHANGED|interrupted by another navigation to "chrome-error:\/\/chromewebdata\//.test(
            error.message,
          ) ||
          error.message.includes(
            `interrupted by another navigation to "${destination}"`,
          )
        )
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

for (const choice of ["rollback", "pause"] as const) {
  test(`signed-in synthetic accounts complete and review the ${choice} branch`, async ({
    browser,
    baseURL,
  }) => {
    const emails = accounts.parse(process.env);
    const reviewer = await browser.newPage({ baseURL });
    const candidate = await browser.newPage({ baseURL });
    const outsider = await browser.newPage({ baseURL });

    await signIn(reviewer, emails.THROUGH_REVIEWER_EMAIL);
    await navigate(reviewer, "/reviewer");
    const email = reviewer.getByLabel("Candidate email");
    await expect(email).toBeVisible({ timeout: 20_000 });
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
    await finishInterview(candidate, choice);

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
    await expect(reviewer.getByText(syntheticCode)).toBeVisible();
    await expect(reviewer.locator(".code-display script")).toHaveCount(0);
    await reviewer.getByLabel("Theory rating").selectOption("2");
    await reviewer.getByLabel("Theory evidence").selectOption({ index: 1 });
    await reviewer.getByLabel("Follow-up outcome").selectOption("completed");
    await reviewer
      .getByRole("textbox", { name: "Follow-up notes" })
      .fill("Located the upstream duplicate operation.");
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
    await expect(reviewer.getByLabel("Theory rating")).toHaveValue("2");
    await expect(
      reviewer.getByRole("textbox", { name: "Follow-up notes" }),
    ).toHaveValue("Located the upstream duplicate operation.");
  });
}
