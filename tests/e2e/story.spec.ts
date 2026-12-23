import { expect, test } from "@playwright/test";
test("supports category discovery without WebGL and keeps menu search accessible", async ({
  page,
}) => {
  test.skip(!process.env.TEST_DATASET);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".plinth .poster")).toBeVisible();
  await expect(page.locator(".visual canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Desserts", exact: true }).click();
  await page.getByRole("link", { name: "Explore Desserts" }).click();
  await expect(page.getByRole("searchbox", { name: "Search menu" })).toHaveValue("Desserts");
  await expect(page.locator(".venue").first()).toContainText("Desserts");
  await page.locator(".venue").first().click();
  await page.getByRole("searchbox", { name: "Search this menu" }).fill("unavailable xyz");
  await expect(page.getByText("No eligible dishes match.", { exact: false })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search this menu" }).clear();
  await expect(page.locator(".dishCard").first()).toBeVisible();
});
