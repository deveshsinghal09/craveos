import { expect, test } from "@playwright/test";
test("shows the measured artifact or explicit pending state", async ({ page }) => {
  const response = page.waitForResponse((r) => r.url().endsWith("/evaluations/latest"));
  await page.goto("/evaluations");
  const result = await response;
  expect(result.ok()).toBe(true);
  const { report } = await result.json();
  if (!report) {
    await expect(page.getByText("Evaluation pending")).toBeVisible();
    return;
  }
  expect(JSON.stringify(report)).not.toMatch(
    /confirmationId|addressLine|Bearer |"answer"|"profile"/,
  );
  await expect(
    page.getByText(report.summary.passed + "/" + report.summary.attempted + " passed", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.locator("main details")).toHaveCount(report.cases.length);
});
