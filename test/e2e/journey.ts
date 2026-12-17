import { expect, type Locator, type Page } from "@playwright/test";

export const syntheticCode =
  "/* <script>fixture only</script> */\nconst key = checkout.id;";

export async function keyboardFocus(page: Page, control: Locator) {
  await expect(control).toBeEnabled({ timeout: 15_000 });
  for (let tab = 0; tab < 45; tab += 1) {
    if (await control.evaluate((node) => node === document.activeElement))
      return;
    await page.keyboard.press("Tab");
  }
  await expect(control).toBeFocused();
}

export async function finishInterview(
  page: Page,
  choice: "rollback" | "pause",
) {
  await expect(
    page.getByRole("heading", { name: "Theory", exact: true }),
  ).toBeFocused();
  await keyboardFocus(
    page,
    page.getByRole("textbox", { name: "Theory response" }),
  );
  await page.keyboard.insertText(
    "A timeout does not prove that the provider did nothing.",
  );
  await keyboardFocus(
    page,
    page.getByRole("button", { name: "Commit response" }),
  );
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("heading", { name: "Incident triage" }),
  ).toBeFocused();
  const mitigation = page.getByRole("radio", {
    name:
      choice === "rollback"
        ? "Roll back the gateway adapter"
        : "Pause automatic retries",
  });
  const firstMitigation = page.getByRole("radio", {
    name: "Roll back the gateway adapter",
  });
  await keyboardFocus(page, firstMitigation);
  await page.keyboard.press(choice === "rollback" ? "Space" : "ArrowDown");
  await expect(mitigation).toBeChecked();
  await keyboardFocus(
    page,
    page.getByRole("textbox", { name: "Prediction and decision threshold" }),
  );
  await page.keyboard.insertText(
    "Compare duplicates after mitigation. Reassess if unresolved checkouts grow.",
  );
  await keyboardFocus(page, page.getByRole("checkbox", { name: /Metrics/ }));
  await page.keyboard.press("Space");
  await keyboardFocus(
    page,
    page.getByRole("button", { name: "Commit response" }),
  );
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("heading", { name: "Consequence" }),
  ).toBeFocused();
  await expect(
    page
      .getByText(
        choice === "rollback"
          ? /Change report · adapter rollback/
          : /Change report · retries paused/,
      )
      .first(),
  ).toBeVisible();
  await keyboardFocus(
    page,
    page.getByRole("textbox", { name: "Revised diagnosis and next check" }),
  );
  await page.keyboard.insertText(
    "Compare the provider commit timestamp to the client deadline.",
  );
  await keyboardFocus(
    page,
    page.getByRole("checkbox", { name: /Provider ledger/ }),
  );
  await page.keyboard.press("Space");
  await keyboardFocus(
    page,
    page.getByRole("button", { name: "Commit response" }),
  );
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("heading", { name: "Coding exercise" }),
  ).toBeFocused();
  await expect(
    page.getByText("Prepared example traces", { exact: true }).last(),
  ).toBeVisible();
  await keyboardFocus(
    page,
    page.getByRole("textbox", { name: "JavaScript submission" }),
  );
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText(syntheticCode);
  await keyboardFocus(
    page,
    page.getByRole("textbox", { name: "Expected result and reasoning" }),
  );
  await page.keyboard.insertText(
    "The retry returns the original authorization because it uses the same operation key.",
  );
  await keyboardFocus(
    page,
    page.getByRole("checkbox", { name: /Provider ledger/ }),
  );
  await page.keyboard.press("Space");
  await keyboardFocus(page, page.getByRole("button", { name: "Submit work" }));
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("heading", { name: "Submitted", exact: true }),
  ).toBeFocused();
  await expect(page.getByRole("status")).toContainText("Turn 4 committed");
  const sessionPath =
    "/api" + new URL(page.url()).pathname.replace("/session/", "/sessions/");
  const reloaded = page.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      new URL(response.url()).pathname === sessionPath,
  );
  await page.reload();
  expect((await reloaded).status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Submitted", exact: true }),
  ).toBeVisible();
}

export const syntheticReply =
  "I know seeing two entries is frustrating. Billing confirmed one charge and a pending hold.";

export async function finishSupportInterview(page: Page) {
  await page
    .getByLabel("Initial response")
    .fill("I'll confirm which charges settled before promising a refund.");
  await page.getByRole("button", { name: "Commit response" }).click();
  await page
    .getByRole("radio", { name: "Escalate to billing operations" })
    .check();
  await page
    .getByLabel("Expected outcome and when to reconsider")
    .fill("Billing can confirm the two statuses.");
  await page.getByRole("checkbox", { name: "Billing support policy" }).check();
  await page.getByRole("button", { name: "Commit response" }).click();
  await expect(
    page.getByRole("heading", { name: "New information" }),
  ).toBeFocused();
  await page
    .getByLabel("Revised plan and next check")
    .fill("Explain the hold and set a follow-up date.");
  await page.getByRole("checkbox", { name: "Verified billing record" }).check();
  await page.getByRole("button", { name: "Commit response" }).click();
  await page.getByLabel("Customer reply", { exact: true }).fill(syntheticReply);
  await page
    .getByLabel("Rationale and next step")
    .fill("Follow up if the hold remains.");
  await page
    .getByRole("checkbox", { name: "Customer update checklist" })
    .check();
  await page.getByRole("button", { name: "Submit work" }).click();
  await expect(
    page.getByRole("heading", { name: "Submitted", exact: true }),
  ).toBeFocused();
}
