import { expect, test } from "@playwright/test";
for (const tablet of [false, true])
  test(tablet ? "tablet layouts" : "responsive pages", async ({ page }, info) => {
    test.skip(tablet && info.project.name === "mobile");
    test.setTimeout(90000);
    if (tablet) await page.setViewportSize({ width: 820, height: 1100 });
    for (const route of [
      "",
      "explore",
      "genie",
      "signup",
      "login",
      "settings",
      "connect",
      "shield",
      "evaluations",
      "together",
      "orders",
      "cart",
    ]) {
      await page.goto("/" + route);
      await expect(page.locator("h1").first()).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      if (route === "explore" && process.env.TEST_DATASET)
        await page
          .locator('a[href^="/menu/"] img')
          .first()
          .evaluate((img) => (img as HTMLImageElement).decode());
      if (["", "genie", "explore", "signup", "connect"].includes(route))
        await page.screenshot({
          path: info.outputPath((route || "landing") + ".png"),
          animations: "disabled",
        });
      expect
        .soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), route)
        .toBeLessThanOrEqual(1);
      if (!route) {
        await page.getByRole("button", { name: "Dark theme" }).click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      }
      if (route === "explore") {
        await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
        await page.getByRole("button", { name: "Light theme" }).click();
        if (process.env.TEST_DATASET) {
          await page.locator('a[href^="/menu/"]').first().click();
          await expect(page.locator("main h1")).toBeVisible();
          await expect(page.locator("main h3").first()).toBeVisible();
        }
      }
    }
  });
test("verify live discovery, cart and revocation", async ({ page }) => {
  test.skip(!process.env.TEST_DATABASE_URL || !process.env.TEST_DATASET);
  await page.goto("/connect");
  await page.getByRole("button", { name: "Generate & connect" }).click();
  await expect(page.getByText(/Discovery verified/)).toBeVisible({ timeout: 12000 });
  await page.getByRole("button", { name: "Run tool" }).click();
  await expect(page.locator("pre[role=status]")).toContainText("totalPaise");
  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByText("Not connected", { exact: true })).toBeVisible();
  await page.goto("/shield");
  await page.getByRole("button", { name: "Run check" }).click();
  await expect(page.getByText("Blocked", { exact: true })).toBeVisible();
});
