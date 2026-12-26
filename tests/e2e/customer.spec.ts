import { expect, test } from "@playwright/test";

test("customer navigation stays in the food and account experience", async ({ page }) => {
  for (const path of ["/", "/login", "/signup", "/shield"]) {
    await page.goto(path);
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(
      page.locator(
        'a[href="/story"], a[href="/connect"], a[href="/evaluations"], a[href*="github.com"]',
      ),
    ).toHaveCount(0);
  }
});

test("unknown server details and malformed results stay out of the catalogue", async ({ page }) => {
  for (const status of [409, 500, 200]) {
    await page.route("**/api/restaurants?*", (route) =>
      route.fulfill({ status, json: { error: { code: "DATABASE_PRIVATE_DETAIL" } } }),
    );
    await page.goto("/explore");
    await expect(page.locator("main [role=alert]")).toBeVisible();
    await expect(page.locator("main")).not.toContainText(
      /DATABASE|PRIVATE_DETAIL|invalid_type|ZodError|\[object Object\]/i,
    );
    await page.unroute("**/api/restaurants?*");
  }
});

test("a customer build has no tool playground or evaluation dashboard", async ({ page }) => {
  test.skip(
    process.env.TEST_CUSTOMER_BUILD !== "1",
    "Requires the customer web server with internal routes disabled",
  );
  for (const path of ["/connect", "/evaluations"]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("link", { name: "Explore restaurants", exact: true }),
    ).toBeVisible();
  }
  await page.goto("/shield");
  await expect(page.getByText("How we check your order")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run check" })).toHaveCount(0);
});
