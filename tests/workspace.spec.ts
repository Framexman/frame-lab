import { test, expect } from "@playwright/test";
test("local dashboard, CSV fallback, duplicate, search, export and deletion", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });
  await page.goto(process.env.TEST_LOCAL_URL || "http://localhost:3000");
  await expect(page.getByText("Performance trend")).toBeVisible();
  await page
    .getByRole("button", { name: "Start my workspace", exact: true })
    .first()
    .click();
  await page.getByRole("link", { name: "Import", exact: true }).click();
  await expect(page.getByText("Connect Stats folder")).toHaveCount(0);
  const upload = () =>
    page
      .locator("input[accept]")
      .setInputFiles({
        name: "test.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(
          "scenario,score,started_at\nGrid,100,2026-01-01T00:00:00Z",
        ),
      });
  await upload();
  await expect(page.getByText("Scan results")).toBeVisible();

  await expect(
    page.getByRole("status").filter({ hasText: "1 inserted" }),
  ).toBeVisible();
  await upload();
  await expect(page.getByText(/1 duplicates .*0 new runs/)).toBeVisible();
  await page.getByRole("link", { name: "History", exact: true }).click();
  await page.getByRole("searchbox").fill("Grid");
  await expect(page.getByRole("cell", { name: "100" })).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).click();
  const download = page.waitForEvent("download");
  await page.getByText("Export My Data").click();
  expect((await download).suggestedFilename()).toBe("frame-lab.json");
  await page.getByText("Delete My FRAME LAB Data").click();
  await page.getByLabel("Type DELETE").fill("DELETE");
  await page.getByText("Confirm deletion").click();
  await expect(page.getByText("Application data deleted.")).toBeVisible();
});
test("email signup or returning sign-in on disposable Supabase", async ({
  page,
}) => {
  test.skip(
    !process.env.TEST_AUTH_URL ||
      !process.env.TEST_AUTH_EMAIL ||
      !process.env.TEST_INBOX_ENDPOINT,
  );
  await page.goto(process.env.TEST_AUTH_URL!);
  await page
    .getByLabel("Email", { exact: true })
    .fill(process.env.TEST_AUTH_EMAIL!);
  await page.getByText("Email me a sign-in link").click();
  await expect(page.getByText(/Check your email/)).toBeVisible();
  const link = await page.request.get(process.env.TEST_INBOX_ENDPOINT!);
  await page.goto((await link.json()).url);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
});
